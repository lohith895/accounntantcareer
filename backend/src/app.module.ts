import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { envValidationSchema } from '@common/config/env.validation';
import { RedisModule } from '@common/redis/redis.module';
import { RequestIdMiddleware } from '@common/middleware/request-id.middleware';
import { LoggingInterceptor } from '@common/interceptors/logging.interceptor';
import { IdempotencyInterceptor } from '@common/interceptors/idempotency.interceptor';
import {
  IdempotencyKey,
  IdempotencyKeySchema,
} from '@common/schemas/idempotency-key.schema';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { PolicyGuard } from '@common/guards/policy.guard';
import { RateLimitGuard } from '@common/guards/rate-limit.guard';
import { HealthModule } from '@modules/health/health.module';
import { AuditModule } from '@modules/audit/audit.module';
import { SettingsModule } from '@modules/settings/settings.module';
import { UsersModule } from '@modules/users/users.module';
import { AuthModule } from '@modules/auth/auth.module';
import { StorageModule } from '@common/storage/storage.module';
import { ClockModule } from '@common/utils/clock';
import { EmployersModule } from '@modules/employers/employers.module';
import { HrModule } from '@modules/hr/hr.module';
import { VacanciesModule } from '@modules/vacancies/vacancies.module';
import { CalendarModule } from '@modules/calendar/calendar.module';
import { AdminModule } from '@modules/admin/admin.module';
import { AllocationModule } from '@modules/allocation/allocation.module';
import { ApplicantsModule } from '@modules/applicants/applicants.module';
import { PaymentsModule } from '@modules/payments/payments.module';
import { ApplicationsModule } from '@modules/applications/applications.module';
import { SkillPassportModule } from '@modules/skill-passport/skill-passport.module';
import { AssessmentsModule } from '@modules/assessments/assessments.module';
import { AiModule } from '@modules/ai/ai.module';
import { InterviewsModule } from '@modules/interviews/interviews.module';
import { CommissionsModule } from '@modules/commissions/commissions.module';
import { PlacementsModule } from '@modules/placements/placements.module';
import { NotificationsModule } from '@modules/notifications/notifications.module';
import { ComplaintsModule } from '@modules/complaints/complaints.module';
import { ReferralsModule } from '@modules/referrals/referrals.module';
import { FilesModule } from '@modules/files/files.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      validationSchema: envValidationSchema,
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGODB_URI'),
      }),
    }),
    MongooseModule.forFeature([
      { name: IdempotencyKey.name, schema: IdempotencyKeySchema },
    ]),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const redisUrl = new URL(configService.getOrThrow<string>('REDIS_URL'));
        return {
          connection: {
            host: redisUrl.hostname,
            port: Number(redisUrl.port || 6379),
            password: redisUrl.password || undefined,
            lazyConnect: process.env.NODE_ENV === 'test',
            maxRetriesPerRequest: null,
          },
        };
      },
    }),
    RedisModule,
    StorageModule,
    ClockModule,
    HealthModule,
    AuditModule,
    SettingsModule,
    UsersModule,
    AuthModule,
    EmployersModule,
    HrModule,
    VacanciesModule,
    CalendarModule,
    AdminModule,
    AllocationModule,
    ApplicantsModule,
    PaymentsModule,
    ApplicationsModule,
    SkillPassportModule,
    AssessmentsModule,
    AiModule,
    InterviewsModule,
    CommissionsModule,
    PlacementsModule,
    NotificationsModule,
    ComplaintsModule,
    ReferralsModule,
    FilesModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PolicyGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
