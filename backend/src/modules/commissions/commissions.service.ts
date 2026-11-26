import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { AuthenticatedUser } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { runInTransaction } from '@common/utils/transaction.helper';
import { AuditService } from '@modules/audit/audit.service';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { SettingsService } from '@modules/settings/settings.service';
import { HrProfile, HrProfileDocument } from '@modules/users/schemas/hr-profile.schema';
import {
  HrCommission,
  HrCommissionDocument,
} from './schemas/hr-commission.schema';
import {
  CommissionTransaction,
  CommissionTransactionDocument,
} from './schemas/commission-transaction.schema';
import {
  PayoutBatch,
  PayoutBatchDocument,
} from './schemas/payout-batch.schema';
import {
  LedgerEntry,
  LedgerEntryDocument,
} from './schemas/ledger-entry.schema';
import {
  CreatePayoutBatchDto,
  MarkPayoutPaidDto,
  ReverseCommissionDto,
} from './dto/commission.dto';

@Injectable()
export class CommissionsService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(HrCommission.name)
    private readonly commissionModel: Model<HrCommissionDocument>,
    @InjectModel(CommissionTransaction.name)
    private readonly txModel: Model<CommissionTransactionDocument>,
    @InjectModel(PayoutBatch.name)
    private readonly batchModel: Model<PayoutBatchDocument>,
    @InjectModel(LedgerEntry.name)
    private readonly ledgerModel: Model<LedgerEntryDocument>,
    @InjectModel(HrProfile.name)
    private readonly hrModel: Model<HrProfileDocument>,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly settingsService: SettingsService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async createCommissionForVerifiedPlacement(
    params: {
      hrId: Types.ObjectId;
      placementId: Types.ObjectId;
      actorUserId: Types.ObjectId;
    },
    session: ClientSession,
  ): Promise<HrCommissionDocument> {
    const existing = await this.commissionModel
      .findOne({ placementId: params.placementId })
      .session(session)
      .exec();
    if (existing) {
      return existing;
    }

    const defaultInr = Number(
      (await this.settingsService.getValue('HR_COMMISSION_DEFAULT_INR')) ?? '500',
    );
    const amountPaise = Math.round(defaultInr * 100);
    const fundingSource =
      (await this.settingsService.getValue('COMMISSION_FUNDING_SOURCE')) ??
      'PLATFORM_SUBSIDY';
    const commissionsLive =
      ((await this.settingsService.getValue('COMMISSIONS_LIVE')) ?? 'false') ===
      'true';
    const tdsRate = Number(
      (await this.settingsService.getValue('TDS_RATE_PERCENT')) ?? '10',
    );
    const tdsPaise = Math.round((amountPaise * tdsRate) / 100);

    const [commission] = await this.commissionModel.create(
      [
        {
          hrId: params.hrId,
          placementId: params.placementId,
          amountPaise,
          fundingSource,
          fundingStatus: commissionsLive ? 'FUNDED' : 'UNFUNDED',
          status: 'PENDING_VERIFICATION',
        },
      ],
      { session },
    );

    await this.txModel.create(
      [
        {
          commissionId: commission._id,
          type: 'CREDIT',
          amountPaise,
          description: 'Verified placement commission credit',
          actorUserId: params.actorUserId,
        },
        {
          commissionId: commission._id,
          type: 'TDS',
          amountPaise: -tdsPaise,
          description: `TDS deduction at ${tdsRate}%`,
          actorUserId: params.actorUserId,
        },
      ],
      { session, ordered: true },
    );

    await this.ledgerModel.create(
      [
        {
          account: fundingSource,
          direction: 'DEBIT',
          amountPaise,
          entityType: 'HrCommission',
          entityId: commission._id,
          description: 'HR commission liability accrued on verified placement',
        },
      ],
      { session },
    );

    return commission;
  }

  async approveCommission(
    commissionId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(commissionId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Commission not found' });
    }

    const commissionsLive =
      ((await this.settingsService.getValue('COMMISSIONS_LIVE')) ?? 'false') ===
      'true';
    if (!commissionsLive) {
      throw new UnprocessableEntityException({
        code: 'COMMISSIONS_NOT_LIVE',
        message: 'Cannot approve commissions while COMMISSIONS_LIVE is false',
      });
    }

    const commission = await this.commissionModel.findById(commissionId).exec();
    if (!commission) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Commission not found' });
    }
    if (commission.fundingStatus === 'UNFUNDED') {
      throw new UnprocessableEntityException({
        code: 'COMMISSION_UNFUNDED',
        message: 'Unfunded commission cannot be approved',
      });
    }
    if (commission.status !== 'PENDING_VERIFICATION') {
      throw new ConflictException({
        code: 'INVALID_STATUS_TRANSITION',
        message: `Commission is ${commission.status}, expected PENDING_VERIFICATION`,
      });
    }

    const oldStatus = commission.status;
    commission.status = 'APPROVED';
    commission.approvedByUserId = new Types.ObjectId(actor.userId);
    commission.approvedAt = this.clock.now();
    await commission.save();

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'COMMISSION_APPROVED',
      entityType: 'HrCommission',
      entityId: String(commission._id),
      oldValue: { status: oldStatus },
      newValue: { status: 'APPROVED' },
    });

    const hrProfile = await this.hrModel.findById(commission.hrId).exec();
    if (hrProfile) {
      await this.notificationsService.notify({
        userId: String(hrProfile.userId),
        title: 'Commission Approved',
        message: `Your commission of ₹${Math.round(commission.amountPaise / 100)} has been approved.`,
        link: '/hr/dashboard',
        dedupeKey: `commission-approved-${String(commission._id)}`,
        email: hrProfile.email,
        templateCode: 'COMMISSION_APPROVED',
      });
    }

    return commission.toJSON() as Record<string, unknown>;
  }

  async createPayoutBatch(
    dto: CreatePayoutBatchDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const objectIds = dto.commissionIds.map((id) => new Types.ObjectId(id));
    const tdsRate = Number(
      (await this.settingsService.getValue('TDS_RATE_PERCENT')) ?? '10',
    );

    const batch = await runInTransaction(this.connection, async (session) => {
      const commissions = await this.commissionModel
        .find({ _id: { $in: objectIds } })
        .session(session)
        .exec();

      if (commissions.length !== objectIds.length) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'One or more commissions not found',
        });
      }

      for (const c of commissions) {
        if (c.status !== 'APPROVED') {
          throw new ConflictException({
            code: 'COMMISSION_NOT_APPROVED',
            message: `Commission ${String(c._id)} must be APPROVED`,
          });
        }
        if (c.payoutBatchId) {
          throw new ConflictException({
            code: 'ALREADY_BATCHED',
            message: `Commission ${String(c._id)} is already in a payout batch`,
          });
        }
      }

      const totalAmountPaise = commissions.reduce((acc, c) => acc + c.amountPaise, 0);
      const tdsAmountPaise = Math.round((totalAmountPaise * tdsRate) / 100);
      const netAmountPaise = totalAmountPaise - tdsAmountPaise;

      const [created] = await this.batchModel.create(
        [
          {
            totalAmountPaise,
            tdsAmountPaise,
            netAmountPaise,
            commissionIds: objectIds,
            status: 'CREATED',
            createdByUserId: new Types.ObjectId(actor.userId),
          },
        ],
        { session },
      );

      await this.commissionModel.updateMany(
        { _id: { $in: objectIds } },
        { $set: { payoutBatchId: created._id } },
        { session },
      );

      return created;
    });

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'PAYOUT_BATCH_CREATED',
      entityType: 'PayoutBatch',
      entityId: String(batch._id),
      newValue: {
        commissionIds: dto.commissionIds,
        totalAmountPaise: batch.totalAmountPaise,
        netAmountPaise: batch.netAmountPaise,
      },
    });

    return batch.toJSON() as Record<string, unknown>;
  }

  async authorisePayoutBatch(
    batchId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(batchId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Payout batch not found' });
    }
    const batch = await this.batchModel.findById(batchId).exec();
    if (!batch) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Payout batch not found' });
    }
    if (String(batch.createdByUserId) === actor.userId) {
      throw new ForbiddenException({
        code: 'DUAL_CONTROL_VIOLATION',
        message: 'A different admin must authorise this payout batch',
      });
    }
    if (batch.status !== 'CREATED') {
      throw new ConflictException({
        code: 'INVALID_STATUS_TRANSITION',
        message: `Payout batch is already ${batch.status}`,
      });
    }

    batch.status = 'AUTHORISED';
    batch.authorisedByUserId = new Types.ObjectId(actor.userId);
    batch.authorisedAt = this.clock.now();
    await batch.save();

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'PAYOUT_BATCH_AUTHORISED',
      entityType: 'PayoutBatch',
      entityId: String(batch._id),
      oldValue: { status: 'CREATED' },
      newValue: { status: 'AUTHORISED' },
    });

    return batch.toJSON() as Record<string, unknown>;
  }

  async markPayoutBatchPaid(
    batchId: string,
    dto: MarkPayoutPaidDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(batchId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Payout batch not found' });
    }

    const updated = await runInTransaction(this.connection, async (session) => {
      const batch = await this.batchModel.findById(batchId).session(session).exec();
      if (!batch) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Payout batch not found' });
      }
      if (batch.status !== 'AUTHORISED') {
        throw new BadRequestException({
          code: 'BATCH_NOT_AUTHORISED',
          message: 'Payout batch must be AUTHORISED before marking paid',
        });
      }

      const now = this.clock.now();
      batch.status = 'PAID';
      batch.paidByUserId = new Types.ObjectId(actor.userId);
      batch.paidAt = now;
      batch.paymentReference = dto.reference;
      await batch.save({ session });

      await this.commissionModel.updateMany(
        { _id: { $in: batch.commissionIds } },
        {
          $set: {
            status: 'PAID',
            paidAt: now,
            paymentReference: dto.reference,
          },
        },
        { session },
      );

      const commissions = await this.commissionModel
        .find({ _id: { $in: batch.commissionIds } })
        .session(session)
        .exec();

      const tdsRate = Number(
        (await this.settingsService.getValue('TDS_RATE_PERCENT')) ?? '10',
      );

      for (const c of commissions) {
        const netPaise = c.amountPaise - Math.round((c.amountPaise * tdsRate) / 100);
        await this.txModel.create(
          [
            {
              commissionId: c._id,
              type: 'PAYOUT',
              amountPaise: -netPaise,
              description: `Payout disbursed (${dto.reference})`,
              reference: dto.reference,
              actorUserId: new Types.ObjectId(actor.userId),
            },
          ],
          { session },
        );
      }

      return batch;
    });

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'PAYOUT_BATCH_PAID',
      entityType: 'PayoutBatch',
      entityId: String(updated._id),
      newValue: { status: 'PAID', paymentReference: dto.reference },
    });

    return updated.toJSON() as Record<string, unknown>;
  }

  async reverseCommission(
    commissionId: string,
    dto: ReverseCommissionDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(commissionId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Commission not found' });
    }

    const updated = await runInTransaction(this.connection, async (session) => {
      const commission = await this.commissionModel
        .findById(commissionId)
        .session(session)
        .exec();
      if (!commission) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Commission not found' });
      }
      if (commission.status === 'REVERSED') {
        throw new ConflictException({
          code: 'ALREADY_REVERSED',
          message: 'Commission is already reversed',
        });
      }

      commission.status = 'REVERSED';
      commission.reversalReason = dto.reason;
      commission.reversedAt = this.clock.now();
      await commission.save({ session });

      await this.txModel.create(
        [
          {
            commissionId: commission._id,
            type: 'REVERSAL',
            amountPaise: -commission.amountPaise,
            description: `Commission reversed: ${dto.reason}`,
            actorUserId: new Types.ObjectId(actor.userId),
          },
        ],
        { session },
      );

      return commission;
    });

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'COMMISSION_REVERSED',
      entityType: 'HrCommission',
      entityId: String(updated._id),
      newValue: { status: 'REVERSED', reason: dto.reason },
    });

    return updated.toJSON() as Record<string, unknown>;
  }

  async listAllForAdmin(): Promise<{ data: Record<string, unknown>[]; batches: Record<string, unknown>[] }> {
    const [commissions, batches] = await Promise.all([
      this.commissionModel.find().sort({ createdAt: -1 }).limit(100).exec(),
      this.batchModel.find().sort({ createdAt: -1 }).limit(50).exec(),
    ]);
    return {
      data: commissions.map((c) => c.toJSON() as Record<string, unknown>),
      batches: batches.map((b) => b.toJSON() as Record<string, unknown>),
    };
  }

  async getMyCommissions(actor: AuthenticatedUser): Promise<{
    data: Record<string, unknown>[];
    bankDetails: {
      bankAccountName: string | null;
      bankAccountMasked: string | null;
      bankIfsc: string | null;
      panMasked: string | null;
    };
    summary: {
      totalEarnedPaise: number;
      pendingPaise: number;
      paidPaise: number;
    };
  }> {
    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'HR profile not found' });
    }

    const commissions = await this.commissionModel
      .find({ hrId: hr._id })
      .sort({ createdAt: -1 })
      .exec();

    const paidPaise = commissions
      .filter((c) => c.status === 'PAID')
      .reduce((acc, c) => acc + c.amountPaise, 0);
    const pendingPaise = commissions
      .filter((c) => c.status === 'PENDING_VERIFICATION' || c.status === 'APPROVED')
      .reduce((acc, c) => acc + c.amountPaise, 0);

    return {
      data: commissions.map((c) => c.toJSON() as Record<string, unknown>),
      bankDetails: {
        bankAccountName: hr.bankAccountName ?? null,
        bankAccountMasked: hr.bankAccountNumberLast4
          ? `****${hr.bankAccountNumberLast4}`
          : null,
        bankIfsc: hr.bankIfsc ?? null,
        panMasked: hr.panNumberLast4 ? `******${hr.panNumberLast4}` : null,
      },
      summary: {
        totalEarnedPaise: paidPaise + pendingPaise,
        pendingPaise,
        paidPaise,
      },
    };
  }
}
