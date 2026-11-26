import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type PaymentWebhookDocument = HydratedDocument<PaymentWebhook>;

@Schema({ collection: 'payment_webhooks', timestamps: { createdAt: true, updatedAt: false } })
export class PaymentWebhook {
  @Prop({ required: true, default: 'RAZORPAY' })
  provider!: string;

  @Prop({ required: true })
  eventId!: string;

  @Prop({ required: true })
  event!: string;

  @Prop({ type: Object, required: true })
  payload!: Record<string, unknown>;

  @Prop({ type: Date, required: true })
  processedAt!: Date;

  createdAt!: Date;
}

export const PaymentWebhookSchema = SchemaFactory.createForClass(PaymentWebhook);
PaymentWebhookSchema.index({ provider: 1, eventId: 1 }, { unique: true });
applyPublicIdTransform(PaymentWebhookSchema);
