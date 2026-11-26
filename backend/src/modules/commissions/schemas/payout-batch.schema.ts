import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type PayoutBatchDocument = HydratedDocument<PayoutBatch>;

@Schema({ collection: 'hr_payouts', timestamps: true })
export class PayoutBatch {
  @Prop({ required: true })
  totalAmountPaise!: number;

  @Prop({ required: true })
  tdsAmountPaise!: number;

  @Prop({ required: true })
  netAmountPaise!: number;

  @Prop({ type: [Types.ObjectId], ref: 'HrCommission', required: true })
  commissionIds!: Types.ObjectId[];

  @Prop({
    required: true,
    enum: ['CREATED', 'AUTHORISED', 'PAID'],
    default: 'CREATED',
  })
  status!: 'CREATED' | 'AUTHORISED' | 'PAID';

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdByUserId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  authorisedByUserId?: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  authorisedAt?: Date | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  paidByUserId?: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  paidAt?: Date | null;

  @Prop({ type: String, default: null })
  paymentReference?: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const PayoutBatchSchema = SchemaFactory.createForClass(PayoutBatch);
PayoutBatchSchema.index({ status: 1, createdAt: -1 });
applyPublicIdTransform(PayoutBatchSchema);
