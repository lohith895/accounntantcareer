import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type VacancyAssignmentDocument = HydratedDocument<VacancyAssignment>;

export type AssignmentSource = 'SELF_CLAIM' | 'FAIR_QUEUE' | 'ADMIN_TRANSFER';
export type AssignmentState =
  | 'PROVISIONAL'
  | 'ACTIVE'
  | 'RELEASED'
  | 'REASSIGNED'
  | 'COMPLETED';

@Schema({ collection: 'vacancy_assignments', timestamps: true })
export class VacancyAssignment {
  @Prop({ type: Types.ObjectId, ref: 'Vacancy', required: true })
  vacancyId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'HrProfile', required: true })
  hrId!: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['SELF_CLAIM', 'FAIR_QUEUE', 'ADMIN_TRANSFER'],
  })
  source!: AssignmentSource;

  @Prop({
    required: true,
    enum: ['PROVISIONAL', 'ACTIVE', 'RELEASED', 'REASSIGNED', 'COMPLETED'],
    default: 'PROVISIONAL',
  })
  state!: AssignmentState;

  @Prop({ required: true, default: true })
  isLive!: boolean;

  @Prop({ type: Date, required: true })
  claimedAt!: Date;

  @Prop({ type: Date, default: null })
  confirmedAt?: Date | null;

  @Prop({ type: Date, required: true })
  lastProgressAt!: Date;

  @Prop({ type: Date, default: null })
  releasedAt?: Date | null;

  @Prop({ type: Date, default: null })
  reassignedAt?: Date | null;

  @Prop({ type: String, default: null })
  reassignmentReason?: string | null;

  @Prop({ default: 0 })
  inactivityReminderCount!: number;

  @Prop({ default: false })
  inactivityWarningRaised!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const VacancyAssignmentSchema = SchemaFactory.createForClass(VacancyAssignment);
VacancyAssignmentSchema.index(
  { vacancyId: 1 },
  { unique: true, partialFilterExpression: { isLive: true } },
);
VacancyAssignmentSchema.index({ hrId: 1, isLive: 1 });
applyPublicIdTransform(VacancyAssignmentSchema);
