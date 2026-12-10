import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { QUEUE_MAINTENANCE } from '../queues/queue-names';
import { CLEANUP_JOB, StorageCleanupService } from './storage-cleanup.service';

@Processor(QUEUE_MAINTENANCE)
export class StorageCleanupProcessor extends WorkerHost {
    constructor(private readonly cleanup: StorageCleanupService) {
        super();
    }

    async process(job: Job) {
        if (job.name !== CLEANUP_JOB) return null;
        const report = await this.cleanup.run();
        return { scanned: report.scanned, deleted: report.deleted };
    }
}
