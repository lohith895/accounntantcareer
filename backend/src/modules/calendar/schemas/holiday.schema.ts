import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type HolidayDocument = HydratedDocument<Holiday>;

@Schema({ collection: 'holidays', timestamps: true })
export class Holiday {
  @Prop({ required: true })
  date!: string; // YYYY-MM-DD

  @Prop({ required: true })
  name!: string;

  @Prop({ default: 'ALL' })
  state!: string;

  @Prop({ default: false })
  isOptional!: boolean;
}

export const HolidaySchema = SchemaFactory.createForClass(Holiday);
HolidaySchema.index({ date: 1, state: 1 }, { unique: true });
applyPublicIdTransform(HolidaySchema);
