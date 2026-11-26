import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '@common/constants/roles';
import { AuditService } from '@modules/audit/audit.service';
import {
  WorkingCalendar,
  WorkingCalendarDocument,
} from './schemas/working-calendar.schema';
import { Holiday, HolidayDocument } from './schemas/holiday.schema';
import { CreateHolidayDto } from './dto/holiday.dto';

@Injectable()
export class CalendarService {
  constructor(
    @InjectModel(WorkingCalendar.name)
    private readonly calendarModel: Model<WorkingCalendarDocument>,
    @InjectModel(Holiday.name)
    private readonly holidayModel: Model<HolidayDocument>,
    private readonly auditService: AuditService,
  ) {}

  async seed2026To2027(): Promise<void> {
    const existingCount = await this.calendarModel.estimatedDocumentCount().exec();
    if (existingCount === 0) {
      const docs: Array<{
        date: string;
        year: number;
        dayOfWeek: number;
        isWorkingDay: boolean;
      }> = [];

      const cursor = new Date(Date.UTC(2026, 0, 1));
      const end = new Date(Date.UTC(2027, 11, 31));
      while (cursor <= end) {
        const day = cursor.getUTCDay();
        docs.push({
          date: cursor.toISOString().slice(0, 10),
          year: cursor.getUTCFullYear(),
          dayOfWeek: day,
          isWorkingDay: day !== 0, // Mon-Sat working, Sundays off
        });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }

      await this.calendarModel.insertMany(docs, { ordered: false });
    }

    const defaultHolidays = [
      { date: '2026-01-26', name: 'Republic Day', state: 'ALL', isOptional: false },
      { date: '2026-08-15', name: 'Independence Day', state: 'ALL', isOptional: false },
      { date: '2026-10-02', name: 'Gandhi Jayanti', state: 'ALL', isOptional: false },
      { date: '2027-01-26', name: 'Republic Day', state: 'ALL', isOptional: false },
      { date: '2027-08-15', name: 'Independence Day', state: 'ALL', isOptional: false },
      { date: '2027-10-02', name: 'Gandhi Jayanti', state: 'ALL', isOptional: false },
    ];

    for (const h of defaultHolidays) {
      await this.holidayModel.updateOne(
        { date: h.date, state: h.state },
        { $setOnInsert: h },
        { upsert: true },
      );
    }
  }

  async listHolidays(): Promise<{ data: Record<string, unknown>[] }> {
    const items = await this.holidayModel.find().sort({ date: 1 }).exec();
    return {
      data: items.map((h) => h.toJSON() as Record<string, unknown>),
    };
  }

  async createHoliday(
    dto: CreateHolidayDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
    requestId?: string,
  ): Promise<Record<string, unknown>> {
    const created = await this.holidayModel.create({
      date: dto.date,
      name: dto.name,
      state: dto.state ?? 'ALL',
      isOptional: dto.isOptional ?? false,
    });

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'HOLIDAY_CREATED',
      entityType: 'HOLIDAY',
      entityId: String(created._id),
      ipAddress,
      requestId,
      newValue: { date: dto.date, name: dto.name, state: created.state },
    });

    return created.toJSON() as Record<string, unknown>;
  }

  async deleteHoliday(
    id: string,
    actor: AuthenticatedUser,
    ipAddress?: string,
    requestId?: string,
  ): Promise<{ deleted: true }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Holiday not found' });
    }
    const existing = await this.holidayModel.findByIdAndDelete(id).exec();
    if (!existing) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Holiday not found' });
    }

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'HOLIDAY_DELETED',
      entityType: 'HOLIDAY',
      entityId: id,
      ipAddress,
      requestId,
      oldValue: { date: existing.date, name: existing.name },
    });

    return { deleted: true };
  }

  async isWorkingDate(dateStr: string): Promise<boolean> {
    const holiday = await this.holidayModel
      .findOne({ date: dateStr, isOptional: false })
      .exec();
    if (holiday) return false;

    const cal = await this.calendarModel.findOne({ date: dateStr }).exec();
    if (cal) return cal.isWorkingDay;

    const d = new Date(`${dateStr}T00:00:00.000Z`);
    return d.getUTCDay() !== 0; // Fallback: Mon-Sat working, Sunday off
  }

  async countWorkingDaysBetween(start: Date, end: Date): Promise<number> {
    if (end <= start) return 0;

    const startDay = start.toISOString().slice(0, 10);
    const endDay = end.toISOString().slice(0, 10);
    if (startDay === endDay) return 0;

    const holidays = await this.holidayModel
      .find({ date: { $gt: startDay, $lte: endDay }, isOptional: false })
      .exec();
    const holidaySet = new Set(holidays.map((h) => h.date));

    const calDays = await this.calendarModel
      .find({ date: { $gt: startDay, $lte: endDay } })
      .exec();
    const calMap = new Map(calDays.map((c) => [c.date, c.isWorkingDay]));

    let workingDays = 0;
    const cursor = new Date(`${startDay}T00:00:00.000Z`);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const endDate = new Date(`${endDay}T00:00:00.000Z`);

    while (cursor <= endDate) {
      const ds = cursor.toISOString().slice(0, 10);
      if (!holidaySet.has(ds)) {
        const calWorking = calMap.get(ds);
        const isWorking =
          calWorking !== undefined ? calWorking : cursor.getUTCDay() !== 0;
        if (isWorking) workingDays += 1;
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return workingDays;
  }

  async addWorkingHours(start: Date, hours: number): Promise<Date> {
    let remainingHours = hours;
    const cursor = new Date(start.getTime());

    while (remainingHours > 0) {
      cursor.setTime(cursor.getTime() + 60 * 60 * 1000);
      const ds = cursor.toISOString().slice(0, 10);
      if (await this.isWorkingDate(ds)) {
        remainingHours -= 1;
      }
    }
    return cursor;
  }
}
