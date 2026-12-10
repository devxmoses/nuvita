import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getQueueToken } from '@nestjs/bullmq';
import { PayoutsService } from './payouts.service';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_PAYOUTS } from '../queues/queue-names';

describe('PayoutsService', () => {
    let service: PayoutsService;
    let prisma: any;
    let queue: { add: jest.Mock; remove: jest.Mock };
    let transfers: { create: jest.Mock };
    let env: Record<string, string | undefined>;

    const DELIVERED = { id: 'vo1', orderId: 'o1', status: 'DELIVERED', subtotal: 10000, deliveryFee: 500, vendor: { commissionRate: null } };

    beforeEach(async () => {
        prisma = {
            vendorOrder: {
                findUnique: jest.fn().mockResolvedValue(DELIVERED),
                updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                update: jest.fn(),
                findMany: jest.fn().mockResolvedValue([]),
            },
            vendor: { findUnique: jest.fn(), update: jest.fn() },
        };
        queue = { add: jest.fn(), remove: jest.fn().mockResolvedValue(undefined) };
        env = { STRIPE_SECRET_KEY: 'sk_test_x', PLATFORM_COMMISSION_RATE: '0.1' };
        const module = await Test.createTestingModule({
            providers: [
                PayoutsService,
                { provide: PrismaService, useValue: prisma },
                { provide: ConfigService, useValue: { get: (k: string) => env[k] } },
                { provide: getQueueToken(QUEUE_PAYOUTS), useValue: queue },
            ],
        }).compile();
        service = module.get(PayoutsService);
        transfers = { create: jest.fn().mockResolvedValue({ id: 'tr_1' }) };
        (service as any).stripe = { transfers };
    });

    describe('settle', () => {
        it('fixes the split once, at the rate in force, and queues the transfer', async () => {
            await expect(service.settle('vo1')).resolves.toEqual({ vendorOrderId: 'vo1', commission: 1000, payout: 9500 });

            expect(prisma.vendorOrder.updateMany).toHaveBeenCalledWith({
                where: { id: 'vo1', payoutStatus: 'NOT_DUE' },
                data: { commissionRate: 0.1, commissionAmount: 1000, payoutAmount: 9500, payoutStatus: 'PENDING' },
            });
            expect(queue.add).toHaveBeenCalledWith('transfer', { vendorOrderId: 'vo1' }, { jobId: 'payout-vo1' });
        });

        it('does not queue again when the order was already settled (a replayed event)', async () => {
            prisma.vendorOrder.updateMany.mockResolvedValue({ count: 0 });
            await service.settle('vo1');
            expect(queue.add).not.toHaveBeenCalled();
        });

        it('ignores a vendor order that is not delivered', async () => {
            prisma.vendorOrder.findUnique.mockResolvedValue({ ...DELIVERED, status: 'SHIPPED' });
            await expect(service.settle('vo1')).resolves.toBeNull();
            expect(prisma.vendorOrder.updateMany).not.toHaveBeenCalled();
        });
    });

    describe('transfer', () => {
        const pending = (vendor: object) => ({ id: 'vo1', orderId: 'o1', payoutStatus: 'PENDING', payoutAmount: 9500, vendor: { id: 'v1', ...vendor } });

        it('transfers to the connected account with an idempotency key and marks it paid', async () => {
            prisma.vendorOrder.findUnique.mockResolvedValue(pending({ stripeAccountId: 'acct_1', payoutsEnabled: true }));

            await expect(service.transfer('vo1')).resolves.toBe('paid');

            expect(transfers.create).toHaveBeenCalledWith(
                expect.objectContaining({ amount: 9500, currency: 'usd', destination: 'acct_1', transfer_group: 'order-o1' }),
                { idempotencyKey: 'payout-vo1' },
            );
            expect(prisma.vendorOrder.update).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({ payoutStatus: 'PAID', stripeTransferId: 'tr_1' }),
            }));
        });

        it('holds the payout while the vendor has not finished onboarding', async () => {
            prisma.vendorOrder.findUnique.mockResolvedValue(pending({ stripeAccountId: 'acct_1', payoutsEnabled: false }));
            await expect(service.transfer('vo1')).resolves.toBe('held');
            expect(transfers.create).not.toHaveBeenCalled();
        });

        it('skips a payout that is no longer pending', async () => {
            prisma.vendorOrder.findUnique.mockResolvedValue({ ...pending({}), payoutStatus: 'PAID' });
            await expect(service.transfer('vo1')).resolves.toBe('skipped');
        });
    });

    describe('Connect account state', () => {
        it('releases held payouts when the account becomes able to receive transfers', async () => {
            prisma.vendor.findUnique.mockResolvedValue({ id: 'v1', payoutsEnabled: false });
            prisma.vendorOrder.findMany.mockResolvedValue([{ id: 'vo1' }, { id: 'vo2' }]);

            await service.applyAccountState({ id: 'acct_1', capabilities: { transfers: 'active' } } as any);

            expect(prisma.vendor.update).toHaveBeenCalledWith({ where: { id: 'v1' }, data: { payoutsEnabled: true } });
            expect(queue.add).toHaveBeenCalledTimes(2);
        });

        it('does nothing for an account no vendor owns', async () => {
            prisma.vendor.findUnique.mockResolvedValue(null);
            await expect(service.applyAccountState({ id: 'acct_x', payouts_enabled: true } as any)).resolves.toBe(true);
            expect(prisma.vendor.update).not.toHaveBeenCalled();
        });
    });

    describe('statement', () => {
        it('totals the split by payout status', async () => {
            prisma.vendor.findUnique.mockResolvedValue({ id: 'v1', name: 'Ridgeway' });
            prisma.vendorOrder.findMany.mockResolvedValue([
                { subtotal: 10000, deliveryFee: 500, commissionAmount: 1200, payoutAmount: 9300, payoutStatus: 'PAID' },
                { subtotal: 5000, deliveryFee: 0, commissionAmount: 600, payoutAmount: 4400, payoutStatus: 'PENDING' },
            ]);

            const { totals } = await service.statement('v1');

            expect(totals).toEqual({ sales: 15000, delivery: 500, commission: 1800, payout: 13700, paid: 9300, pending: 4400, failed: 0 });
        });
    });
});
