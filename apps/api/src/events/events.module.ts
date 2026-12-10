import { Module } from '@nestjs/common';
import { OrderEventsListener } from './order-events.listener';

@Module({
  providers: [OrderEventsListener],
})
export class DomainEventsModule {}
