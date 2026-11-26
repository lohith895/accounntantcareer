import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { ALLOCATION_QUEUE } from '@common/constants/redis';
import { AuditModule } from '@modules/audit/audit.module';
import { EmployersModule } from '@modules/employers/employers.module';
import { Vacancy, VacancySchema } from './schemas/vacancy.schema';
import {
  VacancyHistory,
  VacancyHistorySchema,
} from './schemas/vacancy-history.schema';
import { VacanciesService } from './vacancies.service';
import { VacanciesController } from './vacancies.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Vacancy.name, schema: VacancySchema },
      { name: VacancyHistory.name, schema: VacancyHistorySchema },
    ]),
    BullModule.registerQueue({ name: ALLOCATION_QUEUE }),
    EmployersModule,
    AuditModule,
  ],
  controllers: [VacanciesController],
  providers: [VacanciesService],
  exports: [VacanciesService],
})
export class VacanciesModule {}
