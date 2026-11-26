import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type PaymentTransactionDocument = HydratedDocument<PaymentTransaction>;

@Schema({ collection: 'payment_transactions', timestamps: true })
export class PaymentTransaction {
  @Prop({ type: Types.ObjectId, ref: 'ApplicantProfile', required: true })
  applicantId!: Types.ObjectId;

  @Prop({ required: true })
  orderId!: string;

  @Prop({ required: true, unique: true })
  gatewayPaymentId!: string;

  @Prop({ type: String, default: null })
  signature?: string | null;

  @Prop({ required: true })
  amountPaise!: number;

  @Prop({ default: 'INR' })
  currency!: string;

  @Prop({ default: 'RAZORPAY' })
  gateway!: string;

  @Prop({
    required: true,
    enum: ['CAPTURED', 'REFUNDED', 'FAILED'],
    default: 'CAPTURED',
  })
  status!: 'CAPTURED' | 'REFUNDED' | 'FAILED';

  @Prop({ type: Date, default: null })
  refundedAt?: Date | null;

  @Prop({ type: String, default: null })
  refundReason?: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const PaymentTransactionSchema =
  SchemaFactory.createForClass(PaymentTransaction);
PaymentTransactionSchema.index({ applicantId: 1, createdAt: -1 });
applyPublicIdTransform(PaymentTransactionSchema);
