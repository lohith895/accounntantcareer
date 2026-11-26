import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type OtpVerificationDocument = HydratedDocument<OtpVerification>;

export type OtpPurpose = 'LOGIN' | 'REGISTER' | 'PASSWORD_RESET';

@Schema({ collection: 'otp_verifications', timestamps: { createdAt: true, updatedAt: false } })
export class OtpVerification {
  @Prop({ required: true, lowercase: true, trim: true })
  identifier!: string;

  @Prop({ required: true, enum: ['LOGIN', 'REGISTER', 'PASSWORD_RESET'] })
  purpose!: OtpPurpose;

  @Prop({ required: true })
  otpHash!: string;

  @Prop({ default: 0 })
  attempts!: number;

  @Prop({ type: Date, required: true })
  expiresAt!: Date;

  @Prop({ type: Date, default: null })
  usedAt?: Date | null;

  createdAt!: Date;
}

export const OtpVerificationSchema = SchemaFactory.createForClass(OtpVerification);
OtpVerificationSchema.index({ identifier: 1, purpose: 1, createdAt: -1 });
OtpVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
applyPublicIdTransform(OtpVerificationSchema);
