import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type CandidatePlacementDocument = HydratedDocument<CandidatePlacement>;

export type PlacementStatus =
  | 'JOINING_PENDING'
  | 'IN_COOLING_PERIOD'
  | 'VERIFIED_SUCCESSFUL'
  | 'CANDIDATE_DROPOUT';

@Schema({ collection: 'candidate_placements', timestamps: true })
export class CandidatePlacement {
  @Prop({ type: Types.ObjectId, ref: 'Application', required: true, unique: true })
  applicationId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Vacancy', required: true })
  vacancyId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'ApplicantProfile', required: true })
  applicantId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Employer', required: true })
  employerId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'HrProfile', default: null })
  hrId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'JobOffer', required: true })
  offerId!: Types.ObjectId;

  @Prop({ required: true })
  offeredCtcLPA!: number;

  @Prop({ required: true })
  offeredSalaryMonthly!: number;

  @Prop({ type: Date, required: true })
  dateOfJoining!: Date;

  @Prop({ default: false })
  candidateJoiningConfirmed!: boolean;

  @Prop({ type: Date, default: null })
  candidateConfirmedAt?: Date | null;

  @Prop({ default: false })
  employerJoiningConfirmed!: boolean;

  @Prop({ type: Date, default: null })
  employerConfirmedAt?: Date | null;

  @Prop({ type: Date, default: null })
  coolingWindowEndDate?: Date | null;

  @Prop({
    required: true,
    enum: [
      'JOINING_PENDING',
      'IN_COOLING_PERIOD',
      'VERIFIED_SUCCESSFUL',
      'CANDIDATE_DROPOUT',
    ],
    default: 'JOINING_PENDING',
  })
  status!: PlacementStatus;

  @Prop({ default: false })
  disputed!: boolean;

  @Prop({ type: String, default: null })
  disputeReason?: string | null;

  @Prop({ type: Date, default: null })
  disputedAt?: Date | null;

  @Prop({ type: Date, default: null })
  flaggedForAdminAt?: Date | null;

  @Prop({ type: String, default: null })
  verificationNotes?: string | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  verifiedByUserId?: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  verifiedAt?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CandidatePlacementSchema =
  SchemaFactory.createForClass(CandidatePlacement);
CandidatePlacementSchema.index({ status: 1, coolingWindowEndDate: 1 });
CandidatePlacementSchema.index({ hrId: 1, status: 1 });
applyPublicIdTransform(CandidatePlacementSchema);
