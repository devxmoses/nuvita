import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from './storage.service';
import { QUEUE_MAINTENANCE } from '../queues/queue-names';

export const CLEANUP_JOB = 'storage-cleanup';

// Prefixes the API writes uploads under. Anything else in the bucket is not ours
// to judge, so the job never lists outside these.
const PREFIXES = ['products/', 'vendors/'];

// An object younger than this may belong to an upload that has not been
// confirmed yet (presign -> PUT -> POST is three requests), so it is left alone.
const GRACE_MS = 24 * 60 * 60 * 1000;

export interface CleanupReport {
    scanned: number;
    referenced: number;
    orphaned: string[];
    deleted: number;
    dryRun: boolean;
}

// Deleting an image row removes its object straight away, but a few paths leave
// objects behind: a product or vendor deleted with all its rows (the cascade
// does not reach the bucket), an upload that was signed and sent but never
// confirmed, or a delete whose object removal failed. This job sweeps them.
@Injectable()
export class StorageCleanupService implements OnApplicationBootstrap {
    private readonly logger = new Logger(StorageCleanupService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly storage: StorageService,
        private readonly config: ConfigService,
        @InjectQueue(QUEUE_MAINTENANCE) private readonly queue: Queue,
    ) {}

    // Registers the nightly schedule once Redis and a bucket are both configured.
    // upsertJobScheduler is idempotent, so every instance can call it on boot and
    // there is still exactly one schedule.
    async onApplicationBootstrap() {
        if (!this.config.get<string>('REDIS_URL') || !this.storage.isConfigured()) return;
        try {
            await this.queue.upsertJobScheduler(CLEANUP_JOB, { pattern: this.config.get<string>('STORAGE_CLEANUP_CRON') ?? '30 3 * * *' }, { name: CLEANUP_JOB });
        } catch (error) {
            this.logger.warn(`could not schedule storage cleanup: ${(error as Error).message}`);
        }
    }

    async run(dryRun = false, now = Date.now()): Promise<CleanupReport> {
        if (!this.storage.isConfigured()) return { scanned: 0, referenced: 0, orphaned: [], deleted: 0, dryRun };

        const [images, vendors] = await Promise.all([
            this.prisma.productImage.findMany({ select: { key: true } }),
            this.prisma.vendor.findMany({ where: { logoKey: { not: null } }, select: { logoKey: true } }),
        ]);
        const referenced = new Set<string>([...images.map((i) => i.key), ...vendors.map((v) => v.logoKey!)]);

        const objects = (await Promise.all(PREFIXES.map((prefix) => this.storage.listObjects(prefix)))).flat();
        const orphaned = objects
            .filter((object) => !referenced.has(object.key) && now - object.lastModified.getTime() > GRACE_MS)
            .map((object) => object.key);

        if (!dryRun) {
            for (const key of orphaned) await this.storage.delete(key);
        }
        if (orphaned.length) this.logger.log(`${dryRun ? 'would delete' : 'deleted'} ${orphaned.length} orphaned objects`);
        return { scanned: objects.length, referenced: referenced.size, orphaned, deleted: dryRun ? 0 : orphaned.length, dryRun };
    }
}
