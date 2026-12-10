import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { QUEUE_EMAIL, QUEUE_MAINTENANCE, QUEUE_PAYOUTS } from './queue-names';
import { EmailProducer } from './email.producer';
import { EmailProcessor } from './email.processor';
import { MailModule } from '../mail/mail.module';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: { url: config.get<string>('REDIS_URL') ?? 'redis://localhost:6379' },
        defaultJobOptions: {
          // 3 tries, 2s then 4s then 8s. A provider blip resolves itself; a bad
          // payload does not, which is what removeOnFail: false is for.
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          // keep the last 100 successes for eyeballing, keep every failure
          removeOnComplete: 100,
          removeOnFail: false,
        },
      }),
    }),
    BullModule.registerQueue({ name: QUEUE_EMAIL }, { name: QUEUE_PAYOUTS }, { name: QUEUE_MAINTENANCE }),
    MailModule,
  ],
  providers: [EmailProducer, EmailProcessor],
  // BullModule is re-exported so feature modules (payouts) can @InjectQueue
  exports: [EmailProducer, BullModule],
})
export class QueuesModule {}
