import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type EmployerDocument = HydratedDocument<Employer>;

@Schema({ collection: 'employers', timestamps: true })
export class Employer {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  organizationName!: string;

  @Prop({ type: String, default: null })
  tradeName?: string | null;

  @Prop({ default: 'Manufacturing & Production' })
  industry!: string;

  @Prop({ default: 'Private Limited' })
  businessType!: string;

  @Prop({ default: 'Andhra Pradesh' })
  state!: string;

  @Prop({ default: 'Visakhapatnam' })
  district!: string;

  @Prop({ default: 'Autonagar' })
  cityArea!: string;

  @Prop({ default: 'Plot No. 12, Industrial Estate' })
  officeAddress!: string;

  @Prop({ required: true })
  contactPerson!: string;

  @Prop({ required: true })
  contactPhone!: string;

  @Prop({ required: true, lowercase: true })
  contactEmail!: string;

  @Prop({ type: String, default: null })
  gstNumber?: string | null;

  @Prop({ default: false })
  isVerified!: boolean;

  @Prop({ enum: ['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED'], default: 'PENDING' })
  verificationStatus!: string;

  @Prop({
    type: [
      {
        key: { type: String, required: true },
        fileName: { type: String, required: true },
        contentType: { type: String, required: true },
        documentType: { type: String, default: 'GENERAL' },
        uploadedAt: { type: Date, default: () => new Date() },
      },
    ],
    default: [],
  })
  documents!: Array<{
    key: string;
    fileName: string;
    contentType: string;
    documentType: string;
    uploadedAt: Date;
  }>;

  createdAt!: Date;
  updatedAt!: Date;
}

export const EmployerSchema = SchemaFactory.createForClass(Employer);
applyPublicIdTransform(EmployerSchema);
