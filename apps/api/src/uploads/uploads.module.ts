import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { ProductImagesService } from './product-images.service';
import { ProductImagesController } from './product-images.controller';
import { ImageOwnerOrAdminGuard } from './guards/image-owner-or-admin.guard';

@Module({
  controllers: [ProductImagesController],
  providers: [StorageService, ProductImagesService, ImageOwnerOrAdminGuard],
  exports: [StorageService],
})
export class UploadsModule {}
