import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type ApplicationDocument = HydratedDocument<Application>;

export enum ApplicationStatus {
  APPLIED = 'APPLIED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  HR_SCREENING = 'HR_SCREENING',
  ASSESSMENT_PENDING = 'ASSESSMENT_PENDING',
  INTERVIEW_SCHEDULED = 'INTERVIEW_SCHEDULED',
  INTERVIEW_COMPLETED = 'INTERVIEW_COMPLETED',
  EMPLOYER_SHORTLISTED = 'EMPLOYER_SHORTLISTED',
  FINAL_INTERVIEW = 'FINAL_INTERVIEW',
  SELECTED = 'SELECTED',
  OFFER_RELEASED = 'OFFER_RELEASED',
  JOINED = 'JOINED',
  NOT_SELECTED = 'NOT_SELECTED',
  WITHDRAWN = 'WITHDRAWN',
}

@Schema({ collection: 'applications', timestamps: true })
export class Application {
  @Prop({ required: true, unique: true })
  applicationNumber!: string;

  @Prop({ type: Types.ObjectId, ref: 'Vacancy', required: true })
  vacancyId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'ApplicantProfile', required: true })
  applicantId!: Types.ObjectId;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({
    required: true,
    enum: Object.values(ApplicationStatus),
    default: ApplicationStatus.APPLIED,
  })
  currentStatus!: ApplicationStatus;

  @Prop({
    type: {
      outcome: { type: String, enum: ['PASS', 'HOLD', 'REJECT'], required: true },
      notes: { type: String, required: true },
      skillsVerified: { type: [String], default: [] },
      screenedByHrId: { type: Types.ObjectId, ref: 'HrProfile', required: true },
      screenedAt: { type: Date, required: true },
    },
    default: null,
  })
  screening?: {
    outcome: 'PASS' | 'HOLD' | 'REJECT';
    notes: string;
    skillsVerified: string[];
    screenedByHrId: Types.ObjectId;
    screenedAt: Date;
  } | null;

  @Prop({ type: Date, default: null })
  sharedWithEmployerAt?: Date | null;

  @Prop({
    type: [
      {
        rating: { type: Number, required: true },
        comment: { type: String, required: true },
        actorId: { type: Types.ObjectId, ref: 'User', required: true },
        createdAt: { type: Date, required: true },
      },
    ],
    default: [],
  })
  employerFeedback!: Array<{
    rating: number;
    comment: string;
    actorId: Types.ObjectId;
    createdAt: Date;
  }>;

  @Prop({ type: Date, required: true })
  appliedAt!: Date;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ApplicationSchema = SchemaFactory.createForClass(Application);
ApplicationSchema.index(
  { applicantId: 1, vacancyId: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
);
ApplicationSchema.index({ vacancyId: 1, currentStatus: 1 });
applyPublicIdTransform(ApplicationSchema);
