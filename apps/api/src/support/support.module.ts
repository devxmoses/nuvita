import { Module } from '@nestjs/common';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';
import { SystemStatusService } from './system-status.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { UploadsModule } from '../uploads/uploads.module';
import { PaymentsModule } from '../payments/payments.module';

@Module({
    imports: [NotificationsModule, UploadsModule, PaymentsModule],
    controllers: [SupportController],
    providers: [SupportService, SystemStatusService],
})
export class SupportModule {}
