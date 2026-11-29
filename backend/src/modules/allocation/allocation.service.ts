import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Connection, Model, Types } from 'mongoose';
import { ALLOCATION_QUEUE } from '@common/constants/redis';
import { AuthenticatedUser } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { runInTransaction } from '@common/utils/transaction.helper';
import { AuditService } from '@modules/audit/audit.service';
import { CalendarService } from '@modules/calendar/calendar.service';
import { EmployersService } from '@modules/employers/employers.service';
import { SettingsService } from '@modules/settings/settings.service';
import { HrProfile, HrProfileDocument } from '@modules/users/schemas/hr-profile.schema';
import { User, UserDocument } from '@modules/users/schemas/user.schema';
import {
  Vacancy,
  VacancyDocument,
  VacancyStatus,
} from '@modules/vacancies/schemas/vacancy.schema';
import {
  VacancyAssignment,
  VacancyAssignmentDocument,
} from './schemas/vacancy-assignment.schema';
import {
  VacancyAllocationEvent,
  VacancyAllocationEventDocument,
} from './schemas/vacancy-allocation-event.schema';
import {
  AllocationOffer,
  AllocationOfferDocument,
} from './schemas/allocation-offer.schema';
import {
  LogProgressDto,
  ProgressEventType,
  ReassignVacancyDto,
} from './dto/allocation.dto';

const SELF_LOGGED_CONTACT_EVENTS: readonly ProgressEventType[] = [
  ProgressEventType.EMPLOYER_CONTACTED,
  ProgressEventType.REQUIREMENTS_CONFIRMED,
  ProgressEventType.CANDIDATE_CONTACTED,
  ProgressEventType.EMPLOYER_FEEDBACK_RECORDED,
];

export interface EligibilityCheckResult {
  eligible: boolean;
  reason?: string;
}

