import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Connection, Model, Types } from 'mongoose';
import { randomInt } from 'crypto';
import { ASSESSMENTS_QUEUE } from '@common/constants/redis';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { runInTransaction } from '@common/utils/transaction.helper';
import { SkillPassportService } from '@modules/skill-passport/skill-passport.service';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';
import {
  AssessmentCategory,
  AssessmentCategoryDocument,
} from './schemas/assessment-category.schema';
import {
  AssessmentTemplate,
  AssessmentTemplateDocument,
} from './schemas/assessment-template.schema';
import {
  AssessmentTemplateVersion,
  AssessmentTemplateVersionDocument,
  FrozenQuestion,
} from './schemas/assessment-template-version.schema';
import {
  AssessmentAttempt,
  AssessmentAttemptDocument,
} from './schemas/assessment-attempt.schema';
import {
  CreateTemplateDto,
  CreateTemplateVersionDto,
  ManualGradeDto,
  SaveAnswerDto,
} from './dto/assessment.dto';

const BLUEPRINT_CATEGORIES = [
  { code: 'ACCOUNTING_FUNDAMENTALS', name: 'Accounting Fundamentals' },
  { code: 'JOURNAL_ENTRIES', name: 'Journal Entries' },
  { code: 'LEDGER', name: 'Ledger' },
  { code: 'TRIAL_BALANCE', name: 'Trial Balance' },
  { code: 'FINAL_ACCOUNTS', name: 'Final Accounts' },
  { code: 'TALLY_PRIME', name: 'Tally Prime' },
  { code: 'GST', name: 'GST' },
  { code: 'GSTR_1_3B', name: 'GSTR-1/3B' },
  { code: 'ITC', name: 'ITC' },
  { code: 'TDS', name: 'TDS' },
  { code: 'INCOME_TAX', name: 'Income Tax' },
  { code: 'EXCEL', name: 'Excel' },
  { code: 'MIS', name: 'MIS' },
  { code: 'ERP', name: 'ERP' },
];

const OBJECTIVE_TYPES = ['MCQ', 'MULTI_SELECT', 'TRUE_FALSE', 'NUMERICAL'];

