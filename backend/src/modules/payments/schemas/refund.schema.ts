import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type RefundDocument = HydratedDocument<Refund>;

@Schema({ collection: 'refunds', timestamps: true })
export class Refund {
  @Prop({ type: Types.ObjectId, ref: 'PaymentTransaction', required: true })
  transactionId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'ApplicantProfile', required: true })
  applicantId!: Types.ObjectId;

  @Prop({ required: true })
  amountPaise!: number;

  @Prop({ required: true })
  reason!: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  processedByUserId!: Types.ObjectId;

  @Prop({ required: true, enum: ['PROCESSED', 'FAILED'], default: 'PROCESSED' })
  status!: 'PROCESSED' | 'FAILED';

  createdAt!: Date;
  updatedAt!: Date;
}

export const RefundSchema = SchemaFactory.createForClass(Refund);
RefundSchema.index({ transactionId: 1 });
applyPublicIdTransform(RefundSchema);
