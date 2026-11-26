import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { PLACEMENTS_QUEUE } from '@common/constants/redis';
import { AuditModule } from '@modules/audit/audit.module';
import { CommissionsModule } from '@modules/commissions/commissions.module';
import { SettingsModule } from '@modules/settings/settings.module';
import {
  Application,
  ApplicationSchema,
} from '@modules/applications/schemas/application.schema';
import {
  ApplicationStatusHistory,
  ApplicationStatusHistorySchema,
} from '@modules/applications/schemas/application-status-history.schema';
import {
  ApplicantEntitlement,
  ApplicantEntitlementSchema,
} from '@modules/payments/schemas/applicant-entitlement.schema';
import {
  ApplicantProfile,
  ApplicantProfileSchema,
} from '@modules/users/schemas/applicant-profile.schema';
import { Employer, EmployerSchema } from '@modules/users/schemas/employer.schema';
import { HrProfile, HrProfileSchema } from '@modules/users/schemas/hr-profile.schema';
import { Vacancy, VacancySchema } from '@modules/vacancies/schemas/vacancy.schema';
import { JobOffer, JobOfferSchema } from './schemas/job-offer.schema';
import {
  CandidatePlacement,
  CandidatePlacementSchema,
} from './schemas/candidate-placement.schema';
import {
  PlacementDispute,
  PlacementDisputeSchema,
} from './schemas/placement-dispute.schema';
import { PlacementsService } from './placements.service';
import { PlacementsController } from './placements.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: JobOffer.name, schema: JobOfferSchema },
      { name: CandidatePlacement.name, schema: CandidatePlacementSchema },
      { name: PlacementDispute.name, schema: PlacementDisputeSchema },
      { name: Application.name, schema: ApplicationSchema },
      { name: ApplicationStatusHistory.name, schema: ApplicationStatusHistorySchema },
      { name: Vacancy.name, schema: VacancySchema },
      { name: ApplicantProfile.name, schema: ApplicantProfileSchema },
      { name: ApplicantEntitlement.name, schema: ApplicantEntitlementSchema },
      { name: Employer.name, schema: EmployerSchema },
      { name: HrProfile.name, schema: HrProfileSchema },
    ]),
    BullModule.registerQueue({ name: PLACEMENTS_QUEUE }),
    SettingsModule,
    AuditModule,
    CommissionsModule,
  ],
  controllers: [PlacementsController],
  providers: [PlacementsService],
  exports: [PlacementsService],
})
export class PlacementsModule {}
