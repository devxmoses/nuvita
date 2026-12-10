import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getQueueToken } from '@nestjs/bullmq';
import { StorageCleanupService } from './storage-cleanup.service';
import { StorageService } from './storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_MAINTENANCE } from '../queues/queue-names';

describe('StorageCleanupService', () => {
    let service: StorageCleanupService;
    let storage: { isConfigured: jest.Mock; listObjects: jest.Mock; delete: jest.Mock };
    const NOW = Date.parse('2026-12-10T12:00:00Z');
    const old = new Date(NOW - 3 * 86400000);
    const fresh = new Date(NOW - 60 * 60000);

    beforeEach(async () => {
        storage = {
            isConfigured: jest.fn().mockReturnValue(true),
            listObjects: jest.fn(async (prefix: string) => prefix === 'products/'
                ? [{ key: 'products/p1/kept.webp', lastModified: old }, { key: 'products/p9/orphan.webp', lastModified: old }, { key: 'products/p2/uploading.webp', lastModified: fresh }]
                : [{ key: 'vendors/v1/logo.webp', lastModified: old }, { key: 'vendors/v1/old-logo.webp', lastModified: old }]),
            delete: jest.fn(),
        };
        const module = await Test.createTestingModule({
            providers: [
                StorageCleanupService,
                { provide: StorageService, useValue: storage },
                { provide: ConfigService, useValue: { get: jest.fn() } },
                { provide: getQueueToken(QUEUE_MAINTENANCE), useValue: { upsertJobScheduler: jest.fn() } },
                {
                    provide: PrismaService,
                    useValue: {
                        productImage: { findMany: jest.fn().mockResolvedValue([{ key: 'products/p1/kept.webp' }, { key: 'https://images.example/x.jpg' }]) },
                        vendor: { findMany: jest.fn().mockResolvedValue([{ logoKey: 'vendors/v1/logo.webp' }]) },
                    },
                },
            ],
        }).compile();
        service = module.get(StorageCleanupService);
    });

    it('deletes only unreferenced objects older than the grace period', async () => {
        const report = await service.run(false, NOW);

        expect(report.orphaned.sort()).toEqual(['products/p9/orphan.webp', 'vendors/v1/old-logo.webp']);
        expect(storage.delete).toHaveBeenCalledTimes(2);
        expect(storage.delete).not.toHaveBeenCalledWith('products/p2/uploading.webp');
    });

    it('reports without deleting on a dry run', async () => {
        const report = await service.run(true, NOW);
        expect(report.orphaned).toHaveLength(2);
        expect(storage.delete).not.toHaveBeenCalled();
    });

    it('does nothing when no bucket is configured', async () => {
        storage.isConfigured.mockReturnValue(false);
        await expect(service.run(false, NOW)).resolves.toMatchObject({ scanned: 0, deleted: 0 });
        expect(storage.listObjects).not.toHaveBeenCalled();
    });
});
