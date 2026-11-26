import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AllocationModule } from '@modules/allocation/allocation.module';
import {
  VacancyAssignment,
  VacancyAssignmentSchema,
} from '@modules/allocation/schemas/vacancy-assignment.schema';
import {
  VacancyAllocationEvent,
  VacancyAllocationEventSchema,
} from '@modules/allocation/schemas/vacancy-allocation-event.schema';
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
import { Application, ApplicationSchema } from './schemas/application.schema';
import {
  ApplicationStatusHistory,
  ApplicationStatusHistorySchema,
} from './schemas/application-status-history.schema';
import { ApplicationsService } from './applications.service';
import { ApplicationsController } from './applications.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Application.name, schema: ApplicationSchema },
      { name: ApplicationStatusHistory.name, schema: ApplicationStatusHistorySchema },
      { name: Vacancy.name, schema: VacancySchema },
      { name: ApplicantProfile.name, schema: ApplicantProfileSchema },
      { name: ApplicantEntitlement.name, schema: ApplicantEntitlementSchema },
      { name: Employer.name, schema: EmployerSchema },
      { name: HrProfile.name, schema: HrProfileSchema },
      { name: VacancyAssignment.name, schema: VacancyAssignmentSchema },
      { name: VacancyAllocationEvent.name, schema: VacancyAllocationEventSchema },
    ]),
    AllocationModule,
  ],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
