import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { AI_QUEUE } from '@common/constants/redis';
import { AssessmentsModule } from '@modules/assessments/assessments.module';
import { SettingsModule } from '@modules/settings/settings.module';
import { VacanciesModule } from '@modules/vacancies/vacancies.module';
import {
  ApplicantProfile,
  ApplicantProfileSchema,
} from '@modules/users/schemas/applicant-profile.schema';
import { User, UserSchema } from '@modules/users/schemas/user.schema';
import {
  AiEvaluation,
  AiEvaluationSchema,
} from './schemas/ai-evaluation.schema';
import {
  AI_PROVIDERS,
  AiProvider,
  CloudflareProvider,
  GroqProvider,
  OllamaProvider,
} from './ai.providers';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AiEvaluation.name, schema: AiEvaluationSchema },
      { name: ApplicantProfile.name, schema: ApplicantProfileSchema },
      { name: User.name, schema: UserSchema },
    ]),
    BullModule.registerQueue({ name: AI_QUEUE }),
    SettingsModule,
    AssessmentsModule,
    VacanciesModule,
  ],
  controllers: [AiController],
  providers: [
    OllamaProvider,
    GroqProvider,
    CloudflareProvider,
    {
      provide: AI_PROVIDERS,
      inject: [OllamaProvider, GroqProvider, CloudflareProvider],
      useFactory: (
        ollama: OllamaProvider,
        groq: GroqProvider,
        cloudflare: CloudflareProvider,
      ): AiProvider[] => [ollama, groq, cloudflare],
    },
    AiService,
  ],
  exports: [AiService],
})
export class AiModule {}
