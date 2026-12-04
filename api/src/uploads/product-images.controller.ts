import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ProductImagesService } from './product-images.service';
import { PresignImageDto } from './dto/presign-image.dto';
import { CreateProductImageDto } from './dto/create-product-image.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ProductOwnerOrAdminGuard } from '../products/guards/product-owner-or-admin.guard';
import { ImageOwnerOrAdminGuard } from './guards/image-owner-or-admin.guard';

@ApiTags('product images')
@Controller()
export class ProductImagesController {
  constructor(private readonly imagesService: ProductImagesService) {}

  @ApiOperation({
    summary: 'List a product images with read urls',
    description:
      'Rows store the object key; the url is generated per request and is either a ' +
      'CDN url or a short-lived signed GET.',
  })
  @ApiParam({ name: 'id', description: 'Product id' })
  @Get('products/:id/images')
  findAll(@Param('id') productId: string) {
    return this.imagesService.findAllForProduct(productId);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Step 1 - get a presigned upload url',
    description:
      'Returns a URL to PUT the bytes to directly. The signature pins the content ' +
      'type and exact byte length and expires in 5 minutes.',
  })
  @ApiParam({ name: 'id', description: 'Product id' })
  @ApiResponse({ status: 201, description: 'uploadUrl, key and the headers you must send' })
  @ApiResponse({ status: 400, description: 'Unsupported type, too large, or storage not configured' })
  @ApiResponse({ status: 403, description: 'You do not own this product' })
  @UseGuards(JwtAuthGuard, ProductOwnerOrAdminGuard)
  @Post('products/:id/images/presign')
  presign(@Param('id') productId: string, @Body() presignImageDto: PresignImageDto) {
    return this.imagesService.presign(productId, presignImageDto);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Step 2 - record the uploaded image',
    description: 'Verifies the object exists in the bucket before writing the row.',
  })
  @ApiParam({ name: 'id', description: 'Product id' })
  @ApiResponse({ status: 201, description: 'The image row, with a read url' })
  @ApiResponse({ status: 400, description: 'Key not issued for this product, or nothing was uploaded' })
  @UseGuards(JwtAuthGuard, ProductOwnerOrAdminGuard)
  @Post('products/:id/images')
  create(@Param('id') productId: string, @Body() createProductImageDto: CreateProductImageDto) {
    return this.imagesService.create(productId, createProductImageDto);
  }

  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete an image you own' })
  @ApiParam({ name: 'imageId' })
  @ApiResponse({ status: 403, description: 'You do not own this product' })
  @UseGuards(JwtAuthGuard, ImageOwnerOrAdminGuard)
  @Delete('product-images/:imageId')
  remove(@Param('imageId') imageId: string) {
    return this.imagesService.remove(imageId);
  }
}
