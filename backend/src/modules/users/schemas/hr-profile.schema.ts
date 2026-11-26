import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type HrProfileDocument = HydratedDocument<HrProfile>;

@Schema({ collection: 'hr_profiles', timestamps: true })
export class HrProfile {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  fullName!: string;

  @Prop({ required: true })
  mobileNumber!: string;

  @Prop({ required: true, lowercase: true })
  email!: string;

  @Prop({ default: 0 })
  totalRecruitmentExpYears!: number;

  @Prop({ default: 0 })
  accountingHiringExpYears!: number;

  @Prop({ default: 'FREELANCE' })
  currentEmploymentStatus!: string;

  @Prop({ default: 'FULL_TIME' })
  workingHoursAvailability!: string;

  @Prop({ default: 'Telugu, English' })
  languagesSpoken!: string;

  @Prop({ type: String, default: null })
  idProofType?: string | null;

  @Prop({ type: String, default: null })
  idProofKey?: string | null;

  @Prop({ type: String, default: null })
  idProofFileName?: string | null;

  @Prop({ type: String, default: null })
  bankAccountName?: string | null;

  @Prop({ type: String, default: null })
  bankAccountNumberEnc?: string | null;

  @Prop({ type: String, default: null })
  bankAccountNumberLast4?: string | null;

  @Prop({ type: String, default: null })
  bankIfsc?: string | null;

  @Prop({ type: String, default: null })
  panNumberEnc?: string | null;

  @Prop({ type: String, default: null })
  panNumberLast4?: string | null;

  @Prop({ enum: ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'], default: 'PENDING' })
  approvalStatus!: string;

  @Prop({ type: Date, default: null })
  approvedAt?: Date | null;

  @Prop({ type: Date, default: null })
  lastVacancyAcceptedAt?: Date | null;

  @Prop({ type: Date, default: null })
  lastSelfClaimAt?: Date | null;

  @Prop({ default: true })
  isAvailableNow!: boolean;

  @Prop({ type: [Types.ObjectId], default: [] })
  barredEmployerIds!: Types.ObjectId[];

  @Prop({ type: [Types.ObjectId], default: [] })
  barredVacancyIds!: Types.ObjectId[];

  @Prop({ default: 0.5 })
  responsivenessScore!: number;

  @Prop({ default: 0.5 })
  slaComplianceScore!: number;

  @Prop({ default: 0.5 })
  feedbackScore!: number;

  @Prop({ default: 0.5 })
  completionScore!: number;

  @Prop({ default: 0.5 })
  qualityScore!: number;

  @Prop({ default: 0 })
  activeVacanciesCount!: number;

  @Prop({ default: 0 })
  totalPlacements!: number;

  @Prop({ default: 5.0 })
  rating!: number;

  createdAt!: Date;
  updatedAt!: Date;
}

export const HrProfileSchema = SchemaFactory.createForClass(HrProfile);
applyPublicIdTransform(HrProfileSchema);
