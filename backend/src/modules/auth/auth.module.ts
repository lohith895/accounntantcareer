import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { BullModule } from '@nestjs/bullmq';
import { AUTH_NOTIFICATIONS_QUEUE } from '@common/constants/redis';
import { AuditModule } from '@modules/audit/audit.module';
import { UsersModule } from '@modules/users/users.module';
import { UserSession, UserSessionSchema } from './schemas/user-session.schema';
import {
  OtpVerification,
  OtpVerificationSchema,
} from './schemas/otp-verification.schema';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: UserSession.name, schema: UserSessionSchema },
      { name: OtpVerification.name, schema: OtpVerificationSchema },
    ]),
    JwtModule.register({}),
    BullModule.registerQueue({ name: AUTH_NOTIFICATIONS_QUEUE }),
    UsersModule,
    AuditModule,
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
