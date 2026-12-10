import { Module } from '@nestjs/common';
import { CartsService } from './carts.service';
import { CartsController } from './carts.controller';
import { DeliveryZonesModule } from '../delivery-zones/delivery-zones.module';
import { UploadsModule } from '../uploads/uploads.module';

@Module({
  imports: [DeliveryZonesModule, UploadsModule],
  controllers: [CartsController],
  providers: [CartsService],
})
export class CartsModule {}
