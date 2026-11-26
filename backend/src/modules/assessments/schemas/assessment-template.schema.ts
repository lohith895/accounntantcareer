import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type AssessmentTemplateDocument = HydratedDocument<AssessmentTemplate>;

@Schema({ collection: 'assessment_templates', timestamps: true })
export class AssessmentTemplate {
  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  categoryCode!: string;

  @Prop({ type: String, default: null })
  description?: string | null;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ default: 0 })
  latestVersion!: number;

  createdAt!: Date;
  updatedAt!: Date;
}

export const AssessmentTemplateSchema =
  SchemaFactory.createForClass(AssessmentTemplate);
applyPublicIdTransform(AssessmentTemplateSchema);
