import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type VacancyHistoryDocument = HydratedDocument<VacancyHistory>;

@Schema({ collection: 'vacancy_history', timestamps: { createdAt: true, updatedAt: false } })
export class VacancyHistory {
  @Prop({ type: Types.ObjectId, ref: 'Vacancy', required: true })
  vacancyId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  actorId!: Types.ObjectId;

  @Prop({ required: true })
  actorRole!: string;

  @Prop({ required: true })
  fromStatus!: string;

  @Prop({ required: true })
  toStatus!: string;

  @Prop({ type: String, default: null })
  comment?: string | null;

  createdAt!: Date;
}

export const VacancyHistorySchema = SchemaFactory.createForClass(VacancyHistory);
VacancyHistorySchema.index({ vacancyId: 1, createdAt: -1 });
applyPublicIdTransform(VacancyHistorySchema);
