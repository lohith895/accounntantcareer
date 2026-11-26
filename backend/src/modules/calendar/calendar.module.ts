import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '@modules/audit/audit.module';
import {
  WorkingCalendar,
  WorkingCalendarSchema,
} from './schemas/working-calendar.schema';
import { Holiday, HolidaySchema } from './schemas/holiday.schema';
import { CalendarService } from './calendar.service';
import { CalendarController } from './calendar.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: WorkingCalendar.name, schema: WorkingCalendarSchema },
      { name: Holiday.name, schema: HolidaySchema },
    ]),
    AuditModule,
  ],
  controllers: [CalendarController],
  providers: [CalendarService],
  exports: [CalendarService],
})
export class CalendarModule {}
