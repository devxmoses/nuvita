import { Logger } from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job, UnrecoverableError } from 'bullmq';
import { QUEUE_PAYOUTS } from '../queues/queue-names';
import { PayoutJob, PayoutsService } from './payouts.service';

@Processor(QUEUE_PAYOUTS)
export class PayoutsProcessor extends WorkerHost {
    private readonly logger = new Logger(PayoutsProcessor.name);

    constructor(private readonly payouts: PayoutsService) {
        super();
    }

    async process(job: Job<{ vendorOrderId: string }>) {
        if (job.name !== PayoutJob.Transfer) throw new UnrecoverableError(`Unknown payout job: ${job.name}`);
        const result = await this.payouts.transfer(job.data.vendorOrderId);
        this.logger.log(`payout ${job.data.vendorOrderId}: ${result}`);
        return result;
    }

    // Retries are exhausted: record it, so the vendor and the admin can see it and
    // an admin can retry. The money is still with the platform, nothing is lost.
    @OnWorkerEvent('failed')
    async onFailed(job: Job<{ vendorOrderId: string }>, error: Error) {
        if (job.attemptsMade >= (job.opts.attempts ?? 1)) {
            this.logger.error(`payout ${job.data.vendorOrderId} failed: ${error.message}`);
            await this.payouts.markFailed(job.data.vendorOrderId);
        }
    }
}
