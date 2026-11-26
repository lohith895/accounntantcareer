import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type StepwayReferralDocument = HydratedDocument<StepwayReferral>;

@Schema({ collection: 'training_referrals', timestamps: true })
export class StepwayReferral {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  track!: string;

  @Prop({ type: String, default: null })
  notes?: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const StepwayReferralSchema =
  SchemaFactory.createForClass(StepwayReferral);
applyPublicIdTransform(StepwayReferralSchema);
