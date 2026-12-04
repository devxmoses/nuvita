import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ImageOwnerOrAdminGuard implements CanActivate {
    constructor(private readonly prisma: PrismaService) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const user = request.user;
        if (!user) return false;

        const imageId = request.params.imageId;

        const image = await this.prisma.productImage.findUnique({
            where: { id: imageId },
            select: { product: { select: { vendor: { select: { ownerId: true } } } } },
        });
        if (!image) throw new NotFoundException(`Image with ID ${imageId} not found`);

        if (user.isAdmin === true) return true;
        if (image.product.vendor.ownerId === user.id) return true;

        throw new ForbiddenException('You do not own this product');
    }
}
