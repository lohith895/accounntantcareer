import {
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Model, Types } from 'mongoose';
import { z } from 'zod';
import { AI_QUEUE } from '@common/constants/redis';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { AssessmentsService } from '@modules/assessments/assessments.service';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { SettingsService } from '@modules/settings/settings.service';
import { VacanciesService } from '@modules/vacancies/vacancies.service';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';
import { User, UserDocument } from '@modules/users/schemas/user.schema';
import {
  AiEvaluation,
  AiEvaluationDocument,
} from './schemas/ai-evaluation.schema';
import { AI_PROVIDERS, AiEvaluationInput, AiProvider } from './ai.providers';
import { ClarificationDto, ReviewAiEvaluationDto } from './dto/ai.dto';

export const AiReportSchema = z.object({
  categoryScores: z
    .array(
      z.object({
        category: z.string().min(1),
        score: z.number().min(0),
        max: z.number().positive(),
      }),
    )
    .min(1),
  observations: z
    .array(
      z.object({
        claim: z.string().min(3),
        evidenceQuote: z.string().min(3),
      }),
    )
    .min(1),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  recommendations: z.array(z.string()),
  summary: z.string().min(5),
  confidence: z.number().min(0).max(1),
});

export type AiReport = z.infer<typeof AiReportSchema>;

const REPORT_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: [
    'categoryScores',
    'observations',
    'strengths',
    'gaps',
    'recommendations',
    'summary',
    'confidence',
  ],
  properties: {
    categoryScores: { type: 'array' },
    observations: { type: 'array' },
    strengths: { type: 'array' },
    gaps: { type: 'array' },
    recommendations: { type: 'array' },
    summary: { type: 'string' },
    confidence: { type: 'number' },
  },
};

