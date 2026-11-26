import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule, getQueueToken, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job, Queue } from 'bullmq';
import { envValidationSchema } from '@common/config/env.validation';
import {
  ALLOCATION_QUEUE,
  AUTH_NOTIFICATIONS_QUEUE,
  INTERVIEWS_QUEUE,
  PAYMENTS_QUEUE,
} from '@common/constants/redis';
import { RedisModule } from '@common/redis/redis.module';
import { StorageModule } from '@common/storage/storage.module';
import { ClockModule } from '@common/utils/clock';
import { AllocationModule } from '@modules/allocation/allocation.module';
import { AllocationProcessor } from '@modules/allocation/allocation.processor';
import { PaymentsModule } from '@modules/payments/payments.module';
import { PaymentsProcessor } from '@modules/payments/payments.processor';
import { AssessmentsModule } from '@modules/assessments/assessments.module';
import { AssessmentsProcessor } from '@modules/assessments/assessments.processor';
import { AiModule } from '@modules/ai/ai.module';
import { AiProcessor } from '@modules/ai/ai.processor';
import { InterviewsModule } from '@modules/interviews/interviews.module';
import { InterviewsProcessor } from '@modules/interviews/interviews.processor';
import { PlacementsModule } from '@modules/placements/placements.module';
import { PlacementsProcessor } from '@modules/placements/placements.processor';
import { NotificationsModule } from '@modules/notifications/notifications.module';
import { NotificationsProcessor } from '@modules/notifications/notifications.processor';

@Processor(AUTH_NOTIFICATIONS_QUEUE)
class AuthNotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(AuthNotificationsProcessor.name);

  async process(job: Job<Record<string, unknown>>): Promise<void> {
    this.logger.log(
      `Processing job ${job.name} (${job.id}) for ${String(job.data.identifier ?? 'unknown')}`,
    );
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGODB_URI'),
      }),
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const redisUrl = new URL(configService.getOrThrow<string>('REDIS_URL'));
        return {
          connection: {
            host: redisUrl.hostname,
            port: Number(redisUrl.port || 6379),
            password: redisUrl.password || undefined,
          },
        };
      },
    }),
    BullModule.registerQueue({ name: AUTH_NOTIFICATIONS_QUEUE }),
    RedisModule,
    StorageModule,
    ClockModule,
    AllocationModule,
    PaymentsModule,
    AssessmentsModule,
    AiModule,
    InterviewsModule,
    PlacementsModule,
    NotificationsModule,
  ],
  providers: [
    AuthNotificationsProcessor,
    AllocationProcessor,
    PaymentsProcessor,
    AssessmentsProcessor,
    AiProcessor,
    InterviewsProcessor,
    PlacementsProcessor,
    NotificationsProcessor,
  ],
})
class WorkerModule {}

async function bootstrapWorker(): Promise<void> {
  const logger = new Logger('WorkerBootstrap');
  const app = await NestFactory.createApplicationContext(WorkerModule);
  const allocationQueue = app.get<Queue>(getQueueToken(ALLOCATION_QUEUE));

  await allocationQueue.add(
    'allocation.inactivity',
    {},
    {
      jobId: 'daily-inactivity-check',
      repeat: { pattern: '0 9 * * *', tz: 'Asia/Kolkata' },
    },
  );

  const paymentsQueue = app.get<Queue>(getQueueToken(PAYMENTS_QUEUE));
  await paymentsQueue.add(
    'entitlements.expire',
    {},
    {
      jobId: 'daily-entitlement-expiry',
      repeat: { pattern: '30 0 * * *', tz: 'Asia/Kolkata' },
    },
  );

  const interviewsQueue = app.get<Queue>(getQueueToken(INTERVIEWS_QUEUE));
  await interviewsQueue.add(
    'interviews.retention-cleanup',
    {},
    {
      jobId: 'daily-recording-retention',
      repeat: { pattern: '0 2 * * *', tz: 'Asia/Kolkata' },
    },
  );

  logger.log('AccountantsCareer BullMQ worker started (auth-notifications + allocation)');
}

void bootstrapWorker();
