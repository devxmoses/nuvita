import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { CacheNamespace } from '../cache/cache-keys';

// Reviews are public, so the author is shown the way a shop shows it - first
// name and an initial - never the full name or the email on the account.
export function publicAuthorName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  // Product.ratingAvg/ratingCount are a cache of the Review rows, rebuilt from the
  // rows on every write rather than nudged incrementally, so they cannot drift.
  // One aggregate over an indexed foreign key per review write is cheap.
  private async refreshProductRating(productId: string) {
    const aggregate = await this.prisma.review.aggregate({
      where: { productId },
      _avg: { rating: true },
      _count: { _all: true },
    });

    await this.prisma.product.update({
      where: { id: productId },
      data: {
        ratingAvg: Math.round((aggregate._avg.rating ?? 0) * 100) / 100,
        ratingCount: aggregate._count._all,
      },
    });
    // cards and sort-by-rating read these columns
    await this.cache.invalidate(CacheNamespace.Products);
  }

  async create(authorId: string, createReviewDto: CreateReviewDto) {
    const product = await this.prisma.product.findUnique({ where: { id: createReviewDto.productId } });
    if (!product) throw new NotFoundException(`Product with ID ${createReviewDto.productId} not found`);

    const verifiedPurchase = await this.prisma.orderItem.findFirst({
      where: {
        productId: createReviewDto.productId,
        order: { buyerId: authorId, status: 'DELIVERED' },
      },
    });
    if (!verifiedPurchase) {
      throw new ForbiddenException('You can only review products from a delivered order');
    }

    const review = await this.prisma.review.create({
      data: {
        ...createReviewDto,
        authorId,
      },
    });
    await this.refreshProductRating(review.productId);
    return review;
  }

  async findAll(productId?: string) {
    const reviews = await this.prisma.review.findMany({
      where: productId ? { productId } : undefined,
      orderBy: { createdAt: 'desc' },
      include: { author: { select: { name: true } } },
    });

    return reviews.map(({ author, ...review }) => ({
      ...review,
      authorName: publicAuthorName(author.name),
    }));
  }

  // The products a buyer may still review: delivered, and not reviewed yet
  async pendingForAuthor(authorId: string) {
    const items = await this.prisma.orderItem.findMany({
      where: {
        order: { buyerId: authorId, status: 'DELIVERED' },
        product: { reviews: { none: { authorId } } },
      },
      distinct: ['productId'],
      select: { productId: true, productName: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return items;
  }

  async findOne(id: string) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException(`Review with ID ${id} not found`);
    return review;
  }

  async update(id: string, updateReviewDto: UpdateReviewDto) {
    await this.findOne(id);
    const review = await this.prisma.review.update({ where: { id }, data: updateReviewDto });
    await this.refreshProductRating(review.productId);
    return review;
  }

  async remove(id: string) {
    await this.findOne(id);
    const review = await this.prisma.review.delete({ where: { id } });
    await this.refreshProductRating(review.productId);
    return review;
  }
}
