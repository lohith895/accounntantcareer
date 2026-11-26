import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SettingsModule } from '@modules/settings/settings.module';
import {
  ApplicantProfile,
  ApplicantProfileSchema,
} from '@modules/users/schemas/applicant-profile.schema';
import {
  Application,
  ApplicationSchema,
} from '@modules/applications/schemas/application.schema';
import { Vacancy, VacancySchema } from '@modules/vacancies/schemas/vacancy.schema';
import { Employer, EmployerSchema } from '@modules/users/schemas/employer.schema';
import {
  CandidateSkillRecord,
  CandidateSkillRecordSchema,
} from './schemas/candidate-skill-record.schema';
import { SkillPassportService } from './skill-passport.service';
import { SkillPassportController } from './skill-passport.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CandidateSkillRecord.name, schema: CandidateSkillRecordSchema },
      { name: ApplicantProfile.name, schema: ApplicantProfileSchema },
      { name: Application.name, schema: ApplicationSchema },
      { name: Vacancy.name, schema: VacancySchema },
      { name: Employer.name, schema: EmployerSchema },
    ]),
    SettingsModule,
  ],
  controllers: [SkillPassportController],
  providers: [SkillPassportService],
  exports: [SkillPassportService],
})
export class SkillPassportModule {}
