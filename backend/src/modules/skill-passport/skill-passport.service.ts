import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { SettingsService } from '@modules/settings/settings.service';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';
import {
  Application,
  ApplicationDocument,
} from '@modules/applications/schemas/application.schema';
import { Vacancy, VacancyDocument } from '@modules/vacancies/schemas/vacancy.schema';
import { Employer, EmployerDocument } from '@modules/users/schemas/employer.schema';
import {
  CandidateSkillRecord,
  CandidateSkillRecordDocument,
} from './schemas/candidate-skill-record.schema';

export interface RecordSkillInput {
  applicantId: string;
  category: string;
  score: number;
  maxScore: number;
  percentage: number;
  testVersion: number;
  evaluatorId?: string | null;
  aiReportId?: string | null;
  attemptNo: number;
  verifiedStatus?: 'VERIFIED' | 'PENDING';
}

@Injectable()
export class SkillPassportService {
  constructor(
    @InjectModel(CandidateSkillRecord.name)
    private readonly recordModel: Model<CandidateSkillRecordDocument>,
    @InjectModel(ApplicantProfile.name)
    private readonly applicantModel: Model<ApplicantProfileDocument>,
    @InjectModel(Application.name)
    private readonly appModel: Model<ApplicationDocument>,
    @InjectModel(Vacancy.name)
    private readonly vacancyModel: Model<VacancyDocument>,
    @InjectModel(Employer.name)
    private readonly employerModel: Model<EmployerDocument>,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly settingsService: SettingsService,
  ) {}

  async recordSkillResult(
    input: RecordSkillInput,
  ): Promise<CandidateSkillRecordDocument> {
    return this.recordModel.create({
      applicantId: new Types.ObjectId(input.applicantId),
      category: input.category,
      score: input.score,
      maxScore: input.maxScore,
      percentage: input.percentage,
      testVersion: input.testVersion,
      evaluatorId: input.evaluatorId ? new Types.ObjectId(input.evaluatorId) : null,
      aiReportId: input.aiReportId ? new Types.ObjectId(input.aiReportId) : null,
      attemptNo: input.attemptNo,
      verifiedStatus: input.verifiedStatus ?? 'VERIFIED',
      assessedAt: this.clock.now(),
    });
  }

  async getMyPassport(actor: AuthenticatedUser): Promise<{
    records: Record<string, unknown>[];
    reuseWindowMonths: number;
  }> {
    const applicant = await this.applicantModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!applicant) {
      throw new NotFoundException({
        code: 'APPLICANT_NOT_FOUND',
        message: 'Applicant profile not found',
      });
    }

    const [records, reuseWindowMonths] = await Promise.all([
      this.recordModel
        .find({ applicantId: applicant._id })
        .sort({ assessedAt: -1 })
        .exec(),
      this.settingsService.getNumber('SKILL_REUSE_MONTHS', 6),
    ]);

    return {
      records: records.map((r) => r.toJSON() as Record<string, unknown>),
      reuseWindowMonths,
    };
  }

  async getApplicantPassport(
    applicantId: string,
    actor: AuthenticatedUser,
  ): Promise<{ records: Record<string, unknown>[]; reuseWindowMonths: number }> {
    if (!Types.ObjectId.isValid(applicantId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Skill passport not found' });
    }

    if (actor.role === Role.EMPLOYER) {
      const employer = await this.employerModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      const vacancies = employer
        ? await this.vacancyModel
            .find({ employerId: employer._id })
            .select('_id')
            .exec()
        : [];
      const sharedApp = await this.appModel
        .findOne({
          applicantId: new Types.ObjectId(applicantId),
          vacancyId: { $in: vacancies.map((v) => v._id) },
          sharedWithEmployerAt: { $ne: null },
        })
        .exec();

      if (!sharedApp) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Skill passport not found',
        });
      }
    }

    const [records, reuseWindowMonths] = await Promise.all([
      this.recordModel
        .find({ applicantId: new Types.ObjectId(applicantId) })
        .sort({ assessedAt: -1 })
        .exec(),
      this.settingsService.getNumber('SKILL_REUSE_MONTHS', 6),
    ]);

    return {
      records: records.map((r) => r.toJSON() as Record<string, unknown>),
      reuseWindowMonths,
    };
  }

  async hasReusableSkillRecord(
    applicantId: string,
    category: string,
  ): Promise<boolean> {
    const reuseMonths = await this.settingsService.getNumber(
      'SKILL_REUSE_MONTHS',
      6,
    );
    const cutoff = this.clock.now();
    cutoff.setUTCMonth(cutoff.getUTCMonth() - reuseMonths);

    const existing = await this.recordModel
      .findOne({
        applicantId: new Types.ObjectId(applicantId),
        category,
        verifiedStatus: 'VERIFIED',
        assessedAt: { $gte: cutoff },
      })
      .exec();

    return Boolean(existing);
  }
}
