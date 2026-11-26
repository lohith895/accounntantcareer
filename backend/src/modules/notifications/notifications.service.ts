import { Injectable, MessageEvent, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Model, Types } from 'mongoose';
import * as nodemailer from 'nodemailer';
import { interval, merge, Observable, Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { NOTIFICATIONS_QUEUE } from '@common/constants/redis';
import { Notification, NotificationDocument } from './schemas/notification.schema';
import {
  NotificationTemplate,
  NotificationTemplateDocument,
} from './schemas/notification-template.schema';
import {
  NotificationDeliveryLog,
  NotificationDeliveryLogDocument,
} from './schemas/notification-delivery-log.schema';

export interface NotifyInput {
  userId: string;
  title: string;
  message: string;
  link?: string;
  dedupeKey?: string;
  email?: string;
  templateCode?: string;
}

interface StreamEvent {
  userId: string;
  data: Record<string, unknown>;
}

const DEFAULT_TEMPLATES = [
  {
    code: 'GENERIC',
    subject: '{{title}}',
    bodyTemplate: '{{message}}',
    channel: 'EMAIL' as const,
  },
  {
    code: 'VACANCY_APPROVED',
    subject: 'Vacancy Approved — AccountantsCareer.com',
    bodyTemplate: '{{message}}',
    channel: 'EMAIL' as const,
  },
  {
    code: 'OFFER_RELEASED',
    subject: 'Job Offer Released — AccountantsCareer.com',
    bodyTemplate: '{{message}}',
    channel: 'EMAIL' as const,
  },
  {
    code: 'COMMISSION_APPROVED',
    subject: 'Commission Approved — AccountantsCareer.com',
    bodyTemplate: '{{message}}',
    channel: 'EMAIL' as const,
  },
];

@Injectable()
export class NotificationsService {
  private readonly stream$ = new Subject<StreamEvent>();

  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
    @InjectModel(NotificationTemplate.name)
    private readonly templateModel: Model<NotificationTemplateDocument>,
    @InjectModel(NotificationDeliveryLog.name)
    private readonly logModel: Model<NotificationDeliveryLogDocument>,
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly notificationsQueue: Queue,
    private readonly configService: ConfigService,
  ) {}

  async seedTemplates(): Promise<void> {
    for (const tpl of DEFAULT_TEMPLATES) {
      await this.templateModel.updateOne(
        { code: tpl.code },
        { $setOnInsert: tpl },
        { upsert: true },
      );
    }
  }

  async notify(input: NotifyInput): Promise<Record<string, unknown> | null> {
    let created: NotificationDocument;
    try {
      created = await this.notificationModel.create({
        userId: new Types.ObjectId(input.userId),
        title: input.title,
        message: input.message,
        link: input.link ?? null,
        isRead: false,
        dedupeKey: input.dedupeKey ?? null,
      });
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      if (code === 11000) {
        return null;
      }
      throw err;
    }

    const json = created.toJSON() as Record<string, unknown>;
    this.stream$.next({ userId: input.userId, data: json });

    if (input.email) {
      await this.notificationsQueue.add(
        'notification.send-email',
        {
          notificationId: String(created._id),
          userId: input.userId,
          email: input.email,
          title: input.title,
          message: input.message,
          templateCode: input.templateCode ?? 'GENERIC',
        },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
        },
      );
    }

    return json;
  }

  async sendEmailJob(data: {
    notificationId?: string;
    userId: string;
    email: string;
    title: string;
    message: string;
    templateCode?: string;
  }): Promise<void> {
    const host = this.configService.get<string>('SMTP_HOST', '');
    const port = this.configService.get<number>('SMTP_PORT', 587);
    const user = this.configService.get<string>('SMTP_USER', '');
    const pass = this.configService.get<string>('SMTP_PASS', '');
    const from = this.configService.get<string>(
      'SMTP_FROM',
      'no-reply@accountantscareer.com',
    );

    const tpl = data.templateCode
      ? await this.templateModel.findOne({ code: data.templateCode }).exec()
      : null;
    const subject = (tpl?.subject ?? '{{title}}').replace('{{title}}', data.title);
    const text = (tpl?.bodyTemplate ?? '{{message}}').replace(
      '{{message}}',
      data.message,
    );

    const transporter = host
      ? nodemailer.createTransport({
          host,
          port,
          auth: user ? { user, pass } : undefined,
        })
      : nodemailer.createTransport({ jsonTransport: true });

    try {
      await transporter.sendMail({
        from,
        to: data.email,
        subject,
        text,
      });

      await this.logModel.create({
        notificationId: data.notificationId
          ? new Types.ObjectId(data.notificationId)
          : null,
        userId: new Types.ObjectId(data.userId),
        channel: 'EMAIL',
        recipient: data.email,
        status: 'SENT',
      });
    } catch (err: unknown) {
      await this.logModel.create({
        notificationId: data.notificationId
          ? new Types.ObjectId(data.notificationId)
          : null,
        userId: new Types.ObjectId(data.userId),
        channel: 'EMAIL',
        recipient: data.email,
        status: 'FAILED',
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  async listForUser(userId: string): Promise<{
    data: Record<string, unknown>[];
    unreadCount: number;
  }> {
    const uid = new Types.ObjectId(userId);
    const [items, unreadCount] = await Promise.all([
      this.notificationModel
        .find({ userId: uid })
        .sort({ createdAt: -1 })
        .limit(50)
        .exec(),
      this.notificationModel.countDocuments({ userId: uid, isRead: false }).exec(),
    ]);
    return {
      data: items.map((n) => n.toJSON() as Record<string, unknown>),
      unreadCount,
    };
  }

  async markRead(
    id: string,
    userId: string,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Notification not found' });
    }
    const updated = await this.notificationModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) },
        { $set: { isRead: true } },
        { new: true },
      )
      .exec();
    if (!updated) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Notification not found' });
    }
    return updated.toJSON() as Record<string, unknown>;
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const res = await this.notificationModel
      .updateMany(
        { userId: new Types.ObjectId(userId), isRead: false },
        { $set: { isRead: true } },
      )
      .exec();
    return { updated: res.modifiedCount };
  }

  streamForUser(userId: string): Observable<MessageEvent> {
    const events$ = this.stream$.asObservable().pipe(
      filter((ev) => ev.userId === userId),
      map((ev) => ({ data: ev.data })),
    );
    const heartbeat$ = interval(20_000).pipe(
      map(() => ({ data: { heartbeat: true } })),
    );
    return merge(events$, heartbeat$);
  }
}
