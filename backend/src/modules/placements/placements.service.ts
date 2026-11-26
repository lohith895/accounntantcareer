import {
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
import { PLACEMENTS_QUEUE } from '@common/constants/redis';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { runInTransaction } from '@common/utils/transaction.helper';
import { AuditService } from '@modules/audit/audit.service';
import { CommissionsService } from '@modules/commissions/commissions.service';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { SettingsService } from '@modules/settings/settings.service';
import {
  Application,
  ApplicationDocument,
  ApplicationStatus,
} from '@modules/applications/schemas/application.schema';
import {
  ApplicationStatusHistory,
  ApplicationStatusHistoryDocument,
} from '@modules/applications/schemas/application-status-history.schema';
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
import { JobOffer, JobOfferDocument } from './schemas/job-offer.schema';
import {
  CandidatePlacement,
  CandidatePlacementDocument,
} from './schemas/candidate-placement.schema';
import {
  PlacementDispute,
  PlacementDisputeDocument,
} from './schemas/placement-dispute.schema';
import {
  DisputePlacementDto,
  ReleaseOfferDto,
  VerifyPlacementDto,
} from './dto/placement.dto';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class PlacementsService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(JobOffer.name)
    private readonly offerModel: Model<JobOfferDocument>,
    @InjectModel(CandidatePlacement.name)
    private readonly placementModel: Model<CandidatePlacementDocument>,
    @InjectModel(PlacementDispute.name)
    private readonly disputeModel: Model<PlacementDisputeDocument>,
    @InjectModel(Application.name)
    private readonly appModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationStatusHistory.name)
    private readonly historyModel: Model<ApplicationStatusHistoryDocument>,
    @InjectModel(Vacancy.name)
    private readonly vacancyModel: Model<VacancyDocument>,
    @InjectModel(ApplicantProfile.name)
    private readonly applicantModel: Model<ApplicantProfileDocument>,
    @InjectModel(ApplicantEntitlement.name)
    private readonly entitlementModel: Model<ApplicantEntitlementDocument>,
    @InjectModel(Employer.name)
    private readonly employerModel: Model<EmployerDocument>,
    @InjectModel(HrProfile.name)
    private readonly hrModel: Model<HrProfileDocument>,
    @InjectQueue(PLACEMENTS_QUEUE) private readonly placementsQueue: Queue,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly settingsService: SettingsService,
    private readonly auditService: AuditService,
    private readonly commissionsService: CommissionsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async releaseOffer(
    applicationId: string,
    dto: ReleaseOfferDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(applicationId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Application not found' });
    }

    const employer = await this.employerModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!employer && actor.role !== Role.ADMIN) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Employer not found' });
    }

    const monthly =
      dto.offeredSalaryMonthly ?? Math.round((dto.offeredCtcLPA * 100000) / 12);

    const offer = await runInTransaction(this.connection, async (session) => {
      const app = await this.appModel.findById(applicationId).session(session).exec();
      if (!app) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Application not found' });
      }
      const vacancy = await this.vacancyModel
        .findById(app.vacancyId)
        .session(session)
        .exec();
      if (!vacancy) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vacancy not found' });
      }
      if (
        actor.role !== Role.ADMIN &&
        employer &&
        String(vacancy.employerId) !== String(employer._id)
      ) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Application not found' });
      }
      if (app.currentStatus !== ApplicationStatus.SELECTED) {
        throw new ConflictException({
          code: 'INVALID_STATUS_TRANSITION',
          message: `Application must be SELECTED before releasing offer (currently ${app.currentStatus})`,
        });
      }

      const [createdOffer] = await this.offerModel.create(
        [
          {
            applicationId: app._id,
            vacancyId: vacancy._id,
            applicantId: app.applicantId,
            employerId: vacancy.employerId,
            offeredCtcLPA: dto.offeredCtcLPA,
            offeredSalaryMonthly: monthly,
            dateOfJoining: new Date(dto.dateOfJoining),
            status: 'RELEASED',
          },
        ],
        { session },
      );

      app.currentStatus = ApplicationStatus.OFFER_RELEASED;
      await app.save({ session });

      await this.historyModel.create(
        [
          {
            applicationId: app._id,
            from: ApplicationStatus.SELECTED,
            to: ApplicationStatus.OFFER_RELEASED,
            actorId: new Types.ObjectId(actor.userId),
            role: actor.role,
            comment: `Offer released (${dto.offeredCtcLPA} LPA, DOJ ${dto.dateOfJoining})`,
            at: this.clock.now(),
          },
        ],
        { session },
      );

      return createdOffer;
    });

    const applicantProfile = await this.applicantModel
      .findById(offer.applicantId)
      .exec();
    if (applicantProfile) {
      await this.notificationsService.notify({
        userId: String(applicantProfile.userId),
        title: 'Job Offer Released',
        message: `You have received a formal job offer (${dto.offeredCtcLPA} LPA).`,
        link: '/applicant/dashboard',
        dedupeKey: `offer-released-${String(offer._id)}`,
        email: applicantProfile.email,
        templateCode: 'OFFER_RELEASED',
      });
    }

    return offer.toJSON() as Record<string, unknown>;
  }

  async respondOffer(
    offerId: string,
    decision: 'accept' | 'decline',
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(offerId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Offer not found' });
    }
    const applicant = await this.applicantModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!applicant) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Offer not found' });
    }

    return runInTransaction(this.connection, async (session) => {
      const offer = await this.offerModel.findById(offerId).session(session).exec();
      if (!offer || String(offer.applicantId) !== String(applicant._id)) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Offer not found' });
      }
      if (offer.status !== 'RELEASED') {
        throw new ConflictException({
          code: 'OFFER_ALREADY_RESPONDED',
          message: `Offer is already ${offer.status}`,
        });
      }

      const now = this.clock.now();
      offer.respondedAt = now;

      if (decision === 'decline') {
        offer.status = 'DECLINED';
        await offer.save({ session });

        const app = await this.appModel
          .findById(offer.applicationId)
          .session(session)
          .exec();
        if (app) {
          const prev = app.currentStatus;
          app.currentStatus = ApplicationStatus.NOT_SELECTED;
          await app.save({ session });
          await this.historyModel.create(
            [
              {
                applicationId: app._id,
                from: prev,
                to: ApplicationStatus.NOT_SELECTED,
                actorId: new Types.ObjectId(actor.userId),
                role: actor.role,
                comment: 'Applicant declined job offer',
                at: now,
              },
            ],
            { session },
          );
        }
        return offer.toJSON() as Record<string, unknown>;
      }

      offer.status = 'ACCEPTED';
      await offer.save({ session });

      const vacancy = await this.vacancyModel
        .findById(offer.vacancyId)
        .session(session)
        .exec();

      const [placement] = await this.placementModel.create(
        [
          {
            applicationId: offer.applicationId,
            vacancyId: offer.vacancyId,
            applicantId: offer.applicantId,
            employerId: offer.employerId,
            hrId: vacancy?.assignedHrId ?? null,
            offerId: offer._id,
            offeredCtcLPA: offer.offeredCtcLPA,
            offeredSalaryMonthly: offer.offeredSalaryMonthly,
            dateOfJoining: offer.dateOfJoining,
            status: 'JOINING_PENDING',
          },
        ],
        { session },
      );

      return {
        offer: offer.toJSON() as Record<string, unknown>,
        placement: placement.toJSON() as Record<string, unknown>,
      };
    });
  }

  async confirmJoining(
    placementId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(placementId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Placement not found' });
    }

    const coolingDays = Number(
      (await this.settingsService.getValue('COOLING_PERIOD_DAYS')) ?? '7',
    );

    const { placement, justActivatedCooling } = await runInTransaction(
      this.connection,
      async (session) => {
        const doc = await this.placementModel
          .findById(placementId)
          .session(session)
          .exec();
        if (!doc) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Placement not found' });
        }

        const now = this.clock.now();
        if (now.getTime() < doc.dateOfJoining.getTime()) {
          throw new UnprocessableEntityException({
            code: 'BEFORE_DATE_OF_JOINING',
            message: 'Joining cannot be confirmed before the Date of Joining',
          });
        }

        if (actor.role === Role.APPLICANT) {
          const applicant = await this.applicantModel
            .findOne({ userId: new Types.ObjectId(actor.userId) })
            .session(session)
            .exec();
          if (!applicant || String(doc.applicantId) !== String(applicant._id)) {
            throw new NotFoundException({ code: 'NOT_FOUND', message: 'Placement not found' });
          }
          doc.candidateJoiningConfirmed = true;
          doc.candidateConfirmedAt = doc.candidateConfirmedAt ?? now;
        } else if (actor.role === Role.EMPLOYER) {
          const employer = await this.employerModel
            .findOne({ userId: new Types.ObjectId(actor.userId) })
            .session(session)
            .exec();
          if (!employer || String(doc.employerId) !== String(employer._id)) {
            throw new NotFoundException({ code: 'NOT_FOUND', message: 'Placement not found' });
          }
          doc.employerJoiningConfirmed = true;
          doc.employerConfirmedAt = doc.employerConfirmedAt ?? now;
        } else {
          doc.candidateJoiningConfirmed = true;
          doc.candidateConfirmedAt = doc.candidateConfirmedAt ?? now;
          doc.employerJoiningConfirmed = true;
          doc.employerConfirmedAt = doc.employerConfirmedAt ?? now;
        }

        let activated = false;
        if (
          doc.candidateJoiningConfirmed &&
          doc.employerJoiningConfirmed &&
          doc.status === 'JOINING_PENDING'
        ) {
          activated = true;
          doc.status = 'IN_COOLING_PERIOD';
          doc.coolingWindowEndDate = new Date(
            doc.dateOfJoining.getTime() + coolingDays * MS_PER_DAY,
          );

          const app = await this.appModel
            .findById(doc.applicationId)
            .session(session)
            .exec();
          if (app) {
            const prev = app.currentStatus;
            app.currentStatus = ApplicationStatus.JOINED;
            await app.save({ session });
            await this.historyModel.create(
              [
                {
                  applicationId: app._id,
                  from: prev,
                  to: ApplicationStatus.JOINED,
                  actorId: new Types.ObjectId(actor.userId),
                  role: actor.role,
                  comment: 'Both candidate and employer confirmed joining',
                  at: now,
                },
              ],
              { session },
            );
          }

          const entitlementEnd = new Date(
            doc.dateOfJoining.getTime() + 7 * MS_PER_DAY,
          );
          await this.entitlementModel.updateMany(
            { applicantId: doc.applicantId, status: 'ACTIVE' },
            { $set: { validUntil: entitlementEnd } },
            { session },
          );

          const vacancy = await this.vacancyModel
            .findById(doc.vacancyId)
            .session(session)
            .exec();
          if (vacancy) {
            const joinedCount = await this.appModel
              .countDocuments({
                vacancyId: vacancy._id,
                currentStatus: ApplicationStatus.JOINED,
              })
              .session(session)
              .exec();
            if (joinedCount >= vacancy.vacanciesCount) {
              vacancy.status = VacancyStatus.FILLED;
              await vacancy.save({ session });
            }
          }
        }

        await doc.save({ session });
        return { placement: doc, justActivatedCooling: activated };
      },
    );

    if (justActivatedCooling && placement.coolingWindowEndDate) {
      const delay = Math.max(
        0,
        placement.coolingWindowEndDate.getTime() - this.clock.now().getTime(),
      );
      await this.placementsQueue.add(
        'placement.cooling-complete',
        { placementId: String(placement._id) },
        { jobId: `cooling-${String(placement._id)}`, delay },
      );
    }

    return placement.toJSON() as Record<string, unknown>;
  }

  async disputePlacement(
    placementId: string,
    dto: DisputePlacementDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(placementId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Placement not found' });
    }
    const placement = await this.placementModel.findById(placementId).exec();
    if (!placement) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Placement not found' });
    }

    placement.disputed = true;
    placement.disputeReason = dto.reason;
    placement.disputedAt = this.clock.now();
    await placement.save();

    await this.disputeModel.create({
      placementId: placement._id,
      raisedByUserId: new Types.ObjectId(actor.userId),
      raisedByRole: actor.role,
      reason: dto.reason,
      status: 'OPEN',
    });

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'PLACEMENT_DISPUTED',
      entityType: 'CandidatePlacement',
      entityId: String(placement._id),
      newValue: { reason: dto.reason },
    });

    return placement.toJSON() as Record<string, unknown>;
  }

  async flagCoolingComplete(placementId: string): Promise<void> {
    if (!Types.ObjectId.isValid(placementId)) return;
    await this.placementModel
      .updateOne(
        { _id: new Types.ObjectId(placementId), status: 'IN_COOLING_PERIOD' },
        { $set: { flaggedForAdminAt: this.clock.now() } },
      )
      .exec();
  }

  async verifyPlacement(
    placementId: string,
    dto: VerifyPlacementDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(placementId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Placement not found' });
    }

    const updated = await runInTransaction(this.connection, async (session) => {
      const placement = await this.placementModel
        .findById(placementId)
        .session(session)
        .exec();
      if (!placement) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Placement not found' });
      }
      if (
        placement.status !== 'IN_COOLING_PERIOD' &&
        placement.status !== 'JOINING_PENDING'
      ) {
        throw new ConflictException({
          code: 'ALREADY_VERIFIED',
          message: `Placement is already ${placement.status}`,
        });
      }

      const now = this.clock.now();
      placement.status = dto.outcome;
      placement.verificationNotes = dto.notes ?? null;
      placement.verifiedByUserId = new Types.ObjectId(actor.userId);
      placement.verifiedAt = now;
      await placement.save({ session });

      if (dto.outcome === 'VERIFIED_SUCCESSFUL' && placement.hrId) {
        await this.commissionsService.createCommissionForVerifiedPlacement(
          {
            hrId: placement.hrId,
            placementId: placement._id,
            actorUserId: new Types.ObjectId(actor.userId),
          },
          session,
        );
      }

      return placement;
    });

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: `PLACEMENT_${dto.outcome}`,
      entityType: 'CandidatePlacement',
      entityId: String(updated._id),
      newValue: { outcome: dto.outcome, notes: dto.notes ?? null },
    });

    return updated.toJSON() as Record<string, unknown>;
  }

  async listMyOffers(actor: AuthenticatedUser): Promise<{ data: Record<string, unknown>[] }> {
    const applicant = await this.applicantModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!applicant) return { data: [] };
    const offers = await this.offerModel
      .find({ applicantId: applicant._id })
      .sort({ createdAt: -1 })
      .exec();
    return { data: offers.map((o) => o.toJSON() as Record<string, unknown>) };
  }

  async listPlacements(actor: AuthenticatedUser): Promise<{ data: Record<string, unknown>[] }> {
    const filter: Record<string, unknown> = {};
    if (actor.role === Role.APPLICANT) {
      const applicant = await this.applicantModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      if (!applicant) return { data: [] };
      filter.applicantId = applicant._id;
    } else if (actor.role === Role.EMPLOYER) {
      const employer = await this.employerModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      if (!employer) return { data: [] };
      filter.employerId = employer._id;
    } else if (actor.role === Role.HR_RECRUITER) {
      const hr = await this.hrModel
        .findOne({ userId: new Types.ObjectId(actor.userId) })
        .exec();
      if (!hr) return { data: [] };
      filter.hrId = hr._id;
    }

    const items = await this.placementModel
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .exec();
    return { data: items.map((p) => p.toJSON() as Record<string, unknown>) };
  }
}
