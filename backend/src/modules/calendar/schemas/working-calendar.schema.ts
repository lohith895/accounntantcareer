import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type WorkingCalendarDocument = HydratedDocument<WorkingCalendar>;

@Schema({ collection: 'working_calendar', timestamps: true })
export class WorkingCalendar {
  @Prop({ required: true, unique: true })
  date!: string; // YYYY-MM-DD

  @Prop({ required: true })
  year!: number;

  @Prop({ required: true })
  dayOfWeek!: number; // 0 = Sunday ... 6 = Saturday

  @Prop({ required: true })
  isWorkingDay!: boolean;
}

export const WorkingCalendarSchema = SchemaFactory.createForClass(WorkingCalendar);
WorkingCalendarSchema.index({ year: 1, date: 1 });
applyPublicIdTransform(WorkingCalendarSchema);
