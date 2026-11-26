import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { ASSESSMENTS_QUEUE } from '@common/constants/redis';
import { SkillPassportModule } from '@modules/skill-passport/skill-passport.module';
import {
  ApplicantProfile,
  ApplicantProfileSchema,
} from '@modules/users/schemas/applicant-profile.schema';
import {
  AssessmentCategory,
  AssessmentCategorySchema,
} from './schemas/assessment-category.schema';
import {
  AssessmentTemplate,
  AssessmentTemplateSchema,
} from './schemas/assessment-template.schema';
import {
  AssessmentTemplateVersion,
  AssessmentTemplateVersionSchema,
} from './schemas/assessment-template-version.schema';
import {
  AssessmentAttempt,
  AssessmentAttemptSchema,
} from './schemas/assessment-attempt.schema';
import { AssessmentsService } from './assessments.service';
import { AssessmentsController } from './assessments.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AssessmentCategory.name, schema: AssessmentCategorySchema },
      { name: AssessmentTemplate.name, schema: AssessmentTemplateSchema },
      {
        name: AssessmentTemplateVersion.name,
        schema: AssessmentTemplateVersionSchema,
      },
      { name: AssessmentAttempt.name, schema: AssessmentAttemptSchema },
      { name: ApplicantProfile.name, schema: ApplicantProfileSchema },
    ]),
    BullModule.registerQueue({ name: ASSESSMENTS_QUEUE }),
    SkillPassportModule,
  ],
  controllers: [AssessmentsController],
  providers: [AssessmentsService],
  exports: [AssessmentsService],
})
export class AssessmentsModule {}
