import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type ApplicantEntitlementDocument = HydratedDocument<ApplicantEntitlement>;

@Schema({ collection: 'applicant_entitlements', timestamps: true })
export class ApplicantEntitlement {
  @Prop({ type: Types.ObjectId, ref: 'ApplicantProfile', required: true })
  applicantId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'PaymentOrder', required: true })
  paymentOrderId!: Types.ObjectId;

  @Prop({ type: Date, required: true })
  validFrom!: Date;

  @Prop({ type: Date, required: true })
  validUntil!: Date;

  @Prop({
    required: true,
    enum: ['ACTIVE', 'EXPIRED', 'CONSUMED'],
    default: 'ACTIVE',
  })
  status!: 'ACTIVE' | 'EXPIRED' | 'CONSUMED';

  createdAt!: Date;
  updatedAt!: Date;
}

export const ApplicantEntitlementSchema =
  SchemaFactory.createForClass(ApplicantEntitlement);
ApplicantEntitlementSchema.index({ applicantId: 1, status: 1 });
applyPublicIdTransform(ApplicantEntitlementSchema);
