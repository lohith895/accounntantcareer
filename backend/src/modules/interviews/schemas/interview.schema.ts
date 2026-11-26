import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type InterviewDocument = HydratedDocument<Interview>;

export type InterviewRoundType =
  | 'HR_SCREENING'
  | 'PRACTICAL_TEST'
  | 'EMPLOYER_ROUND'
  | 'FINAL';

export type InterviewStatus =
  | 'SCHEDULED'
  | 'RESCHEDULED'
  | 'COMPLETED'
  | 'CANCELLED';

@Schema({ collection: 'interviews', timestamps: true })
export class Interview {
  @Prop({ type: Types.ObjectId, ref: 'Application', required: true })
  applicationId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Vacancy', required: true })
  vacancyId!: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['HR_SCREENING', 'PRACTICAL_TEST', 'EMPLOYER_ROUND', 'FINAL'],
  })
  roundType!: InterviewRoundType;

  @Prop({ type: Date, required: true })
  scheduledAt!: Date;

  @Prop({ type: String, default: null })
  meetingLink?: string | null;

  @Prop({ type: String, default: null })
  location?: string | null;

  @Prop({ required: true, unique: true })
  roomName!: string;

  @Prop({
    type: [
      {
        userId: { type: Types.ObjectId, ref: 'User', required: true },
        role: { type: String, required: true },
        attended: { type: Boolean, default: false },
      },
    ],
    required: true,
  })
  participants!: Array<{
    userId: Types.ObjectId;
    role: string;
    attended: boolean;
  }>;

  @Prop({
    type: [
      {
        userId: { type: Types.ObjectId, ref: 'User', required: true },
        at: { type: Date, required: true },
        ip: { type: String, default: null },
        textVersion: { type: String, required: true },
      },
    ],
    default: [],
  })
  consent!: Array<{
    userId: Types.ObjectId;
    at: Date;
    ip?: string | null;
    textVersion: string;
  }>;

  @Prop({ type: String, default: null })
  notes?: string | null;

  @Prop({
    type: [
      {
        userId: { type: Types.ObjectId, ref: 'User', required: true },
        role: { type: String, required: true },
        rating: { type: Number, required: true },
        comment: { type: String, required: true },
        at: { type: Date, required: true },
      },
    ],
    default: [],
  })
  feedback!: Array<{
    userId: Types.ObjectId;
    role: string;
    rating: number;
    comment: string;
    at: Date;
  }>;

  @Prop({
    required: true,
    enum: ['SCHEDULED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED'],
    default: 'SCHEDULED',
  })
  status!: InterviewStatus;

  @Prop({
    type: [
      {
        speakerRole: { type: String, required: true },
        text: { type: String, required: true },
        at: { type: Date, required: true },
      },
    ],
    default: [],
  })
  transcript!: Array<{
    speakerRole: string;
    text: string;
    at: Date;
  }>;

  @Prop({
    type: [
      {
        type: { type: String, required: true },
        detail: { type: String, default: null },
        at: { type: Date, required: true },
      },
    ],
    default: [],
  })
  proctoringEvents!: Array<{
    type: string;
    detail?: string | null;
    at: Date;
  }>;

  @Prop({ type: Object, default: null })
  aiInterviewReport?: Record<string, unknown> | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const InterviewSchema = SchemaFactory.createForClass(Interview);
InterviewSchema.index({ applicationId: 1, scheduledAt: -1 });
applyPublicIdTransform(InterviewSchema);
