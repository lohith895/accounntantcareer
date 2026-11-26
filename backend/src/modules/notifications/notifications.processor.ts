import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { NOTIFICATIONS_QUEUE } from '@common/constants/redis';
import { NotificationsService } from './notifications.service';

@Processor(NOTIFICATIONS_QUEUE)
export class NotificationsProcessor extends WorkerHost {
  constructor(private readonly notificationsService: NotificationsService) {
    super();
  }

  async process(
    job: Job<{
      notificationId?: string;
      userId: string;
      email: string;
      title: string;
      message: string;
      templateCode?: string;
    }>,
  ): Promise<void> {
    if (job.name === 'notification.send-email') {
      await this.notificationsService.sendEmailJob(job.data);
    }
  }
}
