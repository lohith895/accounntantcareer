import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Connection, Model, Types } from 'mongoose';
import { randomInt } from 'crypto';
import { ALLOCATION_QUEUE } from '@common/constants/redis';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { assertObjectAccess } from '@common/policies/policy.helper';
import {
  assertValidTransition,
  TransitionMap,
} from '@common/utils/state-machine.helper';
import { runInTransaction } from '@common/utils/transaction.helper';
import {
  buildPaginatedResult,
  PaginatedResult,
  PaginationQuery,
  parsePagination,
} from '@common/utils/pagination.util';
import { AuditService } from '@modules/audit/audit.service';
import { EmployersService } from '@modules/employers/employers.service';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { Vacancy, VacancyDocument, VacancyStatus } from './schemas/vacancy.schema';
import {
  VacancyHistory,
  VacancyHistoryDocument,
} from './schemas/vacancy-history.schema';
import { CreateVacancyDto, UpdateVacancyDto } from './dto/vacancy.dto';

export const VACANCY_TRANSITIONS: TransitionMap<VacancyStatus> = {
  [VacancyStatus.DRAFT]: [VacancyStatus.SUBMITTED, VacancyStatus.CLOSED],
  [VacancyStatus.SUBMITTED]: [
    VacancyStatus.UNDER_REVIEW,
    VacancyStatus.APPROVED,
    VacancyStatus.REJECTED,
    VacancyStatus.CLOSED,
  ],
  [VacancyStatus.UNDER_REVIEW]: [
    VacancyStatus.APPROVED,
    VacancyStatus.REJECTED,
    VacancyStatus.ON_HOLD,
  ],
  [VacancyStatus.APPROVED]: [
    VacancyStatus.PUBLISHED,
    VacancyStatus.ON_HOLD,
    VacancyStatus.REJECTED,
  ],
  [VacancyStatus.PUBLISHED]: [
    VacancyStatus.ASSIGNED,
    VacancyStatus.ON_HOLD,
    VacancyStatus.CLOSED,
    VacancyStatus.EXPIRED,
  ],
  [VacancyStatus.ON_HOLD]: [
    VacancyStatus.UNDER_REVIEW,
    VacancyStatus.PUBLISHED,
    VacancyStatus.CLOSED,
  ],
  [VacancyStatus.ASSIGNED]: [
    VacancyStatus.FILLED,
    VacancyStatus.PUBLISHED,
    VacancyStatus.ON_HOLD,
    VacancyStatus.CLOSED,
  ],
  [VacancyStatus.FILLED]: [],
  [VacancyStatus.CLOSED]: [],
  [VacancyStatus.REJECTED]: [],
  [VacancyStatus.EXPIRED]: [],
};

export interface PublicVacancyFilter extends PaginationQuery {
  category?: string;
  district?: string;
  state?: string;
  minExp?: string;
  maxExp?: string;
  salaryMin?: string;
  software?: string;
  employmentType?: string;
}

