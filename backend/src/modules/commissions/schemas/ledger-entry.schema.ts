import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type LedgerEntryDocument = HydratedDocument<LedgerEntry>;

@Schema({
  collection: 'ledger_entries',
  timestamps: { createdAt: true, updatedAt: false },
})
export class LedgerEntry {
  @Prop({ required: true })
  account!: string;

  @Prop({ enum: ['DEBIT', 'CREDIT'], required: true })
  direction!: 'DEBIT' | 'CREDIT';

  @Prop({ required: true })
  amountPaise!: number;

  @Prop({ required: true })
  entityType!: string;

  @Prop({ type: Types.ObjectId, required: true })
  entityId!: Types.ObjectId;

  @Prop({ required: true })
  description!: string;

  createdAt!: Date;
}

export const LedgerEntrySchema = SchemaFactory.createForClass(LedgerEntry);
LedgerEntrySchema.index({ entityType: 1, entityId: 1 });
applyPublicIdTransform(LedgerEntrySchema);
