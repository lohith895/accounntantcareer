import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type PlacementDisputeDocument = HydratedDocument<PlacementDispute>;

@Schema({ collection: 'placement_disputes', timestamps: true })
export class PlacementDispute {
  @Prop({ type: Types.ObjectId, ref: 'CandidatePlacement', required: true })
  placementId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  raisedByUserId!: Types.ObjectId;

  @Prop({ required: true })
  raisedByRole!: string;

  @Prop({ required: true })
  reason!: string;

  @Prop({ enum: ['OPEN', 'RESOLVED', 'DISMISSED'], default: 'OPEN' })
  status!: 'OPEN' | 'RESOLVED' | 'DISMISSED';

  createdAt!: Date;
  updatedAt!: Date;
}

export const PlacementDisputeSchema =
  SchemaFactory.createForClass(PlacementDispute);
PlacementDisputeSchema.index({ placementId: 1, createdAt: -1 });
applyPublicIdTransform(PlacementDisputeSchema);
