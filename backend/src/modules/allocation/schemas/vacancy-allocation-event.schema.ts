import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type VacancyAllocationEventDocument = HydratedDocument<VacancyAllocationEvent>;

@Schema({
  collection: 'vacancy_allocation_events',
  timestamps: { createdAt: true, updatedAt: false },
})
export class VacancyAllocationEvent {
  @Prop({ type: Types.ObjectId, ref: 'Vacancy', required: true })
  vacancyId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'VacancyAssignment', default: null })
  assignmentId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'HrProfile', default: null })
  hrId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  actorId?: Types.ObjectId | null;

  @Prop({ type: String, default: 'SYSTEM' })
  actorRole!: string;

  @Prop({ required: true })
  type!: string;

  @Prop({ type: String, default: null })
  progressType?: string | null;

  @Prop({ type: String, default: null })
  note?: string | null;

  @Prop({ type: Object, default: null })
  inputs?: Record<string, unknown> | null;

  createdAt!: Date;
}

export const VacancyAllocationEventSchema = SchemaFactory.createForClass(
  VacancyAllocationEvent,
);
VacancyAllocationEventSchema.index({ vacancyId: 1, createdAt: -1 });
applyPublicIdTransform(VacancyAllocationEventSchema);
