import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { CatchEveryFilter } from './common/filters/catch-everything.filter';
import { AppController } from './app.controller';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { VendorsModule } from './vendors/vendors.module';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { CartsModule } from './carts/carts.module';
import { CategoriesModule } from './categories/categories.module';
import { ReviewsModule } from './reviews/reviews.module';
import { PaymentsModule } from './payments/payments.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { ClientIpThrottlerGuard } from './common/guards/client-ip-throttler.guard';
import { AdminModule } from './admin/admin.module';
import { SpeciesModule } from './species/species.module';
import { ProductVariantsModule } from './product-variants/product-variants.module';
import { AddressesModule } from './addresses/addresses.module';
import { DeliveryZonesModule } from './delivery-zones/delivery-zones.module';
import { AppCacheModule } from './cache/cache.module';
import { QueuesModule } from './queues/queues.module';
import { MailModule } from './mail/mail.module';
import { NotificationsModule } from './notifications/notifications.module';
import { UploadsModule } from './uploads/uploads.module';
import { DomainEventsModule } from './events/events.module';
import { MarketsModule } from './markets/markets.module';
import { PayoutsModule } from './payouts/payouts.module';
import { SupportModule } from './support/support.module';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';



@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit:100,
      }
    ]),
    EventEmitterModule.forRoot(),
    PrismaModule,
    UsersModule,
    AuthModule,
    VendorsModule,
    ProductsModule,
    OrdersModule,
    CartsModule,
    CategoriesModule,
    ReviewsModule,
    PaymentsModule,
    AdminModule,
    SpeciesModule,
    ProductVariantsModule,
    AddressesModule,
    DeliveryZonesModule,
    AppCacheModule,
    QueuesModule,
    MailModule,
    NotificationsModule,
    UploadsModule,
    DomainEventsModule,
    MarketsModule,
    PayoutsModule,
    SupportModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_FILTER, useClass: CatchEveryFilter },
    { provide: APP_GUARD, useClass: ClientIpThrottlerGuard },
    { provide:  APP_INTERCEPTOR, useClass: LoggingInterceptor},
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
