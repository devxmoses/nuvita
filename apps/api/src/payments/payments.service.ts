import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import Stripe from 'stripe';
import { ConfigService } from '@nestjs/config';
import { PayoutsService } from '../payouts/payouts.service';

export type PaymentsMode = 'stripe' | 'demo' | 'disabled';

@Injectable()
export class PaymentsService {
    private readonly logger = new Logger(PaymentsService.name);
    // undefined when no secret key is configured: the API still boots, and
    // payment endpoints answer with a clear 400 instead of crashing at startup
    private readonly stripe?: Stripe;

    constructor(
        private readonly prisma: PrismaService,
        private readonly configService: ConfigService,
        private readonly payouts: PayoutsService,
    ){
        const key = this.configService.get<string>('STRIPE_SECRET_KEY');
        this.stripe = key ? new Stripe(key) : undefined;
    }

    // Demo mode lets the storefront be shown end to end without Stripe keys: the
    // buyer "pays" with one click and the order moves to PAID. It is refused in
    // production whatever the variable says, so a stray PAYMENTS_MODE can never
    // hand out free orders on the live site.
    mode(): PaymentsMode {
        const demo = this.configService.get<string>('PAYMENTS_MODE') === 'demo'
            && this.configService.get<string>('NODE_ENV') !== 'production';
        if(demo) return 'demo';
        return this.stripe ? 'stripe' : 'disabled';
    }

    private requireStripe(): Stripe {
        if(!this.stripe) throw new BadRequestException('Card payments are not configured on this server');
        return this.stripe;
    }

    private async ownPendingOrder(userId: string, orderId: string){
        const order = await this.prisma.order.findUnique({where:{id:orderId}});
        if(!order) throw new NotFoundException(`Order with ID ${orderId} not found`);
        if(order.buyerId !== userId) throw new ForbiddenException('This is not your order');
        return order;
    }

    async createIntent(userId:string, orderId:string){
        const stripe = this.requireStripe();
        const order = await this.ownPendingOrder(userId, orderId);
        if(order.status !== 'PENDING'){
            throw new ConflictException(`Order is already ${order.status}`);
        }

        // Stripe replays the original response for a repeated idempotency key rather
        // than opening a second intent, so a buyer who reloads checkout gets the same
        // intent back instead of two live ones they could both pay. Keys live 24h.
        const paymentIntent = await stripe.paymentIntents.create(
            {
                amount: order.total,
                currency: 'usd',
                metadata: { orderId: order.id},
            },
            {idempotencyKey:`order-intent-${order.id}`},
        );
        // upsert, not create: on a replayed intent the row already exists, and if an
        // earlier attempt opened the intent but died before writing the row, this call
        // heals it. Either way we end up with exactly one row per intent.
        await this.prisma.payment.upsert({
            where:{ stripePaymentIntentId: paymentIntent.id},
            update:{},
            create:{
                orderId: order.id,
                stripePaymentIntentId: paymentIntent.id,
                amount:order.total,
                currency:'usd',
            }
        });

        return { clientSecret: paymentIntent.client_secret}
    }

    // The one place a successful charge is recorded, shared by the webhook and by
    // sync below, so both paths apply exactly the same rules.
    private async recordSucceeded(intentId: string){
        await this.prisma.$transaction(async(tx)=>{
            const payment = await tx.payment.findUnique({
                where:{stripePaymentIntentId:intentId},
                include:{order:true},
            });
            // An intent we have no row for is nothing we can act on. Returning
            // quietly acknowledges the event; throwing would make Stripe retry
            // the same dead event with backoff for about three days.
            if(!payment) return;

            await tx.payment.update({
                where:{id: payment.id},
                data:{status:'SUCCEEDED'}
            });

            // Only a still-pending order may become PAID. If the buyer cancelled
            // while the charge was in flight, cancel() has already restocked the
            // items, so flipping to PAID here would sell stock we no longer hold.
            // Record the payment and leave the order cancelled; the money has to
            // be refunded out of band.
            if(payment.order.status === 'PENDING'){
                await tx.order.update({
                    where:{id:payment.orderId},
                    data:{status:'PAID'},
                });
            }
        });
    }

    private async recordFailed(intentId: string){
        // updateMany matches zero rows without throwing, so an unknown
        // intent is acknowledged instead of triggering Stripe retries.
        await this.prisma.payment.updateMany({
            where:{ stripePaymentIntentId: intentId},
            data:{status:'FAILED'},
        });
    }

    async handleWebhookEvent(signature:string, rawBody: Buffer){
        const stripe = this.requireStripe();
        let event: Stripe.Event;
        try{
            event = stripe.webhooks.constructEvent(
                rawBody,
                signature,
                this.configService.get<string>('STRIPE_WEBHOOK_SECRET')!,
            )
        } catch(err){
            throw new BadRequestException(`Webhook signature verification failed : ${(err as Error).message}`);
        }

        switch(event.type){
            case 'payment_intent.succeeded':
                await this.recordSucceeded((event.data.object as Stripe.PaymentIntent).id);
                break;
            case 'payment_intent.payment_failed':
                await this.recordFailed((event.data.object as Stripe.PaymentIntent).id);
                break;
            // a vendor finished (or lost) Connect verification: hold or release payouts
            case 'account.updated':
                await this.payouts.applyAccountState(event.data.object as Stripe.Account);
                break;
        }

        return { received: true};
    }

    // Called by the browser right after Stripe.js confirms the card. The webhook is
    // the authority, but it can lag or - on a laptop without the Stripe CLI - never
    // arrive; asking Stripe directly closes that gap. It trusts Stripe's answer,
    // never the browser's, so a buyer cannot mark their own order paid.
    async sync(userId: string, orderId: string){
        const stripe = this.requireStripe();
        await this.ownPendingOrder(userId, orderId);

        const payments = await this.prisma.payment.findMany({where:{orderId}});
        for(const payment of payments){
            const intent = await stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);
            if(intent.status === 'succeeded') await this.recordSucceeded(intent.id);
            else if(intent.status === 'requires_payment_method' && intent.last_payment_error) await this.recordFailed(intent.id);
        }

        const order = await this.prisma.order.findUniqueOrThrow({where:{id:orderId}, select:{id:true, status:true}});
        return order;
    }

    async demoConfirm(userId: string, orderId: string){
        if(this.mode() !== 'demo'){
            throw new ForbiddenException('Demo payments are disabled on this server');
        }
        const order = await this.ownPendingOrder(userId, orderId);
        if(order.status !== 'PENDING'){
            throw new ConflictException(`Order is already ${order.status}`);
        }

        // a recognisable fake intent id, so demo payments are easy to find and purge
        const intentId = `demo_${order.id}`;
        await this.prisma.payment.upsert({
            where:{stripePaymentIntentId:intentId},
            update:{},
            create:{orderId:order.id, stripePaymentIntentId:intentId, amount:order.total, currency:'usd'},
        });
        await this.recordSucceeded(intentId);
        this.logger.warn(`demo payment recorded for order ${order.id}`);

        return this.prisma.order.findUniqueOrThrow({where:{id:orderId}, select:{id:true, status:true}});
    }
}
