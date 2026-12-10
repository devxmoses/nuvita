import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { CacheNamespace } from '../cache/cache-keys';
import { slugify } from '../common/utils/slugify';
import { CreateMarketDto } from './dto/create-market.dto';
import { UpdateMarketDto } from './dto/update-market.dto';

// What the navigation needs per category: enough to render the mega-menu and the
// category rail, without each product.
const NAV_CATEGORY_SELECT = {
    id: true,
    name: true,
    slug: true,
    description: true,
    imageUrl: true,
    position: true,
    featured: true,
    filters: true,
    segments: true,
} as const;

@Injectable()
export class MarketsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly cache: CacheService,
    ) {}

    // The whole storefront navigation in one read: markets, their top-level
    // categories, and each category's subcategories. Every page renders the
    // header, so this is cached and only rebuilt when a market or category changes.
    navigation() {
        return this.cache.wrapList(CacheNamespace.Markets, { view: 'nav' }, 300, () =>
            this.prisma.market.findMany({
                orderBy: [{ position: 'asc' }, { name: 'asc' }],
                include: {
                    categories: {
                        // only roots: a subcategory reaches the nav through its parent
                        where: { parentId: null },
                        orderBy: [{ position: 'asc' }, { name: 'asc' }],
                        select: {
                            ...NAV_CATEGORY_SELECT,
                            children: {
                                orderBy: [{ position: 'asc' }, { name: 'asc' }],
                                select: { id: true, name: true, slug: true, position: true },
                            },
                        },
                    },
                },
            }),
        );
    }

    async findBySlug(slug: string) {
        const market = await this.prisma.market.findUnique({
            where: { slug },
            include: {
                categories: {
                    where: { parentId: null },
                    orderBy: [{ position: 'asc' }, { name: 'asc' }],
                    select: {
                        ...NAV_CATEGORY_SELECT,
                        children: {
                            orderBy: [{ position: 'asc' }, { name: 'asc' }],
                            select: { id: true, name: true, slug: true },
                        },
                    },
                },
            },
        });
        if (!market) throw new NotFoundException(`Market "${slug}" not found`);
        return market;
    }

    async create(dto: CreateMarketDto) {
        const market = await this.prisma.market.create({
            data: { ...dto, slug: slugify(dto.slug ?? dto.name) },
        });
        await this.cache.invalidate(CacheNamespace.Markets);
        return market;
    }

    async update(id: string, dto: UpdateMarketDto) {
        await this.findOne(id);
        const { slug, ...rest } = dto;
        const market = await this.prisma.market.update({
            where: { id },
            data: { ...rest, ...(slug ? { slug: slugify(slug) } : {}) },
        });
        await this.cache.invalidate(CacheNamespace.Markets);
        return market;
    }

    // Categories are detached (marketId -> null by the foreign key), not deleted:
    // a market is only a grouping, and removing one must not lose any catalogue.
    async remove(id: string) {
        await this.findOne(id);
        const market = await this.prisma.market.delete({ where: { id } });
        await this.cache.invalidate(CacheNamespace.Markets);
        await this.cache.invalidate(CacheNamespace.Products);
        return market;
    }

    private async findOne(id: string) {
        const market = await this.prisma.market.findUnique({ where: { id } });
        if (!market) throw new NotFoundException(`Market with ID ${id} not found`);
        return market;
    }
}
