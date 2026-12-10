import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_PAYOUTS } from '../queues/queue-names';
import { commissionRate, settle } from './commission';

export const PayoutJob = { Transfer: 'transfer' } as const;

// Money flow: the buyer pays the platform once per order (PaymentsService). When a
// vendor's part is DELIVERED, it is settled here: commission fixed, payout due.
// A queued job then transfers the payout to the vendor's Stripe Connect account.
// Vendors without a ready account keep their payouts PENDING, and they are
// released automatically when Stripe reports the account can receive transfers.
@Injectable()
export class PayoutsService {
    private readonly logger = new Logger(PayoutsService.name);
    private readonly stripe?: Stripe;

    constructor(
        private readonly prisma: PrismaService,
        private readonly config: ConfigService,
        @InjectQueue(QUEUE_PAYOUTS) private readonly queue: Queue,
    ) {
        const key = this.config.get<string>('STRIPE_SECRET_KEY');
        this.stripe = key ? new Stripe(key) : undefined;
    }

    private requireStripe(): Stripe {
        if (!this.stripe) throw new BadRequestException('Stripe is not configured on this server');
        return this.stripe;
    }

    // Called when a vendor order reaches DELIVERED. Idempotent: the conditional
    // update only matches an order that has not been settled yet, so a replayed
    // event cannot settle twice or move a PAID payout back to PENDING.
    async settle(vendorOrderId: string) {
        const vendorOrder = await this.prisma.vendorOrder.findUnique({
            where: { id: vendorOrderId },
            include: { vendor: { select: { commissionRate: true } } },
        });
        if (!vendorOrder || vendorOrder.status !== 'DELIVERED') return null;

        const rate = commissionRate(vendorOrder.vendor.commissionRate, this.config.get<string>('PLATFORM_COMMISSION_RATE'));
        const { commission, payout } = settle(vendorOrder.subtotal, vendorOrder.deliveryFee, rate);

        const updated = await this.prisma.vendorOrder.updateMany({
            where: { id: vendorOrderId, payoutStatus: 'NOT_DUE' },
            data: { commissionRate: rate, commissionAmount: commission, payoutAmount: payout, payoutStatus: 'PENDING' },
        });
        if (updated.count === 1) await this.enqueue(vendorOrderId);
        return { vendorOrderId, commission, payout };
    }

    async enqueue(vendorOrderId: string) {
        try {
            // the job id makes a second enqueue of the same payout a no-op
            await this.queue.add(PayoutJob.Transfer, { vendorOrderId }, { jobId: `payout-${vendorOrderId}` });
        } catch (error) {
            // Redis down: the payout stays PENDING and is picked up by the next
            // release for this vendor, so nothing is lost by not throwing here
            this.logger.error(`failed to enqueue payout ${vendorOrderId}: ${(error as Error).message}`);
        }
    }

    // The worker's job. Returns what happened, for logs and tests.
    async transfer(vendorOrderId: string): Promise<'paid' | 'held' | 'skipped'> {
        const vendorOrder = await this.prisma.vendorOrder.findUnique({
            where: { id: vendorOrderId },
            include: { vendor: { select: { id: true, stripeAccountId: true, payoutsEnabled: true } } },
        });
        if (!vendorOrder || vendorOrder.payoutStatus !== 'PENDING' || !vendorOrder.payoutAmount) return 'skipped';

        // held, not failed: the vendor has not finished Connect onboarding yet
        if (!this.stripe || !vendorOrder.vendor.stripeAccountId || !vendorOrder.vendor.payoutsEnabled) return 'held';

        const transfer = await this.stripe.transfers.create(
            {
                amount: vendorOrder.payoutAmount,
                currency: 'usd',
                destination: vendorOrder.vendor.stripeAccountId,
                // groups every vendor's transfer for one buyer order in Stripe's dashboard
                transfer_group: `order-${vendorOrder.orderId}`,
                metadata: { vendorOrderId, orderId: vendorOrder.orderId, vendorId: vendorOrder.vendor.id },
            },
            // a retried job must not pay twice: Stripe replays the first result
            { idempotencyKey: `payout-${vendorOrderId}` },
        );

        await this.prisma.vendorOrder.update({
            where: { id: vendorOrderId },
            data: { payoutStatus: 'PAID', stripeTransferId: transfer.id, paidOutAt: new Date() },
        });
        return 'paid';
    }

