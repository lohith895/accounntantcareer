import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { createHmac, timingSafeEqual } from 'crypto';
import { AuthenticatedUser } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { runInTransaction } from '@common/utils/transaction.helper';
import { AuditService } from '@modules/audit/audit.service';
import { SettingsService } from '@modules/settings/settings.service';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';
import {
  PaymentOrder,
  PaymentOrderDocument,
} from './schemas/payment-order.schema';
import {
  PaymentTransaction,
  PaymentTransactionDocument,
} from './schemas/payment-transaction.schema';
import {
  PaymentWebhook,
  PaymentWebhookDocument,
} from './schemas/payment-webhook.schema';
import {
  ApplicantEntitlement,
  ApplicantEntitlementDocument,
} from './schemas/applicant-entitlement.schema';
import { Refund, RefundDocument } from './schemas/refund.schema';
import { RAZORPAY_CLIENT, RazorpayClient } from './razorpay.client';
import { VerifyPaymentDto } from './dto/payment.dto';

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };
    };
  };
}

@Injectable()
export class PaymentsService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(ApplicantProfile.name)
    private readonly applicantModel: Model<ApplicantProfileDocument>,
    @InjectModel(PaymentOrder.name)
    private readonly orderModel: Model<PaymentOrderDocument>,
    @InjectModel(PaymentTransaction.name)
    private readonly txModel: Model<PaymentTransactionDocument>,
    @InjectModel(PaymentWebhook.name)
    private readonly webhookModel: Model<PaymentWebhookDocument>,
    @InjectModel(ApplicantEntitlement.name)
    private readonly entitlementModel: Model<ApplicantEntitlementDocument>,
    @InjectModel(Refund.name)
    private readonly refundModel: Model<RefundDocument>,
    @Inject(RAZORPAY_CLIENT) private readonly razorpayClient: RazorpayClient,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly configService: ConfigService,
    private readonly settingsService: SettingsService,
    private readonly auditService: AuditService,
  ) {}

  async createOrder(actor: AuthenticatedUser): Promise<Record<string, unknown>> {
    await this.assertPaymentKeyMode();

    const applicant = await this.applicantModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!applicant) {
      throw new NotFoundException({
        code: 'APPLICANT_NOT_FOUND',
        message: 'Applicant profile not found',
      });
    }

    if (applicant.isEntitled) {
      throw new ConflictException({
        code: 'ALREADY_ENTITLED',
        message: 'Your entitlement is already active.',
      });
    }

    const feeInr = await this.settingsService.getNumber('APPLICANT_FEE_INR', 299);
    const amountPaise = Math.round(feeInr * 100);
    const receipt = `ac_app_${String(applicant._id).slice(-8)}_${Date.now()}`;

    const rzpOrder = await this.razorpayClient.createOrder(
      amountPaise,
      'INR',
      receipt,
    );

    const orderDoc = await this.orderModel.create({
      applicantId: applicant._id,
      orderId: rzpOrder.id,
      amountPaise,
      currency: rzpOrder.currency || 'INR',
      receipt,
      status: 'CREATED',
    });

    return {
      orderId: orderDoc.orderId,
      amountPaise: orderDoc.amountPaise,
      currency: orderDoc.currency,
      keyId: this.configService.getOrThrow<string>('RAZORPAY_KEY_ID'),
    };
  }

  async verifyPayment(
    actor: AuthenticatedUser,
    dto: VerifyPaymentDto,
  ): Promise<Record<string, unknown>> {
    await this.assertPaymentKeyMode();

    const applicant = await this.applicantModel
      .findOne({ userId: new Types.ObjectId(actor.userId) })
      .exec();
    if (!applicant) {
      throw new NotFoundException({
        code: 'APPLICANT_NOT_FOUND',
        message: 'Applicant profile not found',
      });
    }

    const order = await this.orderModel
      .findOne({ orderId: dto.orderId, applicantId: applicant._id })
      .exec();
    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Payment order not found',
      });
    }

    const secret = this.configService.getOrThrow<string>('RAZORPAY_KEY_SECRET');
    const expectedSignature = createHmac('sha256', secret)
      .update(`${dto.orderId}|${dto.paymentId}`)
      .digest('hex');

    if (!this.safeCompareHex(expectedSignature, dto.signature)) {
      throw new BadRequestException({
        code: 'INVALID_PAYMENT_SIGNATURE',
        message: 'Payment signature verification failed',
      });
    }

    const rzpPayment = await this.razorpayClient.fetchPayment(dto.paymentId);
    if (
      rzpPayment.status !== 'captured' ||
      rzpPayment.amount !== order.amountPaise ||
      rzpPayment.order_id !== order.orderId
    ) {
      throw new UnprocessableEntityException({
        code: 'PAYMENT_NOT_CAPTURED',
        message: 'Payment is not captured or amount does not match order.',
      });
    }

    const result = await this.grantEntitlementIdempotently(
      order,
      dto.paymentId,
      dto.signature,
    );

    return {
      success: true,
      message: 'Payment verified! Unlimited job applications unlocked.',
      ...result,
    };
  }

  async handleRazorpayWebhook(
    rawBody: Buffer | undefined,
    signature: string | undefined,
    eventId: string | undefined,
    parsedBody: RazorpayWebhookPayload,
  ): Promise<Record<string, unknown>> {
    if (!rawBody || !signature) {
      throw new BadRequestException({
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Missing webhook body or X-Razorpay-Signature',
      });
    }

    const webhookSecret = this.configService.getOrThrow<string>(
      'RAZORPAY_WEBHOOK_SECRET',
    );
    const expected = createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    if (!this.safeCompareHex(expected, signature)) {
      throw new BadRequestException({
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Invalid Razorpay webhook signature',
      });
    }

    const resolvedEventId =
      eventId?.trim() ||
      createHmac('sha256', 'event').update(rawBody).digest('hex');

    try {
      await this.webhookModel.create({
        provider: 'RAZORPAY',
        eventId: resolvedEventId,
        event: parsedBody.event ?? 'unknown',
        payload: parsedBody as Record<string, unknown>,
        processedAt: this.clock.now(),
      });
    } catch (err: unknown) {
      if (this.isMongoDuplicate(err)) {
        return { status: 'duplicate_ignored' };
      }
      throw err;
    }

    if (parsedBody.event === 'payment.captured') {
      const entity = parsedBody.payload?.payment?.entity;
      if (entity?.order_id && entity?.id) {
        const order = await this.orderModel
          .findOne({ orderId: entity.order_id })
          .exec();
        if (order && entity.amount === order.amountPaise) {
          await this.grantEntitlementIdempotently(order, entity.id, null);
        }
      }
    }

    return { status: 'processed' };
  }

  async refundPayment(
    transactionId: string,
    actor: AuthenticatedUser,
    reason?: string,
    ipAddress?: string,
    requestId?: string,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(transactionId)) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Payment transaction not found',
      });
    }

    const tx = await this.txModel.findById(transactionId).exec();
    if (!tx) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Payment transaction not found',
      });
    }

    if (tx.status === 'REFUNDED') {
      throw new ConflictException({
        code: 'ALREADY_REFUNDED',
        message: 'Transaction has already been refunded',
      });
    }

    const now = this.clock.now();

    await runInTransaction(this.connection, async (session) => {
      tx.status = 'REFUNDED';
      tx.refundedAt = now;
      tx.refundReason = reason ?? 'Refunded by Admin';
      await tx.save({ session });

      const order = await this.orderModel
        .findOne({ orderId: tx.orderId })
        .session(session)
        .exec();

      if (order) {
        await this.entitlementModel
          .updateMany(
            { paymentOrderId: order._id, status: 'ACTIVE' },
            { $set: { status: 'EXPIRED', validUntil: now } },
            { session },
          )
          .exec();
      }

      await this.applicantModel
        .updateOne(
          { _id: tx.applicantId },
          { $set: { isEntitled: false, entitlementValidUntil: now } },
          { session },
        )
        .exec();

      await this.refundModel.create(
        [
          {
            transactionId: tx._id,
            applicantId: tx.applicantId,
            amountPaise: tx.amountPaise,
            reason: tx.refundReason ?? 'Refunded by Admin',
            processedByUserId: new Types.ObjectId(actor.userId),
            status: 'PROCESSED',
          },
        ],
        { session },
      );

      await this.auditService.log(
        {
          userId: actor.userId,
          role: actor.role,
          action: 'PAYMENT_REFUNDED',
          entityType: 'PAYMENT_TRANSACTION',
          entityId: String(tx._id),
          ipAddress,
          requestId,
          oldValue: { status: 'CAPTURED' },
          newValue: { status: 'REFUNDED', reason: tx.refundReason },
        },
        session,
      );
    });

    return { success: true, transaction: tx.toJSON() };
  }

  async getReconciliation(): Promise<Record<string, unknown>> {
    const [totalOrders, paidOrders, capturedTx, refundedTx, activeEntitlements] =
      await Promise.all([
        this.orderModel.countDocuments().exec(),
        this.orderModel.countDocuments({ status: 'PAID' }).exec(),
        this.txModel.countDocuments({ status: 'CAPTURED' }).exec(),
        this.txModel.countDocuments({ status: 'REFUNDED' }).exec(),
        this.entitlementModel.countDocuments({ status: 'ACTIVE' }).exec(),
      ]);

    return {
      totalOrders,
      paidOrders,
      capturedTransactions: capturedTx,
      refundedTransactions: refundedTx,
      activeEntitlements,
      inSync: paidOrders === capturedTx + refundedTx,
    };
  }

  async expireOverdueEntitlements(): Promise<number> {
    const now = this.clock.now();
    const overdue = await this.entitlementModel
      .find({ status: 'ACTIVE', validUntil: { $lte: now } })
      .exec();

    if (overdue.length === 0) return 0;

    const entitlementIds = overdue.map((e) => e._id);
    const applicantIds = overdue.map((e) => e.applicantId);

    await runInTransaction(this.connection, async (session) => {
      await this.entitlementModel
        .updateMany(
          { _id: { $in: entitlementIds } },
          { $set: { status: 'EXPIRED' } },
          { session },
        )
        .exec();

      await this.applicantModel
        .updateMany(
          { _id: { $in: applicantIds } },
          { $set: { isEntitled: false } },
          { session },
        )
        .exec();
    });

    return overdue.length;
  }

  private async grantEntitlementIdempotently(
    order: PaymentOrderDocument,
    gatewayPaymentId: string,
    signature: string | null,
  ): Promise<{ transaction: Record<string, unknown>; entitlement: Record<string, unknown> }> {
    const existingTx = await this.txModel.findOne({ gatewayPaymentId }).exec();
    const existingEnt = await this.entitlementModel
      .findOne({ paymentOrderId: order._id })
      .exec();
    if (existingTx && existingEnt) {
      return {
        transaction: existingTx.toJSON() as Record<string, unknown>,
        entitlement: existingEnt.toJSON() as Record<string, unknown>,
      };
    }

    const validityDays = await this.settingsService.getNumber(
      'ENTITLEMENT_VALIDITY_DAYS',
      180,
    );
    const now = this.clock.now();
    const validUntil = new Date(
      now.getTime() + validityDays * 24 * 60 * 60 * 1000,
    );

    return runInTransaction(this.connection, async (session) => {
      let tx = await this.txModel
        .findOne({ gatewayPaymentId })
        .session(session)
        .exec();

      if (!tx) {
        const [createdTx] = await this.txModel.create(
          [
            {
              applicantId: order.applicantId,
              orderId: order.orderId,
              gatewayPaymentId,
              signature,
              amountPaise: order.amountPaise,
              currency: order.currency,
              gateway: 'RAZORPAY',
              status: 'CAPTURED',
            },
          ],
          { session },
        );
        tx = createdTx;
      }

      await this.orderModel
        .updateOne({ _id: order._id }, { $set: { status: 'PAID' } }, { session })
        .exec();

      let entitlement = await this.entitlementModel
        .findOne({ paymentOrderId: order._id })
        .session(session)
        .exec();

      if (!entitlement) {
        const [createdEnt] = await this.entitlementModel.create(
          [
            {
              applicantId: order.applicantId,
              paymentOrderId: order._id,
              validFrom: now,
              validUntil,
              status: 'ACTIVE',
            },
          ],
          { session },
        );
        entitlement = createdEnt;
      }

      await this.applicantModel
        .updateOne(
          { _id: order.applicantId },
          {
            $set: {
              isEntitled: true,
              entitlementPaidAt: now,
              entitlementValidUntil: entitlement.validUntil,
            },
          },
          { session },
        )
        .exec();

      return {
        transaction: tx.toJSON() as Record<string, unknown>,
        entitlement: entitlement.toJSON() as Record<string, unknown>,
      };
    });
  }

  private async assertPaymentKeyMode(): Promise<void> {
    const paymentsLive = await this.settingsService.getValue('PAYMENTS_LIVE');
    const keyId = this.configService.getOrThrow<string>('RAZORPAY_KEY_ID');
    if (paymentsLive !== 'true' && keyId.startsWith('rzp_live_')) {
      throw new UnprocessableEntityException({
        code: 'PAYMENTS_LIVE_DISABLED',
        message: 'Live Razorpay keys are rejected while PAYMENTS_LIVE is false.',
      });
    }
  }

  private safeCompareHex(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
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
