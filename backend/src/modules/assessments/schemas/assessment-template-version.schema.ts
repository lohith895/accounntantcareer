import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type AssessmentTemplateVersionDocument =
  HydratedDocument<AssessmentTemplateVersion>;

export type QuestionType =
  | 'MCQ'
  | 'MULTI_SELECT'
  | 'TRUE_FALSE'
  | 'NUMERICAL'
  | 'WRITTEN'
  | 'PRACTICAL'
  | 'FILE_UPLOAD';

export interface FrozenQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
  answerKey?: string | string[] | number | boolean;
  tolerance?: number;
  maxMarks: number;
  rubric?: string;
  modelAnswer?: string;
}

@Schema({ collection: 'assessment_template_versions', timestamps: true })
export class AssessmentTemplateVersion {
  @Prop({ type: Types.ObjectId, ref: 'AssessmentTemplate', required: true })
  templateId!: Types.ObjectId;

  @Prop({ required: true })
  version!: number;

  @Prop({ type: Array, required: true })
  questions!: FrozenQuestion[];

  @Prop({ required: true, default: 30 })
  durationMinutes!: number;

  @Prop({ required: true, default: 0 })
  negativeMarking!: number;

  @Prop({ required: true, default: 10 })
  randomCount!: number;

  @Prop({ required: true, default: 60 })
  passPercent!: number;

  @Prop({
    type: {
      maxAttempts: { type: Number, default: 3 },
      cooldownHours: { type: Number, default: 24 },
    },
    default: { maxAttempts: 3, cooldownHours: 24 },
  })
  retakePolicy!: {
    maxAttempts: number;
    cooldownHours: number;
  };

  createdAt!: Date;
  updatedAt!: Date;
}

export const AssessmentTemplateVersionSchema = SchemaFactory.createForClass(
  AssessmentTemplateVersion,
);
AssessmentTemplateVersionSchema.index({ templateId: 1, version: 1 }, { unique: true });
applyPublicIdTransform(AssessmentTemplateVersionSchema);
