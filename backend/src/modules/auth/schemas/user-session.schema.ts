import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type UserSessionDocument = HydratedDocument<UserSession>;

@Schema({ collection: 'user_sessions', timestamps: { createdAt: true, updatedAt: false } })
export class UserSession {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  familyId!: string;

  @Prop({ required: true, unique: true })
  tokenId!: string;

  @Prop({ required: true })
  refreshTokenHash!: string;

  @Prop({ default: false })
  isRevoked!: boolean;

  @Prop({ type: String, default: null })
  revokedReason?: string | null;

  @Prop({ type: String, default: null })
  replacedByTokenId?: string | null;

  @Prop({ type: String, default: null })
  userAgent?: string | null;

  @Prop({ type: String, default: null })
  ipAddress?: string | null;

  @Prop({ type: Date, required: true })
  expiresAt!: Date;

  createdAt!: Date;
}

export const UserSessionSchema = SchemaFactory.createForClass(UserSession);
UserSessionSchema.index({ familyId: 1 });
UserSessionSchema.index({ userId: 1, isRevoked: 1 });
UserSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
applyPublicIdTransform(UserSessionSchema);
