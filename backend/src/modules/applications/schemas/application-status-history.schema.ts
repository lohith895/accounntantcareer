import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type ApplicationStatusHistoryDocument =
  HydratedDocument<ApplicationStatusHistory>;

@Schema({ collection: 'application_status_history', timestamps: false })
export class ApplicationStatusHistory {
  @Prop({ type: Types.ObjectId, ref: 'Application', required: true })
  applicationId!: Types.ObjectId;

  @Prop({ required: true })
  from!: string;

  @Prop({ required: true })
  to!: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  actorId!: Types.ObjectId;

  @Prop({ required: true })
  role!: string;

  @Prop({ type: String, default: null })
  comment?: string | null;

  @Prop({ type: Date, required: true })
  at!: Date;
}

export const ApplicationStatusHistorySchema = SchemaFactory.createForClass(
  ApplicationStatusHistory,
);
ApplicationStatusHistorySchema.index({ applicationId: 1, at: -1 });
applyPublicIdTransform(ApplicationStatusHistorySchema);
