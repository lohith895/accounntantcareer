import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { ALLOCATION_QUEUE } from '@common/constants/redis';
import { AuditModule } from '@modules/audit/audit.module';
import { CalendarModule } from '@modules/calendar/calendar.module';
import { EmployersModule } from '@modules/employers/employers.module';
import { SettingsModule } from '@modules/settings/settings.module';
import { HrProfile, HrProfileSchema } from '@modules/users/schemas/hr-profile.schema';
import { User, UserSchema } from '@modules/users/schemas/user.schema';
import { Vacancy, VacancySchema } from '@modules/vacancies/schemas/vacancy.schema';
import {
  VacancyAssignment,
  VacancyAssignmentSchema,
} from './schemas/vacancy-assignment.schema';
import {
  VacancyAllocationEvent,
  VacancyAllocationEventSchema,
} from './schemas/vacancy-allocation-event.schema';
import {
  AllocationOffer,
  AllocationOfferSchema,
} from './schemas/allocation-offer.schema';
import { AllocationService } from './allocation.service';
import { AllocationController } from './allocation.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Vacancy.name, schema: VacancySchema },
      { name: HrProfile.name, schema: HrProfileSchema },
      { name: User.name, schema: UserSchema },
      { name: VacancyAssignment.name, schema: VacancyAssignmentSchema },
      { name: VacancyAllocationEvent.name, schema: VacancyAllocationEventSchema },
      { name: AllocationOffer.name, schema: AllocationOfferSchema },
    ]),
    BullModule.registerQueue({ name: ALLOCATION_QUEUE }),
    SettingsModule,
    CalendarModule,
    EmployersModule,
    AuditModule,
  ],
  controllers: [AllocationController],
  providers: [AllocationService],
  exports: [AllocationService],
})
export class AllocationModule {}
