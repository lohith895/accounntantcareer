import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type NotificationDeliveryLogDocument =
  HydratedDocument<NotificationDeliveryLog>;

@Schema({ collection: 'notification_delivery_logs', timestamps: true })
export class NotificationDeliveryLog {
  @Prop({ type: Types.ObjectId, ref: 'Notification', default: null })
  notificationId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ enum: ['EMAIL', 'IN_APP'], required: true })
  channel!: 'EMAIL' | 'IN_APP';

  @Prop({ required: true })
  recipient!: string;

  @Prop({ enum: ['SENT', 'FAILED'], required: true })
  status!: 'SENT' | 'FAILED';

  @Prop({ type: String, default: null })
  error?: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const NotificationDeliveryLogSchema = SchemaFactory.createForClass(
  NotificationDeliveryLog,
);
NotificationDeliveryLogSchema.index({ userId: 1, createdAt: -1 });
applyPublicIdTransform(NotificationDeliveryLogSchema);
