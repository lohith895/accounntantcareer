import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type InterviewRecordingDocument = HydratedDocument<InterviewRecording>;

@Schema({ collection: 'interview_recordings', timestamps: true })
export class InterviewRecording {
  @Prop({ type: Types.ObjectId, ref: 'Interview', required: true })
  interviewId!: Types.ObjectId;

  @Prop({ required: true, unique: true })
  egressId!: string;

  @Prop({ required: true })
  objectKey!: string;

  @Prop({ type: String, default: null })
  checksum?: string | null;

  @Prop({ required: true, default: 0 })
  sizeBytes!: number;

  @Prop({ type: Date, required: true })
  retentionUntil!: Date;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const InterviewRecordingSchema =
  SchemaFactory.createForClass(InterviewRecording);
InterviewRecordingSchema.index({ interviewId: 1 });
InterviewRecordingSchema.index({ retentionUntil: 1, deletedAt: 1 });
applyPublicIdTransform(InterviewRecordingSchema);
