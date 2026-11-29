import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { randomInt } from 'crypto';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { runInTransaction } from '@common/utils/transaction.helper';
import {
  buildPaginatedResult,
  PaginatedResult,
  PaginationQuery,
  parsePagination,
} from '@common/utils/pagination.util';
import { AllocationService } from '@modules/allocation/allocation.service';
import { ProgressEventType } from '@modules/allocation/dto/allocation.dto';
import {
  VacancyAssignment,
  VacancyAssignmentDocument,
} from '@modules/allocation/schemas/vacancy-assignment.schema';
import {
  ApplicantEntitlement,
  ApplicantEntitlementDocument,
} from '@modules/payments/schemas/applicant-entitlement.schema';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';
import { Employer, EmployerDocument } from '@modules/users/schemas/employer.schema';
import { HrProfile, HrProfileDocument } from '@modules/users/schemas/hr-profile.schema';
import {
  Vacancy,
  VacancyDocument,
  VacancyStatus,
} from '@modules/vacancies/schemas/vacancy.schema';
import {
  Application,
  ApplicationDocument,
  ApplicationStatus,
} from './schemas/application.schema';
import {
  ApplicationStatusHistory,
  ApplicationStatusHistoryDocument,
} from './schemas/application-status-history.schema';
import {
  CreateApplicationDto,
  EmployerFeedbackDto,
  ScreeningDto,
  TransitionApplicationDto,
} from './dto/application.dto';

interface TransitionRule {
  to: ApplicationStatus;
  roles: Role[];
}

