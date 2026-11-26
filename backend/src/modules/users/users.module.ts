import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from './schemas/user.schema';
import {
  ApplicantProfile,
  ApplicantProfileSchema,
} from './schemas/applicant-profile.schema';
import { Employer, EmployerSchema } from './schemas/employer.schema';
import { HrProfile, HrProfileSchema } from './schemas/hr-profile.schema';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: ApplicantProfile.name, schema: ApplicantProfileSchema },
      { name: Employer.name, schema: EmployerSchema },
      { name: HrProfile.name, schema: HrProfileSchema },
    ]),
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
