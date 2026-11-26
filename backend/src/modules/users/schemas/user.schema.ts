import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Role } from '@common/constants/roles';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type UserDocument = HydratedDocument<User>;

@Schema({ collection: 'users', timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true })
  passwordHash!: string;

  @Prop({ required: true, enum: Object.values(Role) })
  role!: Role;

  @Prop({ type: [String], default: [] })
  permissions!: string[];

  @Prop({
    required: true,
    enum: ['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED'],
    default: 'ACTIVE',
  })
  status!: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';

  @Prop({ type: String, default: null })
  phone?: string | null;

  @Prop({ required: true, trim: true })
  fullName!: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
applyPublicIdTransform(UserSchema);