    async markFailed(vendorOrderId: string) {
        await this.prisma.vendorOrder.updateMany({
            where: { id: vendorOrderId, payoutStatus: 'PENDING' },
            data: { payoutStatus: 'FAILED' },
        });
    }

    // Everything a vendor is owed, back in the queue: after onboarding completes,
    // or when an admin retries failed payouts.
    async releaseFor(vendorId: string, includeFailed = false) {
        if (includeFailed) {
            await this.prisma.vendorOrder.updateMany({ where: { vendorId, payoutStatus: 'FAILED' }, data: { payoutStatus: 'PENDING' } });
        }
        const due = await this.prisma.vendorOrder.findMany({ where: { vendorId, payoutStatus: 'PENDING' }, select: { id: true } });
        for (const { id } of due) {
            // a finished job keeps its id for a while; remove it so a retry can run
            await this.queue.remove(`payout-${id}`).catch(() => undefined);
            await this.enqueue(id);
        }
        return { released: due.length };
    }

    // ---------------------------------------------------------- Connect onboarding
    //
    // Connected accounts are Stripe Accounts v2 (/v2/core/accounts): Stripe no
    // longer accepts v1 account creation for new Connect integrations. Each vendor
    // is a "recipient" - it receives transfers from the platform's balance, which
    // is exactly the separate-charges-and-transfers model checkout uses.

