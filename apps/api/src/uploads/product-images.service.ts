import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from './storage.service';
import { CreateProductImageDto } from './dto/create-product-image.dto';
import { PresignImageDto } from './dto/presign-image.dto';
import { CacheService } from '../cache/cache.service';
import { CacheNamespace } from '../cache/cache-keys';

@Injectable()
export class ProductImagesService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly storage: StorageService,
        private readonly cache: CacheService,
    ) {}

    private async assertProduct(productId: string) {
        const product = await this.prisma.product.findUnique({ where: { id: productId } });
        if (!product) throw new NotFoundException(`Product with ID ${productId} not found`);
        return product;
    }

    async presign(productId: string, dto: PresignImageDto) {
        await this.assertProduct(productId);
        // the key is namespaced by product, so a stray object is traceable to one
        return this.storage.presignUpload(`products/${productId}`, dto.mimeType, dto.bytes);
    }

    async findAllForProduct(productId: string) {
        await this.assertProduct(productId);

        const images = await this.prisma.productImage.findMany({
            where: { productId },
            orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        });

        // the row stores a key, never a url: a signed url expires, and a CDN domain
        // can change without rewriting every row
        return Promise.all(
            images.map(async (image) => ({ ...image, url: await this.storage.displayUrl(image.key) })),
        );
    }

    async create(productId: string, dto: CreateProductImageDto) {
        await this.assertProduct(productId);

        // the key must be one we issued for THIS product, or a vendor could claim
        // another vendor's uploaded object by passing its key
        if (!dto.key.startsWith(`products/${productId}/`)) {
            throw new BadRequestException('That key was not issued for this product');
        }

        // confirm the object actually landed before recording it
        const stat = await this.storage.statObject(dto.key);

        const image = await this.prisma.productImage.create({
            data: {
                productId,
                key: dto.key,
                alt: dto.alt?.trim() || null,
                position: dto.position ?? 0,
                bytes: stat.bytes,
                mimeType: stat.mimeType ?? null,
            },
        });

        await this.cache.invalidate(CacheNamespace.Products);

        return { ...image, url: await this.storage.urlFor(image.key) };
    }

    async remove(imageId: string) {
        const image = await this.prisma.productImage.findUnique({ where: { id: imageId } });
        if (!image) throw new NotFoundException(`Image with ID ${imageId} not found`);

        // row first, object second: a deleted row with a stranded object is
        // invisible to users, while a deleted object with a surviving row is a
        // broken image on the storefront
        await this.prisma.productImage.delete({ where: { id: imageId } });
        await this.storage.delete(image.key);
        await this.cache.invalidate(CacheNamespace.Products);

        return { id: imageId, deleted: true };
    }
}
