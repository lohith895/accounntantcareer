import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type AiEvaluationDocument = HydratedDocument<AiEvaluation>;

@Schema({ collection: 'ai_evaluation_reports', timestamps: true })
export class AiEvaluation {
  @Prop({ type: Types.ObjectId, ref: 'AssessmentAttempt', required: true })
  attemptId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'ApplicantProfile', required: true })
  applicantId!: Types.ObjectId;

  @Prop({ required: true })
  provider!: string;

  @Prop({ required: true })
  modelTag!: string;

  @Prop({ required: true, default: 'v1' })
  promptVersion!: string;

  @Prop({ required: true, default: 'v1' })
  schemaVersion!: string;

  @Prop({ required: true })
  latencyMs!: number;

  @Prop({
    required: true,
    enum: ['PENDING_REVIEW', 'APPROVED', 'REJECTED', 'FAILED'],
    default: 'PENDING_REVIEW',
  })
  status!: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'FAILED';

  @Prop({ type: Object, default: {} })
  report!: Record<string, unknown>;

  @Prop({ type: String, default: null })
  errorMessage?: string | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  reviewedByUserId?: Types.ObjectId | null;

  @Prop({ type: Object, default: null })
  reviewEdits?: Record<string, unknown> | null;

  @Prop({ type: Date, default: null })
  reviewedAt?: Date | null;

  @Prop({ type: String, default: null })
  clarificationRequest?: string | null;

  @Prop({ type: String, enum: ['CLARIFICATION', 'RETAKE'], default: null })
  clarificationType?: 'CLARIFICATION' | 'RETAKE' | null;

  @Prop({ type: Date, default: null })
  clarificationRequestedAt?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const AiEvaluationSchema = SchemaFactory.createForClass(AiEvaluation);
AiEvaluationSchema.index({ attemptId: 1, createdAt: -1 });
applyPublicIdTransform(AiEvaluationSchema);