@Injectable()
export class VacanciesService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Vacancy.name) private readonly vacancyModel: Model<VacancyDocument>,
    @InjectModel(VacancyHistory.name)
    private readonly historyModel: Model<VacancyHistoryDocument>,
    @InjectQueue(ALLOCATION_QUEUE) private readonly allocationQueue: Queue,
    private readonly employersService: EmployersService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async createDraft(
    dto: CreateVacancyDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const employer = await this.employersService.getByUserId(actor.userId);
    const employerId = String(employer.id);
    const year = new Date().getUTCFullYear();
    const publicRef = `AC-VAC-${year}-${randomInt(1000, 9999)}`;

    const vacancy = await runInTransaction(this.connection, async (session) => {
      const [created] = await this.vacancyModel.create(
        [
          {
            publicRef,
            employerId: new Types.ObjectId(employerId),
            jobTitle: dto.jobTitle,
            category: dto.category,
            state: dto.state,
            district: dto.district,
            cityArea: dto.cityArea,
            vacanciesCount: dto.vacanciesCount ?? 1,
            salaryMinLPA: dto.salaryMinLPA,
            salaryMaxLPA: dto.salaryMaxLPA,
            salaryPeriod: dto.salaryPeriod ?? 'ANNUAL',
            minExperienceYears: dto.minExperienceYears ?? 0,
            maxExperienceYears: dto.maxExperienceYears ?? 10,
            requiredQualification: dto.requiredQualification,
            accountingSkills: dto.accountingSkills,
            softwareRequirements: dto.softwareRequirements,
            rawDescription: dto.rawDescription,
            responsibilities: dto.responsibilities ?? [],
            workingHours: dto.workingHours ?? '9:30 AM - 6:30 PM',
            weeklyHolidays: dto.weeklyHolidays ?? 'Sunday',
            employmentType: dto.employmentType ?? 'FULL_TIME',
            joiningRequirement: dto.joiningRequirement ?? 'IMMEDIATE',
            status: VacancyStatus.DRAFT,
            isAnonymousPublic: true,
          },
        ],
        { session },
      );

      await this.historyModel.create(
        [
          {
            vacancyId: created._id,
            actorId: new Types.ObjectId(actor.userId),
            actorRole: actor.role,
            fromStatus: 'NEW',
            toStatus: VacancyStatus.DRAFT,
            comment: 'Vacancy draft created',
          },
        ],
        { session },
      );

      return created;
    });

    return vacancy.toJSON() as Record<string, unknown>;
  }

  async updateDraft(
    vacancyId: string,
    dto: UpdateVacancyDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const vacancy = await this.findByIdOr404(vacancyId);
    const employer = await this.employersService.getByUserId(actor.userId);
    assertObjectAccess(
      String(vacancy.employerId) === String(employer.id),
      'Vacancy',
    );

    if (vacancy.status !== VacancyStatus.DRAFT) {
      throw new ConflictException({
        code: 'VACANCY_NOT_EDITABLE',
        message: `Vacancy in status ${vacancy.status} cannot be edited; only DRAFT vacancies are editable.`,
      });
    }

    const updates = Object.fromEntries(
      Object.entries(dto).filter(([, val]) => val !== undefined),
    );
    Object.assign(vacancy, updates);
    await vacancy.save();

    return vacancy.toJSON() as Record<string, unknown>;
  }

  async submitByOwner(
    vacancyId: string,
    actor: AuthenticatedUser,
    comment?: string,
    autoPublish = false,
  ): Promise<Record<string, unknown>> {
    const vacancy = await this.findByIdOr404(vacancyId);
    const employer = await this.employersService.getByUserId(actor.userId);
    assertObjectAccess(
      String(vacancy.employerId) === String(employer.id),
      'Vacancy',
    );

    const submitted = await this.transition(
      vacancy,
      VacancyStatus.SUBMITTED,
      actor,
      comment,
    );
    if (!autoPublish) {
      return submitted;
    }

    const stages: VacancyStatus[] = [
      VacancyStatus.UNDER_REVIEW,
      VacancyStatus.APPROVED,
      VacancyStatus.PUBLISHED,
    ];
    let latest = submitted;
    for (const stage of stages) {
      const current = await this.findByIdOr404(vacancyId);
      latest = await this.transition(
        current,
        stage,
        actor,
        comment ?? 'Auto-published by employer',
      );
    }
    return latest;
  }

  async adminTransition(
    vacancyId: string,
    toStatus: VacancyStatus,
    actor: AuthenticatedUser,
    comment?: string,
    ipAddress?: string,
    requestId?: string,
  ): Promise<Record<string, unknown>> {
    const vacancy = await this.findByIdOr404(vacancyId);
    const updated = await this.transition(vacancy, toStatus, actor, comment, {
      audit: true,
      ipAddress,
      requestId,
    });
    if (toStatus === VacancyStatus.APPROVED || toStatus === VacancyStatus.PUBLISHED) {
      const emp = await this.employersService
        .getById(String(vacancy.employerId))
        .catch(() => null);
      if (emp?.userId) {
        await this.notificationsService.notify({
          userId: String(emp.userId),
          title: `Vacancy ${toStatus}`,
          message: `Your vacancy "${vacancy.jobTitle}" is now ${toStatus}.`,
          link: '/employer/dashboard',
          dedupeKey: `vacancy-${toStatus.toLowerCase()}-${String(vacancy._id)}`,
          templateCode: 'VACANCY_APPROVED',
        });
      }
    }
    return updated;
  }

  async getHistory(
    vacancyId: string,
    actor: AuthenticatedUser,
  ): Promise<{ data: Record<string, unknown>[] }> {
    const vacancy = await this.findByIdOr404(vacancyId);

    if (actor.role !== Role.ADMIN) {
      const employer = await this.employersService.getByUserId(actor.userId);
      assertObjectAccess(
        String(vacancy.employerId) === String(employer.id),
        'Vacancy',
      );
    }

    const entries = await this.historyModel
      .find({ vacancyId: vacancy._id })
      .sort({ createdAt: -1 })
      .exec();

    return {
      data: entries.map((e) => e.toJSON() as Record<string, unknown>),
    };
  }

  async listPublic(
    query: PublicVacancyFilter,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, limit, skip, sort, q } = parsePagination(query);
    const filter: Record<string, unknown> = {
      status: {
        $in: [
          VacancyStatus.SUBMITTED,
          VacancyStatus.UNDER_REVIEW,
          VacancyStatus.APPROVED,
          VacancyStatus.PUBLISHED,
          VacancyStatus.ASSIGNED,
        ],
      },
    };

    if (query.category) filter.category = query.category;
    if (query.district) filter.district = query.district;
    if (query.state) filter.state = query.state;
    if (query.employmentType) filter.employmentType = query.employmentType;
    if (query.software) {
      filter.softwareRequirements = { $regex: query.software, $options: 'i' };
    }
    if (query.minExp !== undefined && !Number.isNaN(Number(query.minExp))) {
      filter.maxExperienceYears = { $gte: Number(query.minExp) };
    }
    if (query.maxExp !== undefined && !Number.isNaN(Number(query.maxExp))) {
      filter.minExperienceYears = { $lte: Number(query.maxExp) };
    }
    if (query.salaryMin !== undefined && !Number.isNaN(Number(query.salaryMin))) {
      filter.salaryMaxLPA = { $gte: Number(query.salaryMin) };
    }
    if (q) {
      filter.$or = [
        { jobTitle: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } },
        { district: { $regex: q, $options: 'i' } },
        { accountingSkills: { $regex: q, $options: 'i' } },
        { softwareRequirements: { $regex: q, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.vacancyModel.find(filter).sort(sort).skip(skip).limit(limit).exec(),
      this.vacancyModel.countDocuments(filter).exec(),
    ]);

    const employerIds = Array.from(new Set(items.map((v) => String(v.employerId))));
    const employers = await Promise.all(
      employerIds.map((id) => this.employersService.getById(id)),
    );
    const employerMap = new Map(
      employers
        .filter((e): e is NonNullable<typeof e> => e !== null)
        .map((e) => [
          String(e._id),
          {
            id: String(e._id),
            industry: e.industry,
            businessType: e.businessType,
            state: e.state,
            district: e.district,
            cityArea: e.cityArea,
            isVerified: e.isVerified,
          },
        ]),
    );

    const data = items.map((v) => ({
      ...(v.toJSON() as Record<string, unknown>),
      employer: employerMap.get(String(v.employerId)) ?? null,
    }));

    return buildPaginatedResult(data, total, page, limit);
  }

  async getDetails(
    vacancyId: string,
    actor?: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const vacancy = await this.findByIdOr404(vacancyId);
    const employer = await this.employersService.getById(String(vacancy.employerId));

    const isOwnerEmployer =
      actor?.role === Role.EMPLOYER &&
      actor.associatedId === String(vacancy.employerId);
    const isOwningHr =
      actor?.role === Role.HR_RECRUITER &&
      Boolean(vacancy.assignedHrId) &&
      actor.associatedId === String(vacancy.assignedHrId);
    const isAdmin = actor?.role === Role.ADMIN;
    const canSeeContacts = Boolean(isOwnerEmployer || isOwningHr || isAdmin);

    const isPubliclyVisible =
      vacancy.status === VacancyStatus.SUBMITTED ||
      vacancy.status === VacancyStatus.UNDER_REVIEW ||
      vacancy.status === VacancyStatus.APPROVED ||
      vacancy.status === VacancyStatus.PUBLISHED ||
      vacancy.status === VacancyStatus.ASSIGNED;
    if (!isPubliclyVisible && !canSeeContacts) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Vacancy not found',
      });
    }

    const employerSummary = employer
      ? {
          id: String(employer._id),
          organizationName: canSeeContacts
            ? employer.organizationName
            : employer.tradeName || 'Confidential Organization',
          tradeName: employer.tradeName || 'Confidential',
          industry: employer.industry,
          businessType: employer.businessType,
          state: employer.state,
          district: employer.district,
          cityArea: employer.cityArea,
          isVerified: employer.isVerified,
        }
      : null;

    const employerContacts = canSeeContacts
      ? await this.employersService.getContactByEmployerId(
          String(vacancy.employerId),
          employer,
        )
      : undefined;

    return {
      ...(vacancy.toJSON() as Record<string, unknown>),
      employer: employerSummary,
      ...(employerContacts ? { employerContacts } : {}),
      isConfidentialShieldActive: !canSeeContacts,
    };
  }

  async listForEmployer(
    actor: AuthenticatedUser,
    query: PaginationQuery,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    const employer = await this.employersService.getByUserId(actor.userId);
    const { page, limit, skip, sort } = parsePagination(query);
    const filter = { employerId: new Types.ObjectId(String(employer.id)) };

    const [items, total] = await Promise.all([
      this.vacancyModel.find(filter).sort(sort).skip(skip).limit(limit).exec(),
      this.vacancyModel.countDocuments(filter).exec(),
    ]);

    return buildPaginatedResult(
      items.map((v) => v.toJSON() as Record<string, unknown>),
      total,
      page,
      limit,
    );
  }

  private async transition(
    vacancy: VacancyDocument,
    toStatus: VacancyStatus,
    actor: AuthenticatedUser,
    comment?: string,
    options?: { audit?: boolean; ipAddress?: string; requestId?: string },
  ): Promise<Record<string, unknown>> {
    const fromStatus = vacancy.status;
    assertValidTransition(VACANCY_TRANSITIONS, fromStatus, toStatus);

    await runInTransaction(this.connection, async (session) => {
      vacancy.status = toStatus;
      if (toStatus === VacancyStatus.PUBLISHED && !vacancy.publishedAt) {
        vacancy.publishedAt = new Date();
      }
      await vacancy.save({ session });

      await this.historyModel.create(
        [
          {
            vacancyId: vacancy._id,
            actorId: new Types.ObjectId(actor.userId),
            actorRole: actor.role,
            fromStatus,
            toStatus,
            comment: comment ?? null,
          },
        ],
        { session },
      );

      if (options?.audit) {
        await this.auditService.log(
          {
            userId: actor.userId,
            role: actor.role,
            action: `VACANCY_${toStatus}`,
            entityType: 'VACANCY',
            entityId: String(vacancy._id),
            ipAddress: options.ipAddress,
            requestId: options.requestId,
            oldValue: { status: fromStatus },
            newValue: { status: toStatus, comment: comment ?? null },
          },
          session,
        );
      }
    });

    if (toStatus === VacancyStatus.PUBLISHED) {
      const vid = String(vacancy._id);
      await this.allocationQueue.add(
        'vacancy.broadcast',
        { vacancyId: vid },
        { jobId: `broadcast-${vid}` },
      );
      await this.allocationQueue.add(
        'vacancy.unclaimed-check',
        { vacancyId: vid },
        { jobId: `unclaimed-check-${vid}`, delay: 48 * 60 * 60 * 1000 },
      );
    }

    return vacancy.toJSON() as Record<string, unknown>;
  }

  async setEnhancedAiDescription(
    vacancyId: string,
    enhancedAiDescription: string,
  ): Promise<void> {
    await this.vacancyModel
      .updateOne(
        { _id: new Types.ObjectId(vacancyId) },
        { $set: { enhancedAiDescription } },
      )
      .exec();
  }

  private async findByIdOr404(vacancyId: string): Promise<VacancyDocument> {
    if (!Types.ObjectId.isValid(vacancyId)) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Vacancy not found',
      });
    }
    const vacancy = await this.vacancyModel.findById(vacancyId).exec();
    if (!vacancy) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Vacancy not found',
      });
    }
    return vacancy;
  }
}
