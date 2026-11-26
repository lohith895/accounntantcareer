import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type AllocationOfferDocument = HydratedDocument<AllocationOffer>;

@Schema({ collection: 'allocation_offers', timestamps: true })
export class AllocationOffer {
  @Prop({ type: Types.ObjectId, ref: 'Vacancy', required: true })
  vacancyId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'HrProfile', required: true })
  hrId!: Types.ObjectId;

  @Prop({ required: true, default: 1 })
  round!: number;

  @Prop({ required: true })
  score!: number;

  @Prop({ type: Object, required: true })
  scoreInputs!: Record<string, unknown>;

  @Prop({
    required: true,
    enum: ['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED'],
    default: 'PENDING',
  })
  status!: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';

  @Prop({ type: Date, required: true })
  offeredAt!: Date;

  @Prop({ type: Date, required: true })
  expiresAt!: Date;

  @Prop({ type: Date, default: null })
  respondedAt?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const AllocationOfferSchema = SchemaFactory.createForClass(AllocationOffer);
AllocationOfferSchema.index({ vacancyId: 1, status: 1 });
AllocationOfferSchema.index({ hrId: 1, status: 1 });
applyPublicIdTransform(AllocationOfferSchema);
