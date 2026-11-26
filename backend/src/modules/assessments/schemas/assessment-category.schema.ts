import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type AssessmentCategoryDocument = HydratedDocument<AssessmentCategory>;

@Schema({ collection: 'assessment_categories', timestamps: true })
export class AssessmentCategory {
  @Prop({ required: true, unique: true })
  code!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ type: String, default: null })
  description?: string | null;

  @Prop({ default: true })
  isActive!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const AssessmentCategorySchema =
  SchemaFactory.createForClass(AssessmentCategory);
applyPublicIdTransform(AssessmentCategorySchema);
