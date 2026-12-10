import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MarketsService } from './markets.service';
import { PrismaService } from '../prisma/prisma.service';
import { cacheServiceMock, infraProviders } from '../common/testing/infra-test-providers';
import { CacheNamespace } from '../cache/cache-keys';

describe('MarketsService', () => {
    let service: MarketsService;
    let prisma: { market: Record<string, jest.Mock> };
    let cache: ReturnType<typeof cacheServiceMock>;

    beforeEach(async () => {
        prisma = {
            market: {
                findMany: jest.fn().mockResolvedValue([]),
                findUnique: jest.fn(),
                create: jest.fn((args) => ({ id: 'm1', ...args.data })),
                update: jest.fn((args) => ({ id: args.where.id, ...args.data })),
                delete: jest.fn(),
            },
        };
        cache = cacheServiceMock();

        const module = await Test.createTestingModule({
            providers: [MarketsService, { provide: PrismaService, useValue: prisma }, ...infraProviders(cache)],
        }).compile();
        service = module.get(MarketsService);
    });

    it('builds the navigation from top-level categories only, in position order', async () => {
        await service.navigation();

        const args = prisma.market.findMany.mock.calls[0][0];
        expect(args.orderBy).toEqual([{ position: 'asc' }, { name: 'asc' }]);
        expect(args.include.categories.where).toEqual({ parentId: null });
        expect(args.include.categories.select.children).toBeDefined();
    });

    it('serves the navigation through the cache', async () => {
        await service.navigation();
        expect(cache.wrapList).toHaveBeenCalledWith(CacheNamespace.Markets, { view: 'nav' }, 300, expect.any(Function));
    });

    it('derives the slug from the name and drops the nav cache on create', async () => {
        const market = await service.create({ name: 'Livestock & Farm' });

        expect(market.slug).toBe('livestock-farm');
        expect(cache.invalidate).toHaveBeenCalledWith(CacheNamespace.Markets);
    });

    it('throws NotFoundException for an unknown slug', async () => {
        prisma.market.findUnique.mockResolvedValue(null);
        await expect(service.findBySlug('nope')).rejects.toThrow(NotFoundException);
    });

    it('drops product listings too when a market is deleted, since market filters change', async () => {
        prisma.market.findUnique.mockResolvedValue({ id: 'm1' });
        await service.remove('m1');

        expect(cache.invalidate).toHaveBeenCalledWith(CacheNamespace.Markets);
        expect(cache.invalidate).toHaveBeenCalledWith(CacheNamespace.Products);
    });
});