@Injectable()
export class AiService {
  constructor(
    @InjectModel(AiEvaluation.name)
    private readonly evaluationModel: Model<AiEvaluationDocument>,
    @InjectModel(ApplicantProfile.name)
    private readonly applicantModel: Model<ApplicantProfileDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectQueue(AI_QUEUE) private readonly aiQueue: Queue,
    @Inject(AI_PROVIDERS) private readonly providers: AiProvider[],
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly settingsService: SettingsService,
    private readonly assessmentsService: AssessmentsService,
    private readonly vacanciesService: VacanciesService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async queueEvaluation(
    attemptId: string,
    actor: AuthenticatedUser,
  ): Promise<{ queued: true; jobId: string }> {
    await this.assessmentsService.getAttempt(attemptId, actor);
    const jobId = `ai-eval-${attemptId}`;
    await this.aiQueue.add(
      'ai.evaluate-attempt',
      { attemptId },
      {
        jobId,
        attempts: 6, // initial attempt + 5 retries (1m, 5m, 30m, 2h, 4h)
        backoff: { type: 'ai-backoff-schedule' },
      },
    );
    return { queued: true, jobId };
  }

  async runEvaluationJob(attemptId: string): Promise<Record<string, unknown>> {
    const { attempt, version } = await this.assessmentsService.getAttemptForAi(
      attemptId,
    );

    const subjectiveQuestions = version.questions.filter(
      (q) =>
        attempt.selectedQuestionIds.includes(q.id) &&
        ['WRITTEN', 'PRACTICAL', 'FILE_UPLOAD'].includes(q.type),
    );

    const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a.value]));
    const rubric = subjectiveQuestions
      .map((q) => `${q.id}: ${q.rubric || q.prompt} (max ${q.maxMarks})`)
      .join('\n');
    const modelAnswer = subjectiveQuestions
      .map((q) => `${q.id}: ${q.modelAnswer || 'Standard accounting accuracy'}`)
      .join('\n');
    const candidateAnswer = subjectiveQuestions
      .map((q) => `${q.id}: ${String(answerMap.get(q.id) ?? '')}`)
      .join('\n');

    // PII-free prompt input ONLY
    const promptInput: AiEvaluationInput = {
      rubric: rubric || 'General accounting proficiency',
      modelAnswer: modelAnswer || 'Accurate double-entry and GST/TDS compliance',
      candidateAnswer: candidateAnswer || 'No written response provided',
    };

    const { report, provider, modelTag, latencyMs } =
      await this.evaluateWithFallback(promptInput);

    const saved = await this.evaluationModel.create({
      attemptId: attempt._id,
      applicantId: attempt.applicantId,
      provider,
      modelTag,
      promptVersion: 'v1',
      schemaVersion: 'v1',
      latencyMs,
      status: 'PENDING_REVIEW',
      report,
    });

    return saved.toJSON() as Record<string, unknown>;
  }

  async evaluateWithFallback(input: AiEvaluationInput): Promise<{
    report: AiReport;
    provider: string;
    modelTag: string;
    latencyMs: number;
  }> {
    const fallbackRaw =
      (await this.settingsService.getValue('AI_FALLBACK_PROVIDERS')) ?? '[]';
    let enabledFallbacks: string[] = [];
    try {
      const parsed = JSON.parse(fallbackRaw) as unknown;
      if (Array.isArray(parsed)) {
        enabledFallbacks = parsed
          .filter((x): x is string => typeof x === 'string')
          .map((s) => s.trim().toLowerCase());
      }
    } catch {
      enabledFallbacks = [];
    }

    const activeNames = ['ollama', ...enabledFallbacks];
    const list = activeNames
      .map((name) => this.providers.find((p) => p.name === name))
      .filter((p): p is AiProvider => {
        if (!p) return false;
        if (p.name !== 'ollama' && p.isConfigured && !p.isConfigured()) {
          return false;
        }
        return true;
      });

    let lastError = 'No AI providers available';

    for (const provider of list) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const start = Date.now();
        try {
          const { raw, modelTag } = await provider.evaluate(
            input,
            REPORT_JSON_SCHEMA,
          );
          const parsed = AiReportSchema.parse(raw);
          return {
            report: parsed,
            provider: provider.name,
            modelTag,
            latencyMs: Date.now() - start,
          };
        } catch (err: unknown) {
          lastError = err instanceof Error ? err.message : String(err);
        }
      }
    }

    throw new ServiceUnavailableException({
      code: 'AI_EVALUATION_FAILED',
      message: `All AI providers failed: ${lastError}`,
    });
  }

  async markEvaluationFailed(
    attemptId: string,
    errorMessage: string,
  ): Promise<Record<string, unknown>> {
    const { attempt } = await this.assessmentsService.getAttemptForAi(attemptId);
    const modelTag =
      (await this.settingsService.getValue('OLLAMA_MODEL')) ?? 'qwen3:4b';

    const saved = await this.evaluationModel.create({
      attemptId: attempt._id,
      applicantId: attempt.applicantId,
      provider: 'ollama',
      modelTag,
      promptVersion: 'v1',
      schemaVersion: 'v1',
      latencyMs: 0,
      status: 'FAILED',
      report: {},
      errorMessage,
    });

    const admins = await this.userModel
      .find({ role: Role.ADMIN, status: 'ACTIVE' })
      .exec();
    for (const admin of admins) {
      await this.notificationsService.notify({
        userId: String(admin._id),
        title: 'AI Evaluation Failed',
        message: `AI evaluation failed after retries for attempt ${attemptId}: ${errorMessage}`,
        link: '/admin/dashboard',
        dedupeKey: `ai-eval-failed-${attemptId}-${String(admin._id)}`,
        email: admin.email,
      });
    }

    return saved.toJSON() as Record<string, unknown>;
  }

  async reviewEvaluation(
    evaluationId: string,
    dto: ReviewAiEvaluationDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(evaluationId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'AI evaluation not found' });
    }
    const doc = await this.evaluationModel.findById(evaluationId).exec();
    if (!doc) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'AI evaluation not found' });
    }

    doc.status = dto.approve ? 'APPROVED' : 'REJECTED';
    doc.reviewedByUserId = new Types.ObjectId(actor.userId);
    doc.reviewEdits = dto.edits ?? null;
    doc.reviewedAt = this.clock.now();
    await doc.save();

    return doc.toJSON() as Record<string, unknown>;
  }

  async requestClarification(
    evaluationId: string,
    dto: ClarificationDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(evaluationId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'AI evaluation not found' });
    }
    const doc = await this.evaluationModel.findById(evaluationId).exec();
    if (!doc) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'AI evaluation not found' });
    }

    if (actor.role === Role.APPLICANT) {
      const applicant = await this.applicantModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      if (!applicant || String(doc.applicantId) !== String(applicant._id)) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'AI evaluation not found',
        });
      }
    }

    doc.clarificationRequest = dto.message;
    doc.clarificationType = dto.type ?? 'CLARIFICATION';
    doc.clarificationRequestedAt = this.clock.now();
    await doc.save();
    return doc.toJSON() as Record<string, unknown>;
  }

  async getAttemptEvaluations(
    attemptId: string,
    actor: AuthenticatedUser,
  ): Promise<{ data: Record<string, unknown>[] }> {
    await this.assessmentsService.getAttempt(attemptId, actor);
    const filter: Record<string, unknown> = {
      attemptId: new Types.ObjectId(attemptId),
    };
    if (actor.role === Role.APPLICANT) {
      filter.status = 'APPROVED';
    }
    const items = await this.evaluationModel
      .find(filter)
      .sort({ createdAt: -1 })
      .exec();
    return { data: items.map((d) => d.toJSON() as Record<string, unknown>) };
  }

  async enhanceVacancyDescription(
    vacancyId: string,
    actor: AuthenticatedUser,
    guidance?: string,
  ): Promise<{ suggestion: string; enhancedAiDescription: string; accepted: boolean }> {
    const details = await this.vacanciesService.getDetails(vacancyId, actor);
    const rawDescription = String(details.rawDescription ?? '');
    const jobTitle = String(details.jobTitle ?? 'Accountant');
    const responsibilities = Array.isArray(details.responsibilities)
      ? (details.responsibilities as string[])
      : [];
    const candidateProfile = Array.isArray(details.accountingSkills)
      ? (details.accountingSkills as string[])
      : [];

    const combinedSource = [
      rawDescription,
      ...responsibilities,
      ...candidateProfile,
    ].join(' ');

    const suggestion = await this.generateSafeDescription(
      jobTitle,
      rawDescription,
      responsibilities,
      candidateProfile,
      guidance,
    );

    this.assertNoHallucinatedFacts(combinedSource, suggestion);
    await this.vacanciesService.setEnhancedAiDescription(vacancyId, suggestion);
    return { suggestion, enhancedAiDescription: suggestion, accepted: true };
  }

  assertNoHallucinatedFacts(rawDescription: string, suggestion: string): void {
    const rawLower = rawDescription.toLowerCase();
    const sugLower = suggestion.toLowerCase();

    const rawNumbers = new Set(rawLower.match(/\d+(?:\.\d+)?/g) ?? []);
    const sugNumbers = sugLower.match(/\d+(?:\.\d+)?/g) ?? [];
    for (const num of sugNumbers) {
      if (!rawNumbers.has(num)) {
        throw new UnprocessableEntityException({
          code: 'AI_HALLUCINATION_REJECTED',
          message: `AI suggestion introduced unverified number '${num}' not in rawDescription.`,
        });
      }
    }

    const restrictedTerms = [
      'lpa',
      'salary',
      'ctc',
      'pf',
      'esic',
      'bonus',
      'insurance',
      'b.com',
      'm.com',
      'mba',
      'inter ca',
    ];
    for (const term of restrictedTerms) {
      const inSuggestion = new RegExp(`\\b${term.replace('.', '\\.')}\\b`, 'i').test(
        sugLower,
      );
      const inRaw = new RegExp(`\\b${term.replace('.', '\\.')}\\b`, 'i').test(
        rawLower,
      );
      if (inSuggestion && !inRaw) {
        throw new UnprocessableEntityException({
          code: 'AI_HALLUCINATION_REJECTED',
          message: `AI suggestion introduced unverified term '${term}' not in rawDescription.`,
        });
      }
    }
  }

  private async generateSafeDescription(
    jobTitle: string,
    rawDescription: string,
    responsibilities: string[],
    candidateProfile: string[],
    guidance?: string,
  ): Promise<string> {
    const ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
    const ollamaModel =
      (await this.settingsService.getValue('OLLAMA_MODEL')) ?? 'qwen3:4b';

    const combinedSource = [
      rawDescription,
      ...responsibilities,
      ...candidateProfile,
    ].join(' ');

    try {
      const res = await fetch(`${ollamaUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: ollamaModel,
          stream: false,
          messages: [
            {
              role: 'system',
              content:
                'Rewrite and polish the accounting job description clearly and professionally using ONLY the facts provided in jobTitle, rawDescription, responsibilities, and candidateProfile. Do NOT invent any new numbers, salaries, benefits, or qualifications. Return plain polished text only.',
            },
            {
              role: 'user',
              content: JSON.stringify({
                jobTitle,
                rawDescription,
                responsibilities,
                candidateProfile,
                guidance: guidance ?? '',
              }),
            },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (res.ok) {
        const data = (await res.json()) as { message?: { content?: string } };
        const text = (data.message?.content ?? '').trim();
        if (text.length >= 20) {
          this.assertNoHallucinatedFacts(combinedSource, text);
          return text;
        }
      }
    } catch {
      // Fallback to structured polish when Ollama is unavailable or hallucinates
    }

    const parts = [rawDescription.trim()];
    if (responsibilities.length > 0) {
      parts.push(`Key Responsibilities: ${responsibilities.join('; ')}.`);
    }
    if (candidateProfile.length > 0) {
      parts.push(`Candidate Profile: ${candidateProfile.join('; ')}.`);
    }
    return parts.join('\n\n');
  }
}