const APPLICATION_TRANSITIONS: Record<ApplicationStatus, TransitionRule[]> = {
  [ApplicationStatus.APPLIED]: [
    { to: ApplicationStatus.UNDER_REVIEW, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.HR_SCREENING, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.NOT_SELECTED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.WITHDRAWN, roles: [Role.APPLICANT] },
  ],
  [ApplicationStatus.UNDER_REVIEW]: [
    { to: ApplicationStatus.HR_SCREENING, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.ASSESSMENT_PENDING, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.INTERVIEW_SCHEDULED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.NOT_SELECTED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.WITHDRAWN, roles: [Role.APPLICANT] },
  ],
  [ApplicationStatus.HR_SCREENING]: [
    { to: ApplicationStatus.ASSESSMENT_PENDING, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.INTERVIEW_SCHEDULED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.INTERVIEW_COMPLETED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.NOT_SELECTED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.WITHDRAWN, roles: [Role.APPLICANT] },
  ],
  [ApplicationStatus.ASSESSMENT_PENDING]: [
    { to: ApplicationStatus.HR_SCREENING, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.INTERVIEW_SCHEDULED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.NOT_SELECTED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.WITHDRAWN, roles: [Role.APPLICANT] },
  ],
  [ApplicationStatus.INTERVIEW_SCHEDULED]: [
    { to: ApplicationStatus.INTERVIEW_COMPLETED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.NOT_SELECTED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.WITHDRAWN, roles: [Role.APPLICANT] },
  ],
  [ApplicationStatus.INTERVIEW_COMPLETED]: [
    { to: ApplicationStatus.EMPLOYER_SHORTLISTED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.FINAL_INTERVIEW, roles: [Role.EMPLOYER, Role.ADMIN] },
    { to: ApplicationStatus.NOT_SELECTED, roles: [Role.HR_RECRUITER, Role.ADMIN] },
    { to: ApplicationStatus.WITHDRAWN, roles: [Role.APPLICANT] },
  ],
  [ApplicationStatus.EMPLOYER_SHORTLISTED]: [
    { to: ApplicationStatus.FINAL_INTERVIEW, roles: [Role.EMPLOYER, Role.ADMIN] },
    { to: ApplicationStatus.SELECTED, roles: [Role.EMPLOYER, Role.ADMIN] },
    { to: ApplicationStatus.NOT_SELECTED, roles: [Role.EMPLOYER, Role.ADMIN] },
    { to: ApplicationStatus.WITHDRAWN, roles: [Role.APPLICANT] },
  ],
  [ApplicationStatus.FINAL_INTERVIEW]: [
    { to: ApplicationStatus.SELECTED, roles: [Role.EMPLOYER, Role.ADMIN] },
    { to: ApplicationStatus.NOT_SELECTED, roles: [Role.EMPLOYER, Role.ADMIN] },
    { to: ApplicationStatus.WITHDRAWN, roles: [Role.APPLICANT] },
  ],
  [ApplicationStatus.SELECTED]: [
    { to: ApplicationStatus.OFFER_RELEASED, roles: [Role.EMPLOYER, Role.ADMIN] },
    { to: ApplicationStatus.NOT_SELECTED, roles: [Role.EMPLOYER, Role.ADMIN] },
    { to: ApplicationStatus.WITHDRAWN, roles: [Role.APPLICANT] },
  ],
  [ApplicationStatus.OFFER_RELEASED]: [
    { to: ApplicationStatus.JOINED, roles: [Role.APPLICANT, Role.EMPLOYER, Role.ADMIN] },
    { to: ApplicationStatus.NOT_SELECTED, roles: [Role.APPLICANT, Role.EMPLOYER, Role.ADMIN] },
    { to: ApplicationStatus.WITHDRAWN, roles: [Role.APPLICANT] },
  ],
  [ApplicationStatus.JOINED]: [],
  [ApplicationStatus.NOT_SELECTED]: [],
  [ApplicationStatus.WITHDRAWN]: [],
};

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Application.name)
    private readonly appModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationStatusHistory.name)
    private readonly historyModel: Model<ApplicationStatusHistoryDocument>,
    @InjectModel(Vacancy.name) private readonly vacancyModel: Model<VacancyDocument>,
    @InjectModel(ApplicantProfile.name)
    private readonly applicantModel: Model<ApplicantProfileDocument>,
    @InjectModel(ApplicantEntitlement.name)
    private readonly entitlementModel: Model<ApplicantEntitlementDocument>,
    @InjectModel(Employer.name) private readonly employerModel: Model<EmployerDocument>,
    @InjectModel(HrProfile.name) private readonly hrModel: Model<HrProfileDocument>,
    @InjectModel(VacancyAssignment.name)
    private readonly assignmentModel: Model<VacancyAssignmentDocument>,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly allocationService: AllocationService,
  ) {}

  async apply(
    dto: CreateApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const applicant = await this.applicantModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!applicant) {
      throw new NotFoundException({
        code: 'APPLICANT_NOT_FOUND',
        message: 'Applicant profile not found',
      });
    }

    const openStatuses: VacancyStatus[] = [
      VacancyStatus.SUBMITTED,
      VacancyStatus.UNDER_REVIEW,
      VacancyStatus.APPROVED,
      VacancyStatus.PUBLISHED,
      VacancyStatus.ASSIGNED,
    ];
    const vacancy = await this.vacancyModel.findById(dto.vacancyId).exec();
    if (!vacancy || !openStatuses.includes(vacancy.status)) {
      throw new NotFoundException({
        code: 'VACANCY_UNAVAILABLE',
        message: 'Vacancy is not open for applications',
      });
    }

    const now = this.clock.now();
    const activeEntitlement = await this.entitlementModel
      .findOne({
        applicantId: applicant._id,
        status: 'ACTIVE',
        validUntil: { $gt: now },
      })
      .exec();

    if (!activeEntitlement && !applicant.isEntitled) {
      throw new HttpException(
        {
          code: 'ENTITLEMENT_REQUIRED',
          message:
            'A one-time ₹299 platform entitlement is required before applying.',
          details: { feeAmountInr: 299 },
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const year = now.getUTCFullYear();
    const applicationNumber = `APP-${year}-${randomInt(10000, 99999)}`;

    try {
      const created = await runInTransaction(this.connection, async (session) => {
        const [app] = await this.appModel.create(
          [
            {
              applicationNumber,
              vacancyId: vacancy._id,
              applicantId: applicant._id,
              isActive: true,
              currentStatus: ApplicationStatus.APPLIED,
              appliedAt: now,
            },
          ],
          { session },
        );

        await this.historyModel.create(
          [
            {
              applicationId: app._id,
              from: 'NEW',
              to: ApplicationStatus.APPLIED,
              actorId: new Types.ObjectId(actor.userId),
              role: actor.role,
              comment: 'Candidate applied via platform',
              at: now,
            },
          ],
          { session },
        );

        return app;
      });

      return {
        success: true,
        message: 'Application submitted successfully!',
        application: created.toJSON(),
      };
    } catch (err: unknown) {
      if (this.isMongoDuplicate(err)) {
        throw new ConflictException({
          code: 'DUPLICATE_APPLICATION',
          message: 'You have already applied for this vacancy.',
        });
      }
      throw err;
    }
  }

  async transition(
    applicationId: string,
    dto: TransitionApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (
      dto.to === ApplicationStatus.OFFER_RELEASED ||
      dto.to === ApplicationStatus.JOINED
    ) {
      throw new UnprocessableEntityException({
        code: 'PLACEMENT_MODULE_ONLY',
        message: `${dto.to} can only be set by the Phase 6 placement module.`,
      });
    }

    const app = await this.findVisibleOr404(applicationId, actor);
    const from = app.currentStatus;
    const rules = APPLICATION_TRANSITIONS[from] ?? [];
    const matchingRule = rules.find((r) => r.to === dto.to);

    if (!matchingRule) {
      throw new ConflictException({
        code: 'INVALID_STATUS_TRANSITION',
        message: `Cannot transition application from ${from} to ${dto.to}`,
      });
    }

    if (!matchingRule.roles.includes(actor.role)) {
      throw new ForbiddenException({
        code: 'FORBIDDEN_TRANSITION_ROLE',
        message: `Role ${actor.role} cannot transition application from ${from} to ${dto.to}`,
      });
    }

    const now = this.clock.now();
    await runInTransaction(this.connection, async (session) => {
      app.currentStatus = dto.to;
      if (
        dto.to === ApplicationStatus.WITHDRAWN ||
        dto.to === ApplicationStatus.NOT_SELECTED
      ) {
        app.isActive = false;
      }
      await app.save({ session });

      await this.historyModel.create(
        [
          {
            applicationId: app._id,
            from,
            to: dto.to,
            actorId: new Types.ObjectId(actor.userId),
            role: actor.role,
            comment: dto.comment ?? null,
            at: now,
          },
        ],
        { session },
      );
    });

    return { success: true, application: app.toJSON() };
  }

  async withdraw(
    applicationId: string,
    actor: AuthenticatedUser,
    comment?: string,
  ): Promise<Record<string, unknown>> {
    return this.transition(
      applicationId,
      { to: ApplicationStatus.WITHDRAWN, comment: comment ?? 'Withdrawn by applicant' },
      actor,
    );
  }

  async recordScreening(
    applicationId: string,
    dto: ScreeningDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const app = await this.findVisibleOr404(applicationId, actor);
    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Application not found' });
    }

    const now = this.clock.now();
    app.screening = {
      outcome: dto.outcome,
      notes: dto.notes,
      skillsVerified: dto.skillsVerified,
      screenedByHrId: hr._id,
      screenedAt: now,
    };
    await app.save();

    const progressNote = `Candidate ${app.applicationNumber} screened (${dto.outcome}): ${dto.notes}`;
    await this.allocationService.logProgress(String(app.vacancyId), actor, {
      type: ProgressEventType.CANDIDATE_SCREENED,
      note: progressNote.length >= 20 ? progressNote : `${progressNote} - verified.`,
    });

    return { success: true, application: app.toJSON() };
  }

  async shareWithEmployer(
    applicationId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const app = await this.findVisibleOr404(applicationId, actor);
    if (!app.sharedWithEmployerAt) {
      app.sharedWithEmployerAt = this.clock.now();
      await app.save();
    }
    return { success: true, application: app.toJSON() };
  }

  async recordEmployerFeedback(
    applicationId: string,
    dto: EmployerFeedbackDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const app = await this.findVisibleOr404(applicationId, actor);
    const now = this.clock.now();

    app.employerFeedback.push({
      rating: dto.rating,
      comment: dto.comment,
      actorId: new Types.ObjectId(actor.userId),
      createdAt: now,
    });
    await app.save();

    // Log EMPLOYER_FEEDBACK_RECORDED on the live assignment if one exists
    const liveAssignment = await this.assignmentModel
      .findOne({ vacancyId: app.vacancyId, isLive: true })
      .exec();
    if (liveAssignment) {
      const hr = await this.hrModel.findById(liveAssignment.hrId).exec();
      if (hr) {
        await this.allocationService.logProgress(
          String(app.vacancyId),
          {
            userId: String(hr.userId),
            email: hr.email,
            role: Role.HR_RECRUITER,
            fullName: hr.fullName,
            associatedId: String(hr._id),
            permissions: [],
          },
          {
            type: ProgressEventType.EMPLOYER_FEEDBACK_RECORDED,
            note: `Employer feedback (${dto.rating}/5) for ${app.applicationNumber}: ${dto.comment}`,
          },
        );
      }
    }

    return { success: true, application: app.toJSON() };
  }

  async listScoped(
    actor: AuthenticatedUser,
    query: PaginationQuery & { vacancyId?: string },
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, limit, skip, sort } = parsePagination(query);
    const filter = await this.buildScopeFilter(actor, query.vacancyId);

    const [items, total] = await Promise.all([
      this.appModel.find(filter).sort(sort).skip(skip).limit(limit).exec(),
      this.appModel.countDocuments(filter).exec(),
    ]);

    const enriched = await this.enrichApplications(items);
    return buildPaginatedResult(enriched, total, page, limit);
  }

  async getByIdScoped(
    applicationId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const app = await this.findVisibleOr404(applicationId, actor);
    const [enriched] = await this.enrichApplications([app]);
    return enriched;
  }

  async getHistoryScoped(
    applicationId: string,
    actor: AuthenticatedUser,
  ): Promise<{ data: Record<string, unknown>[] }> {
    const app = await this.findVisibleOr404(applicationId, actor);
    const history = await this.historyModel
      .find({ applicationId: app._id })
      .sort({ at: -1 })
      .exec();
    return {
      data: history.map((h) => h.toJSON() as Record<string, unknown>),
    };
  }

  private async buildScopeFilter(
    actor: AuthenticatedUser,
    vacancyId?: string,
  ): Promise<Record<string, unknown>> {
    const filter: Record<string, unknown> = {};
    if (vacancyId && Types.ObjectId.isValid(vacancyId)) {
      filter.vacancyId = new Types.ObjectId(vacancyId);
    }

    if (actor.role === Role.APPLICANT) {
      const applicant = await this.applicantModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      if (!applicant) return { _id: { $in: [] } };
      filter.applicantId = applicant._id;
    } else if (actor.role === Role.HR_RECRUITER) {
      const hr = await this.hrModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      if (!hr) return { _id: { $in: [] } };
      const liveAssignments = await this.assignmentModel
        .find({ hrId: hr._id, isLive: true })
        .exec();
      const ownedVacancyIds = liveAssignments.map((a) => a.vacancyId);
      if (filter.vacancyId) {
        const requested = String(filter.vacancyId);
        if (!ownedVacancyIds.some((id) => String(id) === requested)) {
          return { _id: { $in: [] } };
        }
      } else {
        filter.vacancyId = { $in: ownedVacancyIds };
      }
    } else if (actor.role === Role.EMPLOYER) {
      const employer = await this.employerModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      if (!employer) return { _id: { $in: [] } };
      const employerVacancies = await this.vacancyModel
        .find({ employerId: employer._id })
        .select('_id')
        .exec();
      const employerVacancyIds = employerVacancies.map((v) => v._id);
      filter.sharedWithEmployerAt = { $ne: null };
      if (filter.vacancyId) {
        const requested = String(filter.vacancyId);
        if (!employerVacancyIds.some((id) => String(id) === requested)) {
          return { _id: { $in: [] } };
        }
      } else {
        filter.vacancyId = { $in: employerVacancyIds };
      }
    }

    return filter;
  }

  private async findVisibleOr404(
    applicationId: string,
    actor: AuthenticatedUser,
  ): Promise<ApplicationDocument> {
    if (!Types.ObjectId.isValid(applicationId)) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Application not found',
      });
    }

    const app = await this.appModel.findById(applicationId).exec();
    if (!app) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Application not found',
      });
    }

    if (actor.role === Role.ADMIN) return app;

    if (actor.role === Role.APPLICANT) {
      const applicant = await this.applicantModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      if (!applicant || String(app.applicantId) !== String(applicant._id)) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Application not found',
        });
      }
      return app;
    }

    if (actor.role === Role.HR_RECRUITER) {
      const hr = await this.hrModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      const liveAssignment = hr
        ? await this.assignmentModel
            .findOne({ vacancyId: app.vacancyId, hrId: hr._id, isLive: true })
            .exec()
        : null;
      if (!liveAssignment) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Application not found',
        });
      }
      return app;
    }

    if (actor.role === Role.EMPLOYER) {
      const employer = await this.employerModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      const vacancy = await this.vacancyModel.findById(app.vacancyId).exec();
      if (
        !employer ||
        !vacancy ||
        String(vacancy.employerId) !== String(employer._id) ||
        !app.sharedWithEmployerAt
      ) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Application not found',
        });
      }
      return app;
    }

    throw new NotFoundException({
      code: 'NOT_FOUND',
      message: 'Application not found',
    });
  }

  private async enrichApplications(
    items: ApplicationDocument[],
  ): Promise<Record<string, unknown>[]> {
    if (items.length === 0) return [];

    const vacancyIds = Array.from(new Set(items.map((a) => String(a.vacancyId))));
    const applicantIds = Array.from(
      new Set(items.map((a) => String(a.applicantId))),
    );

    const [vacancies, applicants] = await Promise.all([
      this.vacancyModel.find({ _id: { $in: vacancyIds } }).exec(),
      this.applicantModel.find({ _id: { $in: applicantIds } }).exec(),
    ]);

    const vacMap = new Map(vacancies.map((v) => [String(v._id), v.toJSON()]));
    const appMap = new Map(
      applicants.map((a) => [
        String(a._id),
        {
          id: String(a._id),
          fullName: a.fullName,
          mobileNumber: a.mobileNumber,
          email: a.email,
          highestQualification: a.highestQualification,
          totalExperienceYears: a.totalExperienceYears,
          tallyPrimeLevel: a.tallyPrimeLevel,
          gstKnowledgeLevel: a.gstKnowledgeLevel,
          tdsKnowledgeLevel: a.tdsKnowledgeLevel,
          excelLevel: a.excelLevel,
        },
      ]),
    );

    return items.map((item) => ({
      ...(item.toJSON() as Record<string, unknown>),
      vacancy: vacMap.get(String(item.vacancyId)) ?? null,
      applicant: appMap.get(String(item.applicantId)) ?? null,
    }));
  }

  private isMongoDuplicate(err: unknown): boolean {
    return (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: number }).code === 11000
    );
  }
}
