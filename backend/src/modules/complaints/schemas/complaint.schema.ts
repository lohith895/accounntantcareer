import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type ComplaintDocument = HydratedDocument<Complaint>;

@Schema({ collection: 'complaints', timestamps: true })
export class Complaint {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  role!: string;

  @Prop({ required: true })
  subject!: string;

  @Prop({ required: true })
  description!: string;

  @Prop({ enum: ['OPEN', 'RESOLVED', 'DISMISSED'], default: 'OPEN' })
  status!: 'OPEN' | 'RESOLVED' | 'DISMISSED';

  @Prop({ type: String, default: null })
  resolutionNotes?: string | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  resolvedByUserId?: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  resolvedAt?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ComplaintSchema = SchemaFactory.createForClass(Complaint);
ComplaintSchema.index({ userId: 1, createdAt: -1 });
ComplaintSchema.index({ status: 1, createdAt: -1 });
applyPublicIdTransform(ComplaintSchema);
