import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type SystemSettingDocument = HydratedDocument<SystemSetting>;

@Schema({ collection: 'system_settings', timestamps: true })
export class SystemSetting {
  @Prop({ required: true, unique: true })
  key!: string;

  @Prop({ required: true })
  value!: string;

  @Prop({ type: String, default: null })
  description?: string | null;

  @Prop({ type: String, default: null })
  updatedBy?: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const SystemSettingSchema = SchemaFactory.createForClass(SystemSetting);
applyPublicIdTransform(SystemSettingSchema);
