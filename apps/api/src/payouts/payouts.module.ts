import { Module } from '@nestjs/common';
import { PayoutsService } from './payouts.service';
import { PayoutsProcessor } from './payouts.processor';
import { PayoutsController } from './payouts.controller';

// The payouts queue itself is registered in QueuesModule (global)
@Module({
    controllers: [PayoutsController],
    providers: [PayoutsService, PayoutsProcessor],
    exports: [PayoutsService],
})
export class PayoutsModule {}
