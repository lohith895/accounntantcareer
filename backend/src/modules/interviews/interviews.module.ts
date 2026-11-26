import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { INTERVIEWS_QUEUE } from '@common/constants/redis';
import { AllocationModule } from '@modules/allocation/allocation.module';
import { ApplicationsModule } from '@modules/applications/applications.module';
import { AuditModule } from '@modules/audit/audit.module';
import { SettingsModule } from '@modules/settings/settings.module';
import {
  ApplicantProfile,
  ApplicantProfileSchema,
} from '@modules/users/schemas/applicant-profile.schema';
import { Employer, EmployerSchema } from '@modules/users/schemas/employer.schema';
import { Vacancy, VacancySchema } from '@modules/vacancies/schemas/vacancy.schema';
import { Interview, InterviewSchema } from './schemas/interview.schema';
import {
  InterviewRecording,
  InterviewRecordingSchema,
} from './schemas/interview-recording.schema';
import { LIVEKIT_CLIENT, SdkLiveKitClient } from './livekit.client';
import { InterviewsService } from './interviews.service';
import { InterviewsController } from './interviews.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Interview.name, schema: InterviewSchema },
      { name: InterviewRecording.name, schema: InterviewRecordingSchema },
      { name: ApplicantProfile.name, schema: ApplicantProfileSchema },
      { name: Employer.name, schema: EmployerSchema },
      { name: Vacancy.name, schema: VacancySchema },
    ]),
    BullModule.registerQueue({ name: INTERVIEWS_QUEUE }),
    ApplicationsModule,
    AllocationModule,
    SettingsModule,
    AuditModule,
  ],
  controllers: [InterviewsController],
  providers: [
    InterviewsService,
    { provide: LIVEKIT_CLIENT, useClass: SdkLiveKitClient },
  ],
  exports: [InterviewsService],
})
export class InterviewsModule {}
