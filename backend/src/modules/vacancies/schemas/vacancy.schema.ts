import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type VacancyDocument = HydratedDocument<Vacancy>;

export enum VacancyStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  APPROVED = 'APPROVED',
  PUBLISHED = 'PUBLISHED',
  ASSIGNED = 'ASSIGNED',
  FILLED = 'FILLED',
  CLOSED = 'CLOSED',
  ON_HOLD = 'ON_HOLD',
  REJECTED = 'REJECTED',
  EXPIRED = 'EXPIRED',
}

@Schema({ collection: 'vacancies', timestamps: true })
export class Vacancy {
  @Prop({ required: true, unique: true })
  publicRef!: string;

  @Prop({ type: Types.ObjectId, ref: 'Employer', required: true })
  employerId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'HrProfile', default: null })
  assignedHrId?: Types.ObjectId | null;

  @Prop({ required: true, trim: true })
  jobTitle!: string;

  @Prop({ required: true, trim: true })
  category!: string;

  @Prop({ required: true, trim: true })
  state!: string;

  @Prop({ required: true, trim: true })
  district!: string;

  @Prop({ required: true, trim: true })
  cityArea!: string;

  @Prop({ default: 1 })
  vacanciesCount!: number;

  @Prop({ required: true })
  salaryMinLPA!: number;

  @Prop({ required: true })
  salaryMaxLPA!: number;

  @Prop({ enum: ['ANNUAL', 'MONTHLY'], default: 'ANNUAL' })
  salaryPeriod!: string;

  @Prop({ default: 0 })
  minExperienceYears!: number;

  @Prop({ default: 10 })
  maxExperienceYears!: number;

  @Prop({ required: true })
  requiredQualification!: string;

  @Prop({ type: [String], default: [] })
  accountingSkills!: string[];

  @Prop({ type: [String], default: [] })
  softwareRequirements!: string[];

  @Prop({ required: true })
  rawDescription!: string;

  @Prop({ type: String, default: null })
  enhancedAiDescription?: string | null;

  @Prop({ type: [String], default: [] })
  responsibilities!: string[];

  @Prop({ default: '9:30 AM - 6:30 PM' })
  workingHours!: string;

  @Prop({ default: 'Sunday' })
  weeklyHolidays!: string;

  @Prop({ enum: ['FULL_TIME', 'PART_TIME', 'CONTRACT'], default: 'FULL_TIME' })
  employmentType!: string;

  @Prop({ enum: ['IMMEDIATE', '15_DAYS', '30_DAYS'], default: 'IMMEDIATE' })
  joiningRequirement!: string;

  @Prop({
    required: true,
    enum: Object.values(VacancyStatus),
    default: VacancyStatus.DRAFT,
  })
  status!: VacancyStatus;

  @Prop({ default: true })
  isAnonymousPublic!: boolean;

  @Prop({ type: Date, default: null })
  publishedAt?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const VacancySchema = SchemaFactory.createForClass(Vacancy);
VacancySchema.index({ status: 1, district: 1 });
VacancySchema.index({ status: 1, publishedAt: -1 });
VacancySchema.index({ employerId: 1, createdAt: -1 });
VacancySchema.index({ state: 1, district: 1, category: 1 });
applyPublicIdTransform(VacancySchema);
