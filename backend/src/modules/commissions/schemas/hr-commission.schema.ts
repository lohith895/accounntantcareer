import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type HrCommissionDocument = HydratedDocument<HrCommission>;

export type CommissionStatus =
  | 'CALCULATED'
  | 'PENDING_VERIFICATION'
  | 'APPROVED'
  | 'PAID'
  | 'REVERSED';

@Schema({ collection: 'hr_commissions', timestamps: true })
export class HrCommission {
  @Prop({ type: Types.ObjectId, ref: 'HrProfile', required: true })
  hrId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'CandidatePlacement', required: true, unique: true })
  placementId!: Types.ObjectId;

  @Prop({ required: true })
  amountPaise!: number;

  @Prop({ required: true })
  fundingSource!: string;

  @Prop({ enum: ['FUNDED', 'UNFUNDED'], default: 'FUNDED' })
  fundingStatus!: 'FUNDED' | 'UNFUNDED';

  @Prop({
    required: true,
    enum: ['CALCULATED', 'PENDING_VERIFICATION', 'APPROVED', 'PAID', 'REVERSED'],
    default: 'PENDING_VERIFICATION',
  })
  status!: CommissionStatus;

  @Prop({ type: Types.ObjectId, ref: 'PayoutBatch', default: null })
  payoutBatchId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  approvedByUserId?: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  approvedAt?: Date | null;

  @Prop({ type: Date, default: null })
  paidAt?: Date | null;

  @Prop({ type: String, default: null })
  paymentReference?: string | null;

  @Prop({ type: String, default: null })
  reversalReason?: string | null;

  @Prop({ type: Date, default: null })
  reversedAt?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const HrCommissionSchema = SchemaFactory.createForClass(HrCommission);
HrCommissionSchema.index({ hrId: 1, status: 1, createdAt: -1 });
HrCommissionSchema.index({ status: 1, createdAt: -1 });
applyPublicIdTransform(HrCommissionSchema);
