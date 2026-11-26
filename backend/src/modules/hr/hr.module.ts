import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '@modules/audit/audit.module';
import { HrProfile, HrProfileSchema } from '@modules/users/schemas/hr-profile.schema';
import { User, UserSchema } from '@modules/users/schemas/user.schema';
import { HrService } from './hr.service';
import { HrController } from './hr.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: HrProfile.name, schema: HrProfileSchema },
      { name: User.name, schema: UserSchema },
    ]),
    AuditModule,
  ],
  controllers: [HrController],
  providers: [HrService],
  exports: [HrService],
})
export class HrModule {}
