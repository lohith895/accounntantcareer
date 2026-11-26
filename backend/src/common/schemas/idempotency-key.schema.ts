import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type IdempotencyKeyDocument = HydratedDocument<IdempotencyKey>;

@Schema({ collection: 'idempotency_keys', timestamps: true })
export class IdempotencyKey {
  @Prop({ required: true })
  key!: string;

  @Prop({ required: true })
  scope!: string;

  @Prop({ required: true })
  method!: string;

  @Prop({ required: true })
  path!: string;

  @Prop({ required: true })
  requestHash!: string;

  @Prop({ required: true, enum: ['IN_PROGRESS', 'COMPLETED'], default: 'IN_PROGRESS' })
  status!: 'IN_PROGRESS' | 'COMPLETED';

  @Prop({ type: Number })
  responseStatus?: number;

  @Prop({ type: Object })
  responseBody?: unknown;

  @Prop({ type: Date, default: () => new Date(), expires: 60 * 60 * 24 })
  createdAt!: Date;
}

export const IdempotencyKeySchema = SchemaFactory.createForClass(IdempotencyKey);
IdempotencyKeySchema.index({ key: 1, scope: 1, method: 1, path: 1 }, { unique: true });
