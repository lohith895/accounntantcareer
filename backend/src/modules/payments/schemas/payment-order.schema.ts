import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type PaymentOrderDocument = HydratedDocument<PaymentOrder>;

@Schema({ collection: 'payment_orders', timestamps: true })
export class PaymentOrder {
  @Prop({ type: Types.ObjectId, ref: 'ApplicantProfile', required: true })
  applicantId!: Types.ObjectId;

  @Prop({ required: true, unique: true })
  orderId!: string;

  @Prop({ required: true })
  amountPaise!: number;

  @Prop({ default: 'INR' })
  currency!: string;

  @Prop({ required: true })
  receipt!: string;

  @Prop({
    required: true,
    enum: ['CREATED', 'PAID', 'FAILED'],
    default: 'CREATED',
  })
  status!: 'CREATED' | 'PAID' | 'FAILED';

  createdAt!: Date;
  updatedAt!: Date;
}

export const PaymentOrderSchema = SchemaFactory.createForClass(PaymentOrder);
PaymentOrderSchema.index({ applicantId: 1, createdAt: -1 });
applyPublicIdTransform(PaymentOrderSchema);
