import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { ProductImagesService } from './product-images.service';
import { ProductImagesController } from './product-images.controller';
import { ImageOwnerOrAdminGuard } from './guards/image-owner-or-admin.guard';
import { StorageCleanupService } from './storage-cleanup.service';
import { StorageCleanupProcessor } from './storage-cleanup.processor';
import { StorageCleanupController } from './storage-cleanup.controller';

@Module({
  controllers: [ProductImagesController, StorageCleanupController],
  providers: [StorageService, ProductImagesService, ImageOwnerOrAdminGuard, StorageCleanupService, StorageCleanupProcessor],
  exports: [StorageService],
})
export class UploadsModule {}