@Injectable()
export class AllocationService {
  private readonly logger = new Logger(AllocationService.name);

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Vacancy.name) private readonly vacancyModel: Model<VacancyDocument>,
    @InjectModel(HrProfile.name) private readonly hrModel: Model<HrProfileDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(VacancyAssignment.name)
    private readonly assignmentModel: Model<VacancyAssignmentDocument>,
    @InjectModel(VacancyAllocationEvent.name)
    private readonly eventModel: Model<VacancyAllocationEventDocument>,
    @InjectModel(AllocationOffer.name)
    private readonly offerModel: Model<AllocationOfferDocument>,
    @InjectQueue(ALLOCATION_QUEUE) private readonly allocationQueue: Queue,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly settingsService: SettingsService,
    private readonly calendarService: CalendarService,
    private readonly employersService: EmployersService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Single reusable eligibility check used across self-claim, offers, broadcast & fair queue.
   */
  isHrEligibleForVacancy(
    hr: HrProfileDocument,
    userStatus: string,
    vacancy: VacancyDocument,
    options: {
      enforceCooldown: boolean;
      maxActive: number;
      cooldownHours: number;
      now: Date;
    },
  ): EligibilityCheckResult {
    if (userStatus !== 'ACTIVE') {
      return { eligible: false, reason: 'USER_NOT_ACTIVE' };
    }
    if (!hr.isAvailableNow) {
      return { eligible: false, reason: 'HR_UNAVAILABLE' };
    }
    if (hr.activeVacanciesCount >= options.maxActive) {
      return { eligible: false, reason: 'HR_MAX_ACTIVE_REACHED' };
    }
    if (
      hr.barredVacancyIds.some((id) => String(id) === String(vacancy._id)) ||
      hr.barredEmployerIds.some((id) => String(id) === String(vacancy.employerId))
    ) {
      return { eligible: false, reason: 'HR_BARRED_FROM_VACANCY' };
    }
    if (options.enforceCooldown) {
      const lastClaim = hr.lastSelfClaimAt ?? hr.lastVacancyAcceptedAt;
      if (lastClaim) {
        const cutoff = new Date(
          options.now.getTime() - options.cooldownHours * 60 * 60 * 1000,
        );
        if (lastClaim > cutoff) {
          return { eligible: false, reason: 'HR_COOLDOWN_ACTIVE' };
        }
      }
    }
    return { eligible: true };
  }

  async acceptVacancy(
    vacancyId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(vacancyId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vacancy not found' });
    }

    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({
        code: 'HR_NOT_FOUND',
        message: 'HR Recruiter profile not found',
      });
    }

    const vacancy = await this.vacancyModel.findById(vacancyId).exec();
    if (!vacancy) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vacancy not found' });
    }

    const [maxActive, cooldownHours] = await Promise.all([
      this.settingsService.getNumber('HR_MAX_ACTIVE_VACANCIES', 5),
      this.settingsService.getNumber('HR_ROLLING_COOLDOWN_HOURS', 24),
    ]);

    const now = this.clock.now();
    const cooldownCutoff = new Date(now.getTime() - cooldownHours * 60 * 60 * 1000);
    const epoch = new Date(0);

    const assignment = await runInTransaction(this.connection, async (session) => {
      // a) Atomic HR capacity + 24h rolling cooldown guard & increment
      const updatedHr = await this.hrModel
        .findOneAndUpdate(
          {
            _id: hr._id,
            isAvailableNow: true,
            barredVacancyIds: { $ne: vacancy._id },
            barredEmployerIds: { $ne: vacancy.employerId },
            $expr: {
              $and: [
                { $lt: ['$activeVacanciesCount', maxActive] },
                {
                  $lt: [
                    { $ifNull: ['$lastSelfClaimAt', epoch] },
                    cooldownCutoff,
                  ],
                },
              ],
            },
          },
          [
            {
              $set: {
                lastSelfClaimAt: now,
                lastVacancyAcceptedAt: now,
                activeVacanciesCount: { $add: ['$activeVacanciesCount', 1] },
              },
            },
          ],
          { new: true, session },
        )
        .exec();

      if (!updatedHr) {
        throw new UnprocessableEntityException({
          code: 'HR_LIMIT_REACHED',
          message:
            'You have reached the active vacancy limit or 24-hour rolling cooldown.',
        });
      }

      // b) Atomic Vacancy claim (open status -> ASSIGNED)
      const claimedVacancy = await this.vacancyModel
        .findOneAndUpdate(
          {
            _id: vacancy._id,
            status: {
              $in: [
                VacancyStatus.PUBLISHED,
                VacancyStatus.SUBMITTED,
                VacancyStatus.UNDER_REVIEW,
                VacancyStatus.APPROVED,
              ],
            },
          },
          {
            $set: {
              status: VacancyStatus.ASSIGNED,
              assignedHrId: hr._id,
              publishedAt: vacancy.publishedAt ?? now,
            },
          },
          { new: true, session },
        )
        .exec();

      if (!claimedVacancy) {
        throw new ConflictException({
          code: 'VACANCY_ALREADY_CLAIMED',
          message: 'This vacancy has already been claimed.',
        });
      }

      // c) Insert live provisional assignment (protected by unique partial index)
      const [createdAssignment] = await this.assignmentModel.create(
        [
          {
            vacancyId: vacancy._id,
            hrId: hr._id,
            source: 'SELF_CLAIM',
            state: 'PROVISIONAL',
            isLive: true,
            claimedAt: now,
            lastProgressAt: now,
          },
        ],
        { session },
      );

      // d) Insert allocation event with eligibility inputs
      await this.eventModel.create(
        [
          {
            vacancyId: vacancy._id,
            assignmentId: createdAssignment._id,
            hrId: hr._id,
            actorId: new Types.ObjectId(actor.userId),
            actorRole: actor.role,
            type: 'CLAIMED',
            inputs: {
              source: 'SELF_CLAIM',
              maxActive,
              cooldownHours,
              previousActiveCount: updatedHr.activeVacanciesCount - 1,
              previousLastSelfClaimAt: hr.lastSelfClaimAt ?? null,
            },
          },
        ],
        { session },
      );

      return createdAssignment;
    });

    await this.scheduleSlaJobs(String(vacancy._id), String(assignment._id));
    this.emitVacancyTakenEvent(String(vacancy._id), String(hr._id));

    return {
      success: true,
      message: 'Vacancy claimed successfully! Employer contact details unlocked.',
      assignment: assignment.toJSON(),
    };
  }

  async getMyOffers(actor: AuthenticatedUser): Promise<{
    eligibleVacancies: Record<string, unknown>[];
    publishedVacancies: Record<string, unknown>[];
    exclusiveOffers: Record<string, unknown>[];
    eligibilitySummary: {
      eligible: boolean;
      reason?: string;
      cooldownEndsAt?: string;
    };
  }> {
    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({
        code: 'HR_NOT_FOUND',
        message: 'HR Recruiter profile not found',
      });
    }
    const user = await this.userModel.findById(actor.userId).exec();
    const userStatus = user?.status ?? 'SUSPENDED';

    const [maxActive, cooldownHours, rawPublishedVacancies, pendingOffers] =
      await Promise.all([
        this.settingsService.getNumber('HR_MAX_ACTIVE_VACANCIES', 5),
        this.settingsService.getNumber('HR_ROLLING_COOLDOWN_HOURS', 24),
        this.vacancyModel
          .find({
            status: {
              $in: [
                VacancyStatus.PUBLISHED,
                VacancyStatus.SUBMITTED,
                VacancyStatus.UNDER_REVIEW,
                VacancyStatus.APPROVED,
              ],
            },
          })
          .sort({ publishedAt: -1, createdAt: -1 })
          .limit(50)
          .exec(),
        this.offerModel
          .find({ hrId: hr._id, status: 'PENDING' })
          .sort({ offeredAt: -1 })
          .exec(),
      ]);

    const now = this.clock.now();
    const lastClaim = hr.lastSelfClaimAt ?? hr.lastVacancyAcceptedAt;
    const cooldownEndsAt =
      lastClaim &&
      lastClaim.getTime() + cooldownHours * 60 * 60 * 1000 > now.getTime()
        ? new Date(
            lastClaim.getTime() + cooldownHours * 60 * 60 * 1000,
          ).toISOString()
        : undefined;

    const uniqueEmployerIds = Array.from(
      new Set(rawPublishedVacancies.map((v) => String(v.employerId))),
    );
    const employerPairs = await Promise.all(
      uniqueEmployerIds.map(async (empId) => {
        const emp = await this.employersService.getById(empId).catch(() => null);
        return [
          empId,
          emp
            ? {
                industry: emp.industry,
                tradeName: emp.tradeName || 'Confidential Organization',
                district: emp.district,
                state: emp.state,
              }
            : null,
        ] as const;
      }),
    );
    const employerMap = new Map(employerPairs);

    const eligibleVacancies: Record<string, unknown>[] = [];
    const publishedVacancies: Record<string, unknown>[] = [];

    for (const v of rawPublishedVacancies) {
      const eligibility = this.isHrEligibleForVacancy(hr, userStatus, v, {
        enforceCooldown: true,
        maxActive,
        cooldownHours,
        now,
      });
      const json = v.toJSON() as Record<string, unknown>;
      const enriched = {
        ...json,
        employer: employerMap.get(String(v.employerId)) ?? null,
        eligibility,
      };
      publishedVacancies.push(enriched);
      if (eligibility.eligible) {
        eligibleVacancies.push(json);
      }
    }

    const baseEligibility =
      rawPublishedVacancies.length > 0
        ? this.isHrEligibleForVacancy(hr, userStatus, rawPublishedVacancies[0], {
            enforceCooldown: true,
            maxActive,
            cooldownHours,
            now,
          })
        : hr.activeVacanciesCount >= maxActive
          ? { eligible: false, reason: 'HR_MAX_ACTIVE_REACHED' }
          : cooldownEndsAt
            ? { eligible: false, reason: 'HR_COOLDOWN_ACTIVE' }
            : { eligible: true };

    const offerVacancyIds = pendingOffers.map((o) => o.vacancyId);
    const offerVacancies = await this.vacancyModel
      .find({ _id: { $in: offerVacancyIds } })
      .exec();
    const vacMap = new Map(offerVacancies.map((v) => [String(v._id), v.toJSON()]));

    const exclusiveOffers = pendingOffers.map((o) => ({
      ...(o.toJSON() as Record<string, unknown>),
      vacancy: vacMap.get(String(o.vacancyId)) ?? null,
    }));

    return {
      eligibleVacancies,
      publishedVacancies,
      exclusiveOffers,
      eligibilitySummary: {
        ...baseEligibility,
        ...(cooldownEndsAt ? { cooldownEndsAt } : {}),
      },
    };
  }

  async getMyVacancies(
    actor: AuthenticatedUser,
  ): Promise<{ data: Record<string, unknown>[] }> {
    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({
        code: 'HR_NOT_FOUND',
        message: 'HR Recruiter profile not found',
      });
    }

    const liveAssignments = await this.assignmentModel
      .find({ hrId: hr._id, isLive: true })
      .sort({ claimedAt: -1 })
      .exec();

    const vacancyIds = liveAssignments.map((a) => a.vacancyId);
    const vacancies = await this.vacancyModel
      .find({ _id: { $in: vacancyIds } })
      .exec();
    const vacMap = new Map(vacancies.map((v) => [String(v._id), v]));

    const results: Record<string, unknown>[] = [];
    for (const assignment of liveAssignments) {
      const vac = vacMap.get(String(assignment.vacancyId));
      if (!vac) continue;

      const employer = await this.employersService.getById(String(vac.employerId));
      const employerContacts = await this.employersService.getContactByEmployerId(
        String(vac.employerId),
        employer,
      );

      results.push({
        ...(vac.toJSON() as Record<string, unknown>),
        assignment: assignment.toJSON(),
        employer: employer
          ? {
              id: String(employer._id),
              organizationName: employer.organizationName,
              tradeName: employer.tradeName,
              industry: employer.industry,
              district: employer.district,
              state: employer.state,
            }
          : null,
        employerContacts,
      });
    }

    return { data: results };
  }

  async releaseVacancy(
    vacancyId: string,
    actor: AuthenticatedUser,
    reason?: string,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(vacancyId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vacancy not found' });
    }

    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vacancy not found' });
    }

    const now = this.clock.now();

    const released = await runInTransaction(this.connection, async (session) => {
      const assignment = await this.assignmentModel
        .findOneAndUpdate(
          {
            vacancyId: new Types.ObjectId(vacancyId),
            hrId: hr._id,
            isLive: true,
          },
          {
            $set: {
              state: 'RELEASED',
              isLive: false,
              releasedAt: now,
              reassignmentReason: reason ?? 'Released by HR',
            },
          },
          { new: true, session },
        )
        .exec();

      if (!assignment) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Active assignment not found for this HR',
        });
      }

      await this.hrModel
        .updateOne(
          { _id: hr._id, activeVacanciesCount: { $gt: 0 } },
          { $inc: { activeVacanciesCount: -1 } },
          { session },
        )
        .exec();

      await this.vacancyModel
        .updateOne(
          { _id: new Types.ObjectId(vacancyId) },
          { $set: { status: VacancyStatus.PUBLISHED, assignedHrId: null } },
          { session },
        )
        .exec();

      await this.eventModel.create(
        [
          {
            vacancyId: assignment.vacancyId,
            assignmentId: assignment._id,
            hrId: hr._id,
            actorId: new Types.ObjectId(actor.userId),
            actorRole: actor.role,
            type: 'RELEASED',
            note: reason ?? null,
          },
        ],
        { session },
      );

      return assignment;
    });

    await this.offerNextFairQueueCandidate(vacancyId);
    return { success: true, assignment: released.toJSON() };
  }

  async logProgress(
    vacancyId: string,
    actor: AuthenticatedUser,
    dto: LogProgressDto,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(vacancyId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vacancy not found' });
    }

    if (
      SELF_LOGGED_CONTACT_EVENTS.includes(dto.type) &&
      dto.note.trim().length < 20
    ) {
      throw new BadRequestException({
        code: 'NOTE_TOO_SHORT',
        message:
          'Progress note must be at least 20 characters for contact and confirmation events.',
      });
    }

    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vacancy not found' });
    }

    const now = this.clock.now();

    const updatedAssignment = await runInTransaction(
      this.connection,
      async (session) => {
        const assignment = await this.assignmentModel
          .findOne({
            vacancyId: new Types.ObjectId(vacancyId),
            hrId: hr._id,
            isLive: true,
          })
          .session(session)
          .exec();

        if (!assignment) {
          throw new NotFoundException({
            code: 'NOT_FOUND',
            message: 'Active assignment not found for this HR',
          });
        }

        assignment.lastProgressAt = now;
        assignment.inactivityReminderCount = 0;
        assignment.inactivityWarningRaised = false;
        if (
          dto.type === ProgressEventType.REQUIREMENTS_CONFIRMED &&
          assignment.state === 'PROVISIONAL'
        ) {
          assignment.state = 'ACTIVE';
          assignment.confirmedAt = now;
        }
        await assignment.save({ session });

        await this.eventModel.create(
          [
            {
              vacancyId: assignment.vacancyId,
              assignmentId: assignment._id,
              hrId: hr._id,
              actorId: new Types.ObjectId(actor.userId),
              actorRole: actor.role,
              type: 'PROGRESS',
              progressType: dto.type,
              note: dto.note.trim(),
            },
          ],
          { session },
        );

        return assignment;
      },
    );

    return { success: true, assignment: updatedAssignment.toJSON() };
  }

  async acceptOffer(
    offerId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(offerId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Offer not found' });
    }

    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Offer not found' });
    }

    const maxActive = await this.settingsService.getNumber(
      'HR_MAX_ACTIVE_VACANCIES',
      5,
    );
    const now = this.clock.now();

    const assignment = await runInTransaction(this.connection, async (session) => {
      const offer = await this.offerModel
        .findOneAndUpdate(
          {
            _id: new Types.ObjectId(offerId),
            hrId: hr._id,
            status: 'PENDING',
            expiresAt: { $gt: now },
          },
          { $set: { status: 'ACCEPTED', respondedAt: now } },
          { new: true, session },
        )
        .exec();

      if (!offer) {
        throw new ConflictException({
          code: 'OFFER_UNAVAILABLE',
          message: 'Offer is no longer pending or has expired.',
        });
      }

      const updatedHr = await this.hrModel
        .findOneAndUpdate(
          {
            _id: hr._id,
            approvalStatus: 'APPROVED',
            isAvailableNow: true,
            $expr: { $lt: ['$activeVacanciesCount', maxActive] },
          },
          { $inc: { activeVacanciesCount: 1 } },
          { new: true, session },
        )
        .exec();

      if (!updatedHr) {
        throw new UnprocessableEntityException({
          code: 'HR_LIMIT_REACHED',
          message: 'Maximum active vacancy workload reached.',
        });
      }

      const claimedVacancy = await this.vacancyModel
        .findOneAndUpdate(
          { _id: offer.vacancyId, status: VacancyStatus.PUBLISHED },
          { $set: { status: VacancyStatus.ASSIGNED, assignedHrId: hr._id } },
          { new: true, session },
        )
        .exec();

      if (!claimedVacancy) {
        throw new ConflictException({
          code: 'VACANCY_ALREADY_CLAIMED',
          message: 'Vacancy has already been claimed.',
        });
      }

      const [created] = await this.assignmentModel.create(
        [
          {
            vacancyId: offer.vacancyId,
            hrId: hr._id,
            source: 'FAIR_QUEUE',
            state: 'PROVISIONAL',
            isLive: true,
            claimedAt: now,
            lastProgressAt: now,
          },
        ],
        { session },
      );

      await this.eventModel.create(
        [
          {
            vacancyId: offer.vacancyId,
            assignmentId: created._id,
            hrId: hr._id,
            actorId: new Types.ObjectId(actor.userId),
            actorRole: actor.role,
            type: 'OFFER_ACCEPTED',
            inputs: { offerId: String(offer._id), score: offer.score },
          },
        ],
        { session },
      );

      return created;
    });

    await this.scheduleSlaJobs(
      String(assignment.vacancyId),
      String(assignment._id),
    );
    return { success: true, assignment: assignment.toJSON() };
  }

  async declineOffer(
    offerId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(offerId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Offer not found' });
    }
    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Offer not found' });
    }

    const now = this.clock.now();
    const offer = await this.offerModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(offerId), hrId: hr._id, status: 'PENDING' },
        { $set: { status: 'DECLINED', respondedAt: now } },
        { new: true },
      )
      .exec();

    if (!offer) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Pending offer not found' });
    }

    await this.eventModel.create({
      vacancyId: offer.vacancyId,
      hrId: hr._id,
      actorId: new Types.ObjectId(actor.userId),
      actorRole: actor.role,
      type: 'OFFER_DECLINED',
      inputs: { offerId: String(offer._id) },
    });

    await this.offerNextFairQueueCandidate(String(offer.vacancyId));
    return { success: true, offer: offer.toJSON() };
  }

  // --- Admin Endpoints ---

  async getAdminQueue(): Promise<Record<string, unknown>> {
    const [pendingOffers, inactivityCases, unclaimedVacancies] = await Promise.all([
      this.offerModel.find({ status: 'PENDING' }).sort({ offeredAt: -1 }).exec(),
      this.assignmentModel
        .find({ isLive: true, inactivityWarningRaised: true })
        .sort({ lastProgressAt: 1 })
        .exec(),
      this.vacancyModel
        .find({ status: VacancyStatus.PUBLISHED })
        .sort({ publishedAt: 1 })
        .exec(),
    ]);

    return {
      pendingOffers: pendingOffers.map((o) => o.toJSON()),
      inactivityCases: inactivityCases.map((a) => a.toJSON()),
      unclaimedVacancies: unclaimedVacancies.map((v) => v.toJSON()),
    };
  }

  async getAllocationHistory(
    vacancyId: string,
  ): Promise<{ events: Record<string, unknown>[]; assignments: Record<string, unknown>[] }> {
    if (!Types.ObjectId.isValid(vacancyId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vacancy not found' });
    }
    const vid = new Types.ObjectId(vacancyId);
    const [events, assignments] = await Promise.all([
      this.eventModel.find({ vacancyId: vid }).sort({ createdAt: -1 }).exec(),
      this.assignmentModel.find({ vacancyId: vid }).sort({ createdAt: -1 }).exec(),
    ]);
    return {
      events: events.map((e) => e.toJSON() as Record<string, unknown>),
      assignments: assignments.map((a) => a.toJSON() as Record<string, unknown>),
    };
  }

  async adminReassign(
    vacancyId: string,
    dto: ReassignVacancyDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
    requestId?: string,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(vacancyId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vacancy not found' });
    }
    const vacancy = await this.vacancyModel.findById(vacancyId).exec();
    if (!vacancy) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vacancy not found' });
    }

    const targetHr = await this.hrModel.findById(dto.hrId).exec();
    if (!targetHr || targetHr.approvalStatus !== 'APPROVED') {
      throw new UnprocessableEntityException({
        code: 'INVALID_TARGET_HR',
        message: 'Target HR must exist and be APPROVED.',
      });
    }

    const now = this.clock.now();

    const newAssignment = await runInTransaction(this.connection, async (session) => {
      const oldAssignment = await this.assignmentModel
        .findOneAndUpdate(
          { vacancyId: vacancy._id, isLive: true },
          {
            $set: {
              state: 'REASSIGNED',
              isLive: false,
              reassignedAt: now,
              reassignmentReason: dto.reason,
            },
          },
          { new: false, session },
        )
        .exec();

      if (oldAssignment) {
        await this.hrModel
          .updateOne(
            { _id: oldAssignment.hrId, activeVacanciesCount: { $gt: 0 } },
            { $inc: { activeVacanciesCount: -1 } },
            { session },
          )
          .exec();
      }

      await this.hrModel
        .updateOne(
          { _id: targetHr._id },
          { $inc: { activeVacanciesCount: 1 } },
          { session },
        )
        .exec();

      await this.vacancyModel
        .updateOne(
          { _id: vacancy._id },
          { $set: { status: VacancyStatus.ASSIGNED, assignedHrId: targetHr._id } },
          { session },
        )
        .exec();

      const [created] = await this.assignmentModel.create(
        [
          {
            vacancyId: vacancy._id,
            hrId: targetHr._id,
            source: 'ADMIN_TRANSFER',
            state: 'PROVISIONAL',
            isLive: true,
            claimedAt: now,
            lastProgressAt: now,
          },
        ],
        { session },
      );

      await this.eventModel.create(
        [
          {
            vacancyId: vacancy._id,
            assignmentId: created._id,
            hrId: targetHr._id,
            actorId: new Types.ObjectId(actor.userId),
            actorRole: actor.role,
            type: 'REASSIGNED',
            note: dto.reason,
            inputs: {
              previousHrId: oldAssignment ? String(oldAssignment.hrId) : null,
              newHrId: String(targetHr._id),
            },
          },
        ],
        { session },
      );

      await this.auditService.log(
        {
          userId: actor.userId,
          role: actor.role,
          action: 'VACANCY_REASSIGNED',
          entityType: 'VACANCY',
          entityId: String(vacancy._id),
          ipAddress,
          requestId,
          oldValue: {
            hrId: oldAssignment ? String(oldAssignment.hrId) : null,
          },
          newValue: { hrId: String(targetHr._id), reason: dto.reason },
        },
        session,
      );

      return created;
    });

    await this.scheduleSlaJobs(String(vacancy._id), String(newAssignment._id));
    return { success: true, assignment: newAssignment.toJSON() };
  }

  // --- Worker & Fair Queue Methods (Deterministic, DB-re-reading, Idempotent) ---

  async handleVacancyBroadcast(vacancyId: string): Promise<void> {
    const vacancy = await this.vacancyModel.findById(vacancyId).exec();
    if (!vacancy || vacancy.status !== VacancyStatus.PUBLISHED) return;

    const [maxActive, cooldownHours, hrs] = await Promise.all([
      this.settingsService.getNumber('HR_MAX_ACTIVE_VACANCIES', 5),
      this.settingsService.getNumber('HR_ROLLING_COOLDOWN_HOURS', 24),
      this.hrModel.find({ approvalStatus: 'APPROVED', isAvailableNow: true }).exec(),
    ]);

    const now = this.clock.now();
    let notifiedCount = 0;

    for (const hr of hrs) {
      const user = await this.userModel.findById(hr.userId).exec();
      const res = this.isHrEligibleForVacancy(
        hr,
        user?.status ?? 'SUSPENDED',
        vacancy,
        { enforceCooldown: true, maxActive, cooldownHours, now },
      );
      if (res.eligible) {
        notifiedCount += 1;
      }
    }

    this.logger.log(
      `Broadcasted vacancy ${vacancy.publicRef} to ${notifiedCount} eligible HR(s)`,
    );
  }

  async handleUnclaimedCheck(vacancyId: string): Promise<boolean> {
    const vacancy = await this.vacancyModel.findById(vacancyId).exec();
    if (!vacancy || vacancy.status !== VacancyStatus.PUBLISHED) {
      return false; // No-op if already claimed/closed
    }
    await this.offerNextFairQueueCandidate(vacancyId);
    return true;
  }

  async handleSlaRequirements(assignmentId: string): Promise<boolean> {
    const assignment = await this.assignmentModel.findById(assignmentId).exec();
    if (!assignment || !assignment.isLive || assignment.state !== 'PROVISIONAL') {
      return false; // Already confirmed or closed -> no-op
    }

    const now = this.clock.now();
    await runInTransaction(this.connection, async (session) => {
      const updated = await this.assignmentModel
        .findOneAndUpdate(
          { _id: assignment._id, isLive: true, state: 'PROVISIONAL' },
          {
            $set: {
              state: 'RELEASED',
              isLive: false,
              releasedAt: now,
              reassignmentReason: 'SLA_REQUIREMENTS_48H_TIMEOUT',
            },
          },
          { session },
        )
        .exec();

      if (!updated) return;

      await this.hrModel
        .updateOne(
          { _id: assignment.hrId, activeVacanciesCount: { $gt: 0 } },
          { $inc: { activeVacanciesCount: -1 } },
          { session },
        )
        .exec();

      await this.vacancyModel
        .updateOne(
          { _id: assignment.vacancyId },
          { $set: { status: VacancyStatus.PUBLISHED, assignedHrId: null } },
          { session },
        )
        .exec();

      await this.eventModel.create(
        [
          {
            vacancyId: assignment.vacancyId,
            assignmentId: assignment._id,
            hrId: assignment.hrId,
            actorRole: 'SYSTEM',
            type: 'SLA_WARNING',
            note: '48h provisional requirements SLA missed; claim released.',
          },
        ],
        { session },
      );
    });

    await this.offerNextFairQueueCandidate(String(assignment.vacancyId));
    return true;
  }

  async handleSlaCheckEvent(
    assignmentId: string,
    slaType: 'CONTACT_EMPLOYER' | 'SCREENING_START' | 'UPDATE_CADENCE',
  ): Promise<boolean> {
    const assignment = await this.assignmentModel.findById(assignmentId).exec();
    if (!assignment || !assignment.isLive) return false;

    await this.eventModel.create({
      vacancyId: assignment.vacancyId,
      assignmentId: assignment._id,
      hrId: assignment.hrId,
      actorRole: 'SYSTEM',
      type: 'SLA_WARNING',
      note: `SLA reminder check: ${slaType}`,
    });
    return true;
  }

  async handleDailyInactivityCheck(): Promise<{
    reminders: number;
    warnings: number;
    reassigned: number;
  }> {
    const now = this.clock.now();
    const liveAssignments = await this.assignmentModel.find({ isLive: true }).exec();
    let reminders = 0;
    let warnings = 0;
    let reassigned = 0;

    for (const assignment of liveAssignments) {
      const workingDays = await this.calendarService.countWorkingDaysBetween(
        assignment.lastProgressAt,
        now,
      );

      if (workingDays >= 6 && assignment.inactivityWarningRaised) {
        await runInTransaction(this.connection, async (session) => {
          const updated = await this.assignmentModel
            .findOneAndUpdate(
              { _id: assignment._id, isLive: true },
              {
                $set: {
                  state: 'REASSIGNED',
                  isLive: false,
                  reassignedAt: now,
                  reassignmentReason: 'INACTIVITY_6_WORKING_DAYS',
                },
              },
              { session },
            )
            .exec();
          if (!updated) return;

          await this.hrModel
            .updateOne(
              { _id: assignment.hrId, activeVacanciesCount: { $gt: 0 } },
              { $inc: { activeVacanciesCount: -1 } },
              { session },
            )
            .exec();

          await this.vacancyModel
            .updateOne(
              { _id: assignment.vacancyId },
              { $set: { status: VacancyStatus.PUBLISHED, assignedHrId: null } },
              { session },
            )
            .exec();

          await this.eventModel.create(
            [
              {
                vacancyId: assignment.vacancyId,
                assignmentId: assignment._id,
                hrId: assignment.hrId,
                actorRole: 'SYSTEM',
                type: 'REASSIGNED',
                note: 'Auto-reassigned after 5+1 working days of inactivity.',
                inputs: { workingDays },
              },
            ],
            { session },
          );
        });
        await this.offerNextFairQueueCandidate(String(assignment.vacancyId));
        reassigned += 1;
      } else if (workingDays >= 5 && !assignment.inactivityWarningRaised) {
        await this.assignmentModel
          .updateOne(
            { _id: assignment._id },
            { $set: { inactivityWarningRaised: true } },
          )
          .exec();
        await this.eventModel.create({
          vacancyId: assignment.vacancyId,
          assignmentId: assignment._id,
          hrId: assignment.hrId,
          actorRole: 'SYSTEM',
          type: 'INACTIVITY_CASE',
          note: '5 working days without progress; warning & Admin case opened.',
          inputs: { workingDays },
        });
        warnings += 1;
      } else if (workingDays >= 3 && assignment.inactivityReminderCount === 0) {
        await this.assignmentModel
          .updateOne(
            { _id: assignment._id },
            { $inc: { inactivityReminderCount: 1 } },
          )
          .exec();
        await this.eventModel.create({
          vacancyId: assignment.vacancyId,
          assignmentId: assignment._id,
          hrId: assignment.hrId,
          actorRole: 'SYSTEM',
          type: 'SLA_WARNING',
          note: '3 working days without progress; reminder sent to HR.',
          inputs: { workingDays },
        });
        reminders += 1;
      }
    }

    return { reminders, warnings, reassigned };
  }

  async offerNextFairQueueCandidate(
    vacancyId: string,
  ): Promise<Record<string, unknown> | null> {
    const vacancy = await this.vacancyModel.findById(vacancyId).exec();
    if (!vacancy || vacancy.status !== VacancyStatus.PUBLISHED) return null;

    const existingPending = await this.offerModel
      .findOne({ vacancyId: vacancy._id, status: 'PENDING' })
      .exec();
    if (existingPending) return existingPending.toJSON() as Record<string, unknown>;

    const previousOffers = await this.offerModel
      .find({ vacancyId: vacancy._id })
      .exec();
    const triedHrIds = new Set(previousOffers.map((o) => String(o.hrId)));

    const [
      maxActive,
      cooldownHours,
      offerWorkingHours,
      wL,
      wAv,
      wRa,
      wSc,
      wT,
      wF,
      wC,
      wQ,
      hrs,
    ] = await Promise.all([
      this.settingsService.getNumber('HR_MAX_ACTIVE_VACANCIES', 5),
      this.settingsService.getNumber('HR_ROLLING_COOLDOWN_HOURS', 24),
      this.settingsService.getNumber('FAIR_QUEUE_OFFER_WORKING_HOURS', 6),
      this.settingsService.getNumber('FQ_WEIGHT_L', 0.25),
      this.settingsService.getNumber('FQ_WEIGHT_AV', 0.1),
      this.settingsService.getNumber('FQ_WEIGHT_RA', 0.1),
      this.settingsService.getNumber('FQ_WEIGHT_SC', 0.1),
      this.settingsService.getNumber('FQ_WEIGHT_T', 0.15),
      this.settingsService.getNumber('FQ_WEIGHT_F', 0.1),
      this.settingsService.getNumber('FQ_WEIGHT_C', 0.1),
      this.settingsService.getNumber('FQ_WEIGHT_Q', 0.1),
      this.hrModel.find({ approvalStatus: 'APPROVED', isAvailableNow: true }).exec(),
    ]);

    const now = this.clock.now();
    const candidates: Array<{
      hr: HrProfileDocument;
      score: number;
      inputs: Record<string, unknown>;
    }> = [];

    for (const hr of hrs) {
      if (triedHrIds.has(String(hr._id))) continue;
      const user = await this.userModel.findById(hr.userId).exec();
      const eligibility = this.isHrEligibleForVacancy(
        hr,
        user?.status ?? 'SUSPENDED',
        vacancy,
        { enforceCooldown: false, maxActive, cooldownHours, now },
      );
      if (!eligibility.eligible) continue;

      const L = Math.max(0, 1 - hr.activeVacanciesCount / Math.max(1, maxActive));
      const Av = hr.isAvailableNow ? 1 : 0;
      const Ra = Math.min(1, Math.max(0, (hr.rating ?? 5) / 5));
      const Sc = hr.slaComplianceScore ?? 0.5;
      const T = hr.responsivenessScore ?? 0.5;
      const F = hr.feedbackScore ?? 0.5;
      const C = hr.completionScore ?? 0.5;
      const Q = hr.qualityScore ?? 0.5;

      const score = Number(
        (
          wL * L +
          wAv * Av +
          wRa * Ra +
          wSc * Sc +
          wT * T +
          wF * F +
          wC * C +
          wQ * Q
        ).toFixed(4),
      );

      candidates.push({
        hr,
        score,
        inputs: { L, Av, Ra, Sc, T, F, C, Q, score },
      });
    }

    candidates.sort((a, b) => {
      if (a.hr.activeVacanciesCount !== b.hr.activeVacanciesCount) {
        return a.hr.activeVacanciesCount - b.hr.activeVacanciesCount;
      }
      return b.score - a.score;
    });

    if (candidates.length === 0) {
      await this.eventModel.create({
        vacancyId: vacancy._id,
        actorRole: 'SYSTEM',
        type: 'FAIR_QUEUE_EXHAUSTED',
        note: 'All eligible HRs exhausted in fair queue; Admin intervention required.',
      });
      return null;
    }

    const chosen = candidates[0];
    const expiresAt = await this.calendarService.addWorkingHours(
      now,
      offerWorkingHours,
    );

    const offer = await this.offerModel.create({
      vacancyId: vacancy._id,
      hrId: chosen.hr._id,
      round: previousOffers.length + 1,
      score: chosen.score,
      scoreInputs: chosen.inputs,
      status: 'PENDING',
      offeredAt: now,
      expiresAt,
    });

    await this.eventModel.create({
      vacancyId: vacancy._id,
      hrId: chosen.hr._id,
      actorRole: 'SYSTEM',
      type: 'OFFER_SENT',
      inputs: {
        offerId: String(offer._id),
        ...chosen.inputs,
        expiresAt: expiresAt.toISOString(),
      },
    });

    await this.allocationQueue.add(
      'offer.timeout',
      { offerId: String(offer._id), vacancyId: String(vacancy._id) },
      {
        jobId: `offer-timeout-${String(offer._id)}`,
        delay: Math.max(0, expiresAt.getTime() - now.getTime()),
      },
    );

    return offer.toJSON() as Record<string, unknown>;
  }

  async handleOfferTimeout(offerId: string): Promise<boolean> {
    const now = this.clock.now();
    const offer = await this.offerModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(offerId), status: 'PENDING' },
        { $set: { status: 'EXPIRED', respondedAt: now } },
        { new: true },
      )
      .exec();

    if (!offer) return false;

    await this.eventModel.create({
      vacancyId: offer.vacancyId,
      hrId: offer.hrId,
      actorRole: 'SYSTEM',
      type: 'OFFER_EXPIRED',
      inputs: { offerId: String(offer._id) },
    });

    await this.offerNextFairQueueCandidate(String(offer.vacancyId));
    return true;
  }

  async schedulePublishJobs(vacancyId: string): Promise<void> {
    const unclaimedHours = await this.settingsService.getNumber(
      'UNCLAIMED_CHECK_HOURS',
      48,
    );
    await this.allocationQueue.add(
      'vacancy.broadcast',
      { vacancyId },
      { jobId: `broadcast-${vacancyId}` },
    );
    await this.allocationQueue.add(
      'vacancy.unclaimed-check',
      { vacancyId },
      {
        jobId: `unclaimed-check-${vacancyId}`,
        delay: unclaimedHours * 60 * 60 * 1000,
      },
    );
  }

  private async scheduleSlaJobs(
    vacancyId: string,
    assignmentId: string,
  ): Promise<void> {
    await Promise.all([
      this.allocationQueue.add(
        'sla.contact-employer',
        { vacancyId, assignmentId },
        { jobId: `sla-contact-${assignmentId}`, delay: 24 * 60 * 60 * 1000 },
      ),
      this.allocationQueue.add(
        'sla.requirements',
        { vacancyId, assignmentId },
        { jobId: `sla-requirements-${assignmentId}`, delay: 48 * 60 * 60 * 1000 },
      ),
      this.allocationQueue.add(
        'sla.screening-start',
        { vacancyId, assignmentId },
        { jobId: `sla-screening-${assignmentId}`, delay: 72 * 60 * 60 * 1000 },
      ),
      this.allocationQueue.add(
        'sla.update-cadence',
        { vacancyId, assignmentId },
        {
          jobId: `sla-cadence-${assignmentId}`,
          repeat: { every: 48 * 60 * 60 * 1000 },
        },
      ),
    ]);
  }

  private emitVacancyTakenEvent(vacancyId: string, hrId: string): void {
    this.logger.log(
      `[SSE/Notification stub] vacancy taken: vacancyId=${vacancyId}, hrId=${hrId}`,
    );
  }
}
