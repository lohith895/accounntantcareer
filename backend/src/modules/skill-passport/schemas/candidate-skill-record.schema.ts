import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type CandidateSkillRecordDocument = HydratedDocument<CandidateSkillRecord>;

@Schema({ collection: 'candidate_skill_records', timestamps: true })
export class CandidateSkillRecord {
  @Prop({ type: Types.ObjectId, ref: 'ApplicantProfile', required: true })
  applicantId!: Types.ObjectId;

  @Prop({ required: true })
  category!: string;

  @Prop({ required: true })
  score!: number;

  @Prop({ required: true })
  maxScore!: number;

  @Prop({ required: true })
  percentage!: number;

  @Prop({ required: true })
  testVersion!: number;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  evaluatorId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, default: null })
  aiReportId?: Types.ObjectId | null;

  @Prop({ required: true })
  attemptNo!: number;

  @Prop({ required: true, enum: ['VERIFIED', 'PENDING'], default: 'VERIFIED' })
  verifiedStatus!: 'VERIFIED' | 'PENDING';

  @Prop({ type: Date, required: true })
  assessedAt!: Date;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CandidateSkillRecordSchema =
  SchemaFactory.createForClass(CandidateSkillRecord);
CandidateSkillRecordSchema.index({ applicantId: 1, category: 1, assessedAt: -1 });
applyPublicIdTransform(CandidateSkillRecordSchema);