@Injectable()
export class AssessmentsService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(AssessmentCategory.name)
    private readonly categoryModel: Model<AssessmentCategoryDocument>,
    @InjectModel(AssessmentTemplate.name)
    private readonly templateModel: Model<AssessmentTemplateDocument>,
    @InjectModel(AssessmentTemplateVersion.name)
    private readonly versionModel: Model<AssessmentTemplateVersionDocument>,
    @InjectModel(AssessmentAttempt.name)
    private readonly attemptModel: Model<AssessmentAttemptDocument>,
    @InjectModel(ApplicantProfile.name)
    private readonly applicantModel: Model<ApplicantProfileDocument>,
    @InjectQueue(ASSESSMENTS_QUEUE) private readonly assessmentsQueue: Queue,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly skillPassportService: SkillPassportService,
  ) {}

  async seedCategories(): Promise<void> {
    for (const cat of BLUEPRINT_CATEGORIES) {
      await this.categoryModel.updateOne(
        { code: cat.code },
        { $setOnInsert: { code: cat.code, name: cat.name, isActive: true } },
        { upsert: true },
      );
    }
  }

  async listCategories(): Promise<{ data: Record<string, unknown>[] }> {
    const items = await this.categoryModel.find({ isActive: true }).sort({ code: 1 }).exec();
    return { data: items.map((c) => c.toJSON() as Record<string, unknown>) };
  }

  async listTemplates(): Promise<{ data: Record<string, unknown>[] }> {
    const items = await this.templateModel.find({ isActive: true }).sort({ createdAt: -1 }).exec();
    return { data: items.map((t) => t.toJSON() as Record<string, unknown>) };
  }

  async createTemplate(dto: CreateTemplateDto): Promise<Record<string, unknown>> {
    const created = await this.templateModel.create({
      title: dto.title,
      categoryCode: dto.categoryCode,
      description: dto.description ?? null,
      isActive: true,
      latestVersion: 0,
    });
    return created.toJSON() as Record<string, unknown>;
  }

  async createTemplateVersion(
    templateId: string,
    dto: CreateTemplateVersionDto,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(templateId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Template not found' });
    }

    const template = await this.templateModel.findById(templateId).exec();
    if (!template) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Template not found' });
    }

    if (dto.randomCount > dto.questions.length) {
      throw new BadRequestException({
        code: 'INVALID_RANDOM_COUNT',
        message: 'randomCount cannot exceed total questions count',
      });
    }

    const nextVersion = template.latestVersion + 1;
    const versionDoc = await runInTransaction(this.connection, async (session) => {
      const [created] = await this.versionModel.create(
        [
          {
            templateId: template._id,
            version: nextVersion,
            questions: dto.questions,
            durationMinutes: dto.durationMinutes,
            negativeMarking: dto.negativeMarking ?? 0,
            randomCount: dto.randomCount,
            passPercent: dto.passPercent,
            retakePolicy: dto.retakePolicy ?? { maxAttempts: 3, cooldownHours: 24 },
          },
        ],
        { session },
      );

      template.latestVersion = nextVersion;
      await template.save({ session });
      return created;
    });

    return versionDoc.toJSON() as Record<string, unknown>;
  }

  async startAttempt(
    templateId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(templateId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Template not found' });
    }

    const applicant = await this.applicantModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!applicant) {
      throw new NotFoundException({ code: 'APPLICANT_NOT_FOUND', message: 'Applicant not found' });
    }

    const template = await this.templateModel.findById(templateId).exec();
    if (!template || template.latestVersion === 0) {
      throw new NotFoundException({
        code: 'TEMPLATE_UNAVAILABLE',
        message: 'Assessment template has no active version',
      });
    }

    const version = await this.versionModel
      .findOne({ templateId: template._id, version: template.latestVersion })
      .exec();
    if (!version) {
      throw new NotFoundException({ code: 'VERSION_NOT_FOUND', message: 'Version not found' });
    }

    const priorAttempts = await this.attemptModel
      .find({ applicantId: applicant._id, templateId: template._id })
      .sort({ attemptNo: -1 })
      .exec();

    const now = this.clock.now();
    if (priorAttempts.length >= version.retakePolicy.maxAttempts) {
      throw new UnprocessableEntityException({
        code: 'MAX_ATTEMPTS_REACHED',
        message: `Maximum attempts (${version.retakePolicy.maxAttempts}) reached for this assessment.`,
      });
    }

    const lastAttempt = priorAttempts[0];
    if (lastAttempt && version.retakePolicy.cooldownHours > 0) {
      const cooldownEnd = new Date(
        lastAttempt.startedAt.getTime() +
          version.retakePolicy.cooldownHours * 60 * 60 * 1000,
      );
      if (now < cooldownEnd) {
        throw new UnprocessableEntityException({
          code: 'RETAKE_COOLDOWN_ACTIVE',
          message: 'Retake cooldown is still active.',
        });
      }
    }

    const seed = randomInt(1, 2_000_000_000);
    const selectedQuestions = this.selectQuestionsBySeed(
      version.questions,
      version.randomCount,
      seed,
    );
    const maxScore = selectedQuestions.reduce((sum, q) => sum + q.maxMarks, 0);
    const attemptNo = priorAttempts.length + 1;
    const deadlineAt = new Date(now.getTime() + version.durationMinutes * 60_000);

    const attempt = await this.attemptModel.create({
      applicantId: applicant._id,
      templateId: template._id,
      versionId: version._id,
      categoryCode: template.categoryCode,
      attemptNo,
      seed,
      selectedQuestionIds: selectedQuestions.map((q) => q.id),
      startedAt: now,
      deadlineAt,
      status: 'IN_PROGRESS',
      maxScore,
    });

    await this.assessmentsQueue.add(
      'attempt.auto-submit',
      { attemptId: String(attempt._id) },
      {
        jobId: `auto-submit-${String(attempt._id)}`,
        delay: Math.max(0, deadlineAt.getTime() - now.getTime()),
      },
    );

    return this.formatAttemptView(attempt, version, true);
  }

  async getAttempt(
    attemptId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const { attempt, version } = await this.loadAuthorizedAttempt(attemptId, actor);
    const hideAnswerKeys = actor.role === Role.APPLICANT;
    return this.formatAttemptView(attempt, version, hideAnswerKeys);
  }

  async saveAnswer(
    attemptId: string,
    questionId: string,
    dto: SaveAnswerDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const { attempt, version } = await this.loadAuthorizedAttempt(attemptId, actor);

    if (attempt.status !== 'IN_PROGRESS') {
      throw new ConflictException({
        code: 'ATTEMPT_ALREADY_SUBMITTED',
        message: 'Cannot modify answers after submission',
      });
    }

    const now = this.clock.now();
    if (now > attempt.deadlineAt) {
      throw new UnprocessableEntityException({
        code: 'ATTEMPT_DEADLINE_EXCEEDED',
        message: 'Assessment deadline has passed',
      });
    }

    if (!attempt.selectedQuestionIds.includes(questionId)) {
      throw new NotFoundException({
        code: 'QUESTION_NOT_FOUND',
        message: 'Question not part of this attempt',
      });
    }

    const idx = attempt.answers.findIndex((a) => a.questionId === questionId);
    const entry = {
      questionId,
      value: dto.value ?? null,
      fileKey: dto.fileKey ?? null,
      savedAt: now,
    };

    if (idx >= 0) {
      attempt.answers[idx] = entry;
    } else {
      attempt.answers.push(entry);
    }

    await attempt.save();
    return this.formatAttemptView(attempt, version, true);
  }

  async submitAttempt(
    attemptId: string,
    actor?: AuthenticatedUser,
    isAutoSubmit = false,
  ): Promise<Record<string, unknown>> {
    let attempt: AssessmentAttemptDocument | null;
    let version: AssessmentTemplateVersionDocument | null;

    if (actor) {
      const loaded = await this.loadAuthorizedAttempt(attemptId, actor);
      attempt = loaded.attempt;
      version = loaded.version;
    } else {
      attempt = await this.attemptModel.findById(attemptId).exec();
      version = attempt
        ? await this.versionModel.findById(attempt.versionId).exec()
        : null;
    }

    if (!attempt || !version) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Attempt not found' });
    }

    if (attempt.status !== 'IN_PROGRESS') {
      return this.formatAttemptView(attempt, version, actor?.role === Role.APPLICANT);
    }

    const now = this.clock.now();
    if (!isAutoSubmit && now > attempt.deadlineAt) {
      throw new UnprocessableEntityException({
        code: 'ATTEMPT_DEADLINE_EXCEEDED',
        message: 'Assessment deadline has passed',
      });
    }

    const selectedQuestions = version.questions.filter((q) =>
      attempt.selectedQuestionIds.includes(q.id),
    );
    const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a.value]));

    let objectiveScore = 0;
    let hasManualQuestions = false;

    for (const q of selectedQuestions) {
      if (!OBJECTIVE_TYPES.includes(q.type)) {
        hasManualQuestions = true;
        continue;
      }

      const given = answerMap.get(q.id);
      if (given === undefined || given === null || given === '') {
        continue;
      }

      const isCorrect = this.evaluateObjectiveAnswer(q, given);
      if (isCorrect) {
        objectiveScore += q.maxMarks;
      } else if (version.negativeMarking > 0) {
        objectiveScore -= version.negativeMarking;
      }
    }

    objectiveScore = Number(Math.max(0, objectiveScore).toFixed(2));
    attempt.objectiveScore = objectiveScore;
    attempt.submittedAt = now;

    if (!hasManualQuestions) {
      attempt.totalScore = objectiveScore;
      attempt.percentage =
        attempt.maxScore > 0
          ? Number(((attempt.totalScore / attempt.maxScore) * 100).toFixed(2))
          : 0;
      attempt.passed = attempt.percentage >= version.passPercent;
      attempt.status = 'GRADED';
      await attempt.save();

      await this.skillPassportService.recordSkillResult({
        applicantId: String(attempt.applicantId),
        category: attempt.categoryCode,
        score: attempt.totalScore,
        maxScore: attempt.maxScore,
        percentage: attempt.percentage,
        testVersion: version.version,
        attemptNo: attempt.attemptNo,
        verifiedStatus: 'VERIFIED',
      });
    } else {
      attempt.status = isAutoSubmit ? 'AUTO_SUBMITTED' : 'SUBMITTED';
      await attempt.save();
    }

    return this.formatAttemptView(attempt, version, actor?.role === Role.APPLICANT);
  }

  async manualGrade(
    attemptId: string,
    dto: ManualGradeDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(attemptId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Attempt not found' });
    }

    const attempt = await this.attemptModel.findById(attemptId).exec();
    if (!attempt) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Attempt not found' });
    }
    if (attempt.status === 'IN_PROGRESS') {
      throw new ConflictException({
        code: 'ATTEMPT_NOT_SUBMITTED',
        message: 'Cannot grade an attempt that is still in progress',
      });
    }

    const version = await this.versionModel.findById(attempt.versionId).exec();
    if (!version) {
      throw new NotFoundException({ code: 'VERSION_NOT_FOUND', message: 'Version not found' });
    }

    const manualScore = dto.grades.reduce((sum, g) => sum + g.score, 0);
    attempt.manualScore = Number(manualScore.toFixed(2));
    attempt.totalScore = Number((attempt.objectiveScore + attempt.manualScore).toFixed(2));
    attempt.percentage =
      attempt.maxScore > 0
        ? Number(((attempt.totalScore / attempt.maxScore) * 100).toFixed(2))
        : 0;
    attempt.passed = attempt.percentage >= version.passPercent;
    attempt.status = 'GRADED';
    await attempt.save();

    await this.skillPassportService.recordSkillResult({
      applicantId: String(attempt.applicantId),
      category: attempt.categoryCode,
      score: attempt.totalScore,
      maxScore: attempt.maxScore,
      percentage: attempt.percentage,
      testVersion: version.version,
      evaluatorId: actor.userId,
      attemptNo: attempt.attemptNo,
      verifiedStatus: 'VERIFIED',
    });

    return this.formatAttemptView(attempt, version, false);
  }

  async getAttemptForAi(attemptId: string): Promise<{
    attempt: AssessmentAttemptDocument;
    version: AssessmentTemplateVersionDocument;
  }> {
    if (!Types.ObjectId.isValid(attemptId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Attempt not found' });
    }
    const attempt = await this.attemptModel.findById(attemptId).exec();
    const version = attempt
      ? await this.versionModel.findById(attempt.versionId).exec()
      : null;
    if (!attempt || !version) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Attempt not found' });
    }
    return { attempt, version };
  }

  private async loadAuthorizedAttempt(
    attemptId: string,
    actor: AuthenticatedUser,
  ): Promise<{
    attempt: AssessmentAttemptDocument;
    version: AssessmentTemplateVersionDocument;
  }> {
    if (!Types.ObjectId.isValid(attemptId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Attempt not found' });
    }
    const attempt = await this.attemptModel.findById(attemptId).exec();
    if (!attempt) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Attempt not found' });
    }

    if (actor.role === Role.APPLICANT) {
      const applicant = await this.applicantModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      if (!applicant || String(attempt.applicantId) !== String(applicant._id)) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Attempt not found' });
      }
    }

    const version = await this.versionModel.findById(attempt.versionId).exec();
    if (!version) {
      throw new NotFoundException({ code: 'VERSION_NOT_FOUND', message: 'Version not found' });
    }

    return { attempt, version };
  }

  private formatAttemptView(
    attempt: AssessmentAttemptDocument,
    version: AssessmentTemplateVersionDocument,
    stripAnswerKeys: boolean,
  ): Record<string, unknown> {
    const selectedQuestions = version.questions
      .filter((q) => attempt.selectedQuestionIds.includes(q.id))
      .map((q) => {
        if (!stripAnswerKeys) return q;
        return {
          id: q.id,
          type: q.type,
          prompt: q.prompt,
          options: q.options ?? [],
          maxMarks: q.maxMarks,
        };
      });

    return {
      ...(attempt.toJSON() as Record<string, unknown>),
      durationMinutes: version.durationMinutes,
      passPercent: version.passPercent,
      questions: selectedQuestions,
    };
  }

  private evaluateObjectiveAnswer(q: FrozenQuestion, given: unknown): boolean {
    if (q.type === 'MCQ' || q.type === 'TRUE_FALSE') {
      return String(given) === String(q.answerKey);
    }
    if (q.type === 'NUMERICAL') {
      const numGiven = Number(given);
      const numKey = Number(q.answerKey);
      if (!Number.isFinite(numGiven) || !Number.isFinite(numKey)) return false;
      const tolerance = q.tolerance ?? 0;
      return Math.abs(numGiven - numKey) <= tolerance;
    }
    if (q.type === 'MULTI_SELECT' && Array.isArray(q.answerKey) && Array.isArray(given)) {
      const expected = [...q.answerKey].map(String).sort();
      const actual = [...given].map(String).sort();
      return (
        expected.length === actual.length &&
        expected.every((val, idx) => val === actual[idx])
      );
    }
    return false;
  }

  private selectQuestionsBySeed(
    questions: FrozenQuestion[],
    count: number,
    seed: number,
  ): FrozenQuestion[] {
    const copy = [...questions];
    let state = seed;
    for (let i = copy.length - 1; i > 0; i--) {
      state = (state * 1664525 + 1013904223) % 4294967296;
      const j = state % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, count);
  }
}
