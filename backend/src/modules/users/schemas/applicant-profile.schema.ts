import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type ApplicantProfileDocument = HydratedDocument<ApplicantProfile>;

@Schema({ collection: 'applicant_profiles', timestamps: true })
export class ApplicantProfile {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  fullName!: string;

  @Prop({ required: true })
  mobileNumber!: string;

  @Prop({ required: true, lowercase: true })
  email!: string;

  @Prop({ default: 'Andhra Pradesh' })
  currentState!: string;

  @Prop({ default: 'Visakhapatnam' })
  currentDistrict!: string;

  @Prop({ default: 'Visakhapatnam' })
  currentCity!: string;

  @Prop({ type: [String], default: ['Visakhapatnam', 'NTR (Vijayawada)', 'Hyderabad'] })
  preferredDistricts!: string[];

  @Prop({ enum: ['FULL_TIME', 'PART_TIME', 'CONTRACT'], default: 'FULL_TIME' })
  preferredJobType!: string;

  @Prop({ default: 0 })
  totalExperienceYears!: number;

  @Prop({ type: Number, default: null })
  currentSalary?: number | null;

  @Prop({ type: Number, default: 3.5 })
  expectedSalary?: number | null;

  @Prop({ default: 'B.Com (General)' })
  highestQualification!: string;

  @Prop({ type: Number, default: null })
  graduationYear?: number | null;

  @Prop({ type: String, default: null })
  collegeUniversity?: string | null;

  @Prop({ type: String, default: null })
  resumeUrl?: string | null;

  @Prop({
    type: [
      {
        degree: { type: String, required: true },
        institution: { type: String, required: true },
        year: { type: Number, required: true },
        grade: { type: String, default: null },
      },
    ],
    default: [],
  })
  education!: Array<{
    degree: string;
    institution: string;
    year: number;
    grade?: string | null;
  }>;

  @Prop({
    type: [
      {
        companyName: { type: String, required: true },
        roleTitle: { type: String, required: true },
        startDate: { type: String, required: true },
        endDate: { type: String, default: null },
        isCurrent: { type: Boolean, default: false },
        responsibilities: { type: String, default: null },
      },
    ],
    default: [],
  })
  experience!: Array<{
    companyName: string;
    roleTitle: string;
    startDate: string;
    endDate?: string | null;
    isCurrent: boolean;
    responsibilities?: string | null;
  }>;

  @Prop({ type: [String], default: [] })
  skills!: string[];

  @Prop({
    type: [
      {
        key: { type: String, required: true },
        fileName: { type: String, required: true },
        contentType: { type: String, required: true },
        sizeBytes: { type: Number, required: true },
        uploadedAt: { type: Date, default: () => new Date() },
      },
    ],
    default: [],
  })
  resumes!: Array<{
    key: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    uploadedAt: Date;
  }>;

  @Prop({ default: 'BEGINNER' })
  tallyPrimeLevel!: string;

  @Prop({ default: 'BEGINNER' })
  gstKnowledgeLevel!: string;

  @Prop({ default: 'BEGINNER' })
  tdsKnowledgeLevel!: string;

  @Prop({ default: 'BEGINNER' })
  incomeTaxLevel!: string;

  @Prop({ default: 'INTERMEDIATE' })
  excelLevel!: string;

  @Prop({ default: 'BEGINNER' })
  finalisationLevel!: string;

  @Prop({ default: 'NONE' })
  erpMisLevel!: string;

  @Prop({ default: false })
  isEntitled!: boolean;

  @Prop({ type: Date, default: null })
  entitlementPaidAt?: Date | null;

  @Prop({ type: Date, default: null })
  entitlementValidUntil?: Date | null;

  @Prop({ default: false })
  isPlaced!: boolean;

  @Prop({ type: Date, default: null })
  dateOfJoining?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ApplicantProfileSchema = SchemaFactory.createForClass(ApplicantProfile);
applyPublicIdTransform(ApplicantProfileSchema);
