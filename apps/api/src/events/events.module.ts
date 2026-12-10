import { Module } from '@nestjs/common';
import { OrderEventsListener } from './order-events.listener';
import { PayoutsModule } from '../payouts/payouts.module';

@Module({
  imports: [PayoutsModule],
  providers: [OrderEventsListener],
})
export class DomainEventsModule {}
