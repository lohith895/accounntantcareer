import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type EmployerContactDocument = HydratedDocument<EmployerContact>;

@Schema({ collection: 'employer_contacts', timestamps: true })
export class EmployerContact {
  @Prop({ type: Types.ObjectId, ref: 'Employer', required: true, unique: true })
  employerId!: Types.ObjectId;

  @Prop({ required: true })
  officeAddress!: string;

  @Prop({ required: true })
  contactPerson!: string;

  @Prop({ required: true })
  contactPhone!: string;

  @Prop({ required: true, lowercase: true })
  contactEmail!: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export const EmployerContactSchema = SchemaFactory.createForClass(EmployerContact);
applyPublicIdTransform(EmployerContactSchema);
