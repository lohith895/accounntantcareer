import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type AssessmentAttemptDocument = HydratedDocument<AssessmentAttempt>;

@Schema({ collection: 'assessment_attempts', timestamps: true })
export class AssessmentAttempt {
  @Prop({ type: Types.ObjectId, ref: 'ApplicantProfile', required: true })
  applicantId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'AssessmentTemplate', required: true })
  templateId!: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'AssessmentTemplateVersion',
    required: true,
  })
  versionId!: Types.ObjectId;

  @Prop({ required: true })
  categoryCode!: string;

  @Prop({ required: true })
  attemptNo!: number;

  @Prop({ required: true })
  seed!: number;

  @Prop({ type: [String], required: true })
  selectedQuestionIds!: string[];

  @Prop({
    type: [
      {
        questionId: { type: String, required: true },
        value: { type: Object, default: null },
        fileKey: { type: String, default: null },
        savedAt: { type: Date, required: true },
      },
    ],
    default: [],
  })
  answers!: Array<{
    questionId: string;
    value: unknown;
    fileKey?: string | null;
    savedAt: Date;
  }>;

  @Prop({ type: Date, required: true })
  startedAt!: Date;

  @Prop({ type: Date, required: true })
  deadlineAt!: Date;

  @Prop({ type: Date, default: null })
  submittedAt?: Date | null;

  @Prop({
    required: true,
    enum: ['IN_PROGRESS', 'SUBMITTED', 'GRADED', 'AUTO_SUBMITTED'],
    default: 'IN_PROGRESS',
  })
  status!: 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED' | 'AUTO_SUBMITTED';

  @Prop({ default: 0 })
  objectiveScore!: number;

  @Prop({ default: 0 })
  manualScore!: number;

  @Prop({ default: 0 })
  totalScore!: number;

  @Prop({ default: 0 })
  maxScore!: number;

  @Prop({ default: 0 })
  percentage!: number;

  @Prop({ default: false })
  passed!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const AssessmentAttemptSchema =
  SchemaFactory.createForClass(AssessmentAttempt);
AssessmentAttemptSchema.index(
  { applicantId: 1, templateId: 1, attemptNo: 1 },
  { unique: true },
);
applyPublicIdTransform(AssessmentAttemptSchema);
