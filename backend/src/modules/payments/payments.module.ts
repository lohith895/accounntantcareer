import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { PAYMENTS_QUEUE } from '@common/constants/redis';
import { AuditModule } from '@modules/audit/audit.module';
import { SettingsModule } from '@modules/settings/settings.module';
import {
  ApplicantProfile,
  ApplicantProfileSchema,
} from '@modules/users/schemas/applicant-profile.schema';
import {
  PaymentOrder,
  PaymentOrderSchema,
} from './schemas/payment-order.schema';
import {
  PaymentTransaction,
  PaymentTransactionSchema,
} from './schemas/payment-transaction.schema';
import {
  PaymentWebhook,
  PaymentWebhookSchema,
} from './schemas/payment-webhook.schema';
import {
  ApplicantEntitlement,
  ApplicantEntitlementSchema,
} from './schemas/applicant-entitlement.schema';
import { Refund, RefundSchema } from './schemas/refund.schema';
import { HttpRazorpayClient, RAZORPAY_CLIENT } from './razorpay.client';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ApplicantProfile.name, schema: ApplicantProfileSchema },
      { name: PaymentOrder.name, schema: PaymentOrderSchema },
      { name: PaymentTransaction.name, schema: PaymentTransactionSchema },
      { name: PaymentWebhook.name, schema: PaymentWebhookSchema },
      { name: ApplicantEntitlement.name, schema: ApplicantEntitlementSchema },
      { name: Refund.name, schema: RefundSchema },
    ]),
    BullModule.registerQueue({ name: PAYMENTS_QUEUE }),
    SettingsModule,
    AuditModule,
  ],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    { provide: RAZORPAY_CLIENT, useClass: HttpRazorpayClient },
  ],
  exports: [PaymentsService],
})
export class PaymentsModule {}
