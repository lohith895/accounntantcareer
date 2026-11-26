import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  ApplicantProfile,
  ApplicantProfileSchema,
} from '@modules/users/schemas/applicant-profile.schema';
import { ApplicantsService } from './applicants.service';
import { ApplicantsController } from './applicants.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ApplicantProfile.name, schema: ApplicantProfileSchema },
    ]),
  ],
  controllers: [ApplicantsController],
  providers: [ApplicantsService],
  exports: [ApplicantsService],
})
export class ApplicantsModule {}
