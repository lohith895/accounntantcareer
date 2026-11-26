import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type NotificationTemplateDocument = HydratedDocument<NotificationTemplate>;

@Schema({ collection: 'notification_templates', timestamps: true })
export class NotificationTemplate {
  @Prop({ required: true, unique: true })
  code!: string;

  @Prop({ required: true })
  subject!: string;

  @Prop({ required: true })
  bodyTemplate!: string;

  @Prop({ enum: ['EMAIL', 'IN_APP'], default: 'EMAIL' })
  channel!: 'EMAIL' | 'IN_APP';

  createdAt!: Date;
  updatedAt!: Date;
}

export const NotificationTemplateSchema =
  SchemaFactory.createForClass(NotificationTemplate);
applyPublicIdTransform(NotificationTemplateSchema);
