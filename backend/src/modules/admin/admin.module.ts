import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SettingsModule } from '@modules/settings/settings.module';
import { User, UserSchema } from '@modules/users/schemas/user.schema';
import {
  ApplicantProfile,
  ApplicantProfileSchema,
} from '@modules/users/schemas/applicant-profile.schema';
import { Employer, EmployerSchema } from '@modules/users/schemas/employer.schema';
import { HrProfile, HrProfileSchema } from '@modules/users/schemas/hr-profile.schema';
import { Vacancy, VacancySchema } from '@modules/vacancies/schemas/vacancy.schema';
import {
  Application,
  ApplicationSchema,
} from '@modules/applications/schemas/application.schema';
import {
  CandidatePlacement,
  CandidatePlacementSchema,
} from '@modules/placements/schemas/candidate-placement.schema';
import {
  PaymentOrder,
  PaymentOrderSchema,
} from '@modules/payments/schemas/payment-order.schema';
import {
  HrCommission,
  HrCommissionSchema,
} from '@modules/commissions/schemas/hr-commission.schema';
import {
  PayoutBatch,
  PayoutBatchSchema,
} from '@modules/commissions/schemas/payout-batch.schema';
import {
  AssessmentAttempt,
  AssessmentAttemptSchema,
} from '@modules/assessments/schemas/assessment-attempt.schema';
import { AuditLog, AuditLogSchema } from '@modules/audit/schemas/audit-log.schema';
import { AdminOverviewService } from './admin-overview.service';
import { AdminOverviewController } from './admin-overview.controller';
import { AdminReportsService } from './admin-reports.service';
import { AdminReportsController } from './admin-reports.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: ApplicantProfile.name, schema: ApplicantProfileSchema },
      { name: Employer.name, schema: EmployerSchema },
      { name: HrProfile.name, schema: HrProfileSchema },
      { name: Vacancy.name, schema: VacancySchema },
      { name: Application.name, schema: ApplicationSchema },
      { name: CandidatePlacement.name, schema: CandidatePlacementSchema },
      { name: PaymentOrder.name, schema: PaymentOrderSchema },
      { name: HrCommission.name, schema: HrCommissionSchema },
      { name: PayoutBatch.name, schema: PayoutBatchSchema },
      { name: AssessmentAttempt.name, schema: AssessmentAttemptSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
    ]),
    SettingsModule,
  ],
  controllers: [AdminOverviewController, AdminReportsController],
  providers: [AdminOverviewService, AdminReportsService],
})
export class AdminModule {}
