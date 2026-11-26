import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type CommissionTransactionDocument = HydratedDocument<CommissionTransaction>;

@Schema({ collection: 'commission_transactions', timestamps: { createdAt: true, updatedAt: false } })
export class CommissionTransaction {
  @Prop({ type: Types.ObjectId, ref: 'HrCommission', required: true })
  commissionId!: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['CREDIT', 'TDS', 'PAYOUT', 'REVERSAL'],
  })
  type!: 'CREDIT' | 'TDS' | 'PAYOUT' | 'REVERSAL';

  @Prop({ required: true })
  amountPaise!: number;

  @Prop({ required: true })
  description!: string;

  @Prop({ type: String, default: null })
  reference?: string | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  actorUserId?: Types.ObjectId | null;

  createdAt!: Date;
}

export const CommissionTransactionSchema = SchemaFactory.createForClass(CommissionTransaction);
CommissionTransactionSchema.index({ commissionId: 1, type: 1 }, { unique: true });
applyPublicIdTransform(CommissionTransactionSchema);