    // Creates the vendor's account on first use and returns a one-time
    // Stripe-hosted onboarding link. Stripe collects identity and bank details;
    // none of it passes through this API.
    async onboardingLink(vendorId: string, ownerEmail: string) {
        const stripe = this.requireStripe();
        const vendor = await this.prisma.vendor.findUnique({ where: { id: vendorId } });
        if (!vendor) throw new NotFoundException(`Vendor with ID ${vendorId} not found`);

        let accountId = vendor.stripeAccountId;
        if (!accountId) {
            const account = await stripe.v2.core.accounts.create(
                {
                    display_name: vendor.name,
                    contact_email: ownerEmail,
                    identity: { country: 'US' },
                    dashboard: 'express',
                    // the platform carries fees and losses: vendors only receive transfers
                    defaults: { responsibilities: { fees_collector: 'application', losses_collector: 'application' } },
                    configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } },
                    metadata: { vendorId },
                },
                { idempotencyKey: `connect-account-${vendorId}` },
            );
            accountId = account.id;
            await this.prisma.vendor.update({ where: { id: vendorId }, data: { stripeAccountId: accountId } });
        }

        const web = (this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3001').split(',')[0].trim().replace(/\/$/, '');
        const link = await stripe.v2.core.accountLinks.create({
            account: accountId,
            use_case: {
                type: 'account_onboarding',
                account_onboarding: {
                    configurations: ['recipient'],
                    refresh_url: `${web}/vendor/payouts?onboarding=refresh`,
                    return_url: `${web}/vendor/payouts?onboarding=done`,
                },
            },
        });
        return { url: link.url };
    }

    // The payouts page's header. Asks Stripe for the live state when an account
    // exists, so returning from onboarding shows the result without a webhook.
    async account(vendorId: string) {
        const vendor = await this.prisma.vendor.findUnique({ where: { id: vendorId } });
        if (!vendor) throw new NotFoundException(`Vendor with ID ${vendorId} not found`);

        let payoutsEnabled = vendor.payoutsEnabled;
        if (vendor.stripeAccountId && this.stripe) {
            try {
                const account = await this.stripe.v2.core.accounts.retrieve(vendor.stripeAccountId, { include: ['configuration.recipient'] });
                const status = account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status;
                payoutsEnabled = await this.applyTransferState(vendor.stripeAccountId, status === 'active');
            } catch (error) {
                this.logger.warn(`could not refresh Connect account for ${vendorId}: ${(error as Error).message}`);
            }
        }

        return {
            stripeConfigured: Boolean(this.stripe),
            connected: Boolean(vendor.stripeAccountId),
            payoutsEnabled,
            commissionRate: commissionRate(vendor.commissionRate, this.config.get<string>('PLATFORM_COMMISSION_RATE')),
        };
    }

    // Shared by account() and the webhook. When an account becomes able to
    // receive transfers, everything held for it is released.
    async applyTransferState(stripeAccountId: string, enabled: boolean) {
        const vendor = await this.prisma.vendor.findUnique({ where: { stripeAccountId } });
        if (!vendor) return enabled;

        if (vendor.payoutsEnabled !== enabled) {
            await this.prisma.vendor.update({ where: { id: vendor.id }, data: { payoutsEnabled: enabled } });
            if (enabled) await this.releaseFor(vendor.id);
        }
        return enabled;
    }

    // v1 account.updated events (still delivered for connected accounts)
    applyAccountState(account: { id: string; payouts_enabled?: boolean; capabilities?: { transfers?: string } | null }) {
        return this.applyTransferState(account.id, account.capabilities?.transfers === 'active' || Boolean(account.payouts_enabled));
    }

    // ---------------------------------------------------------- statements

    // A vendor's statement for a period: one line per settled vendor order, with
    // the split, and totals. Unsettled (not yet delivered) orders are left out.
    async statement(vendorId: string, from?: Date, to?: Date) {
        const vendor = await this.prisma.vendor.findUnique({ where: { id: vendorId }, select: { id: true, name: true } });
        if (!vendor) throw new NotFoundException(`Vendor with ID ${vendorId} not found`);

        const lines = await this.prisma.vendorOrder.findMany({
            where: {
                vendorId,
                payoutStatus: { not: 'NOT_DUE' },
                ...(from || to ? { updatedAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
            },
            orderBy: { updatedAt: 'desc' },
            select: {
                id: true, orderId: true, createdAt: true, updatedAt: true, subtotal: true, deliveryFee: true,
                commissionRate: true, commissionAmount: true, payoutAmount: true, payoutStatus: true,
                stripeTransferId: true, paidOutAt: true,
            },
        });

        const sum = (pick: (line: (typeof lines)[number]) => number) => lines.reduce((n, line) => n + pick(line), 0);
        return {
            vendor,
            from: from?.toISOString() ?? null,
            to: to?.toISOString() ?? null,
            lines,
            totals: {
                sales: sum((l) => l.subtotal),
                delivery: sum((l) => l.deliveryFee),
                commission: sum((l) => l.commissionAmount ?? 0),
                payout: sum((l) => l.payoutAmount ?? 0),
                paid: sum((l) => (l.payoutStatus === 'PAID' ? l.payoutAmount ?? 0 : 0)),
                pending: sum((l) => (l.payoutStatus === 'PENDING' ? l.payoutAmount ?? 0 : 0)),
                failed: sum((l) => (l.payoutStatus === 'FAILED' ? l.payoutAmount ?? 0 : 0)),
            },
        };
    }

    // Applies to deliveries from now on; settled orders keep the rate they had
    async setCommission(vendorId: string, rate: number | null) {
        const vendor = await this.prisma.vendor.findUnique({ where: { id: vendorId }, select: { id: true } });
        if (!vendor) throw new NotFoundException(`Vendor with ID ${vendorId} not found`);
        return this.prisma.vendor.update({ where: { id: vendorId }, data: { commissionRate: rate }, select: { id: true, commissionRate: true } });
    }

    // Admin: the platform's side - commission earned and what is still owed
    async platformSummary() {
        const grouped = await this.prisma.vendorOrder.groupBy({
            by: ['payoutStatus'],
            where: { payoutStatus: { not: 'NOT_DUE' } },
            _sum: { commissionAmount: true, payoutAmount: true },
            _count: { _all: true },
            orderBy: { payoutStatus: 'asc' },
        });
        return Object.fromEntries(grouped.map((row) => [row.payoutStatus, {
            count: row._count._all,
            commission: row._sum.commissionAmount ?? 0,
            payout: row._sum.payoutAmount ?? 0,
        }]));
    }
}
