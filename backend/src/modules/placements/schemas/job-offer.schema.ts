import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type JobOfferDocument = HydratedDocument<JobOffer>;

@Schema({ collection: 'job_offers', timestamps: true })
export class JobOffer {
  @Prop({ type: Types.ObjectId, ref: 'Application', required: true })
  applicationId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Vacancy', required: true })
  vacancyId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'ApplicantProfile', required: true })
  applicantId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Employer', required: true })
  employerId!: Types.ObjectId;

  @Prop({ required: true })
  offeredCtcLPA!: number;

  @Prop({ required: true })
  offeredSalaryMonthly!: number;

  @Prop({ type: Date, required: true })
  dateOfJoining!: Date;

  @Prop({
    required: true,
    enum: ['RELEASED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN'],
    default: 'RELEASED',
  })
  status!: 'RELEASED' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN';

  @Prop({ type: Date, default: null })
  respondedAt?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const JobOfferSchema = SchemaFactory.createForClass(JobOffer);
JobOfferSchema.index({ applicationId: 1, status: 1 });
JobOfferSchema.index({ applicantId: 1, createdAt: -1 });
applyPublicIdTransform(JobOfferSchema);
