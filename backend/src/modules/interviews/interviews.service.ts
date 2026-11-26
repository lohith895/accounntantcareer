import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Model, Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { INTERVIEWS_QUEUE } from '@common/constants/redis';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { StorageService } from '@common/storage/storage.service';
import { CLOCK, Clock } from '@common/utils/clock';
import { AllocationService } from '@modules/allocation/allocation.service';
import { ProgressEventType } from '@modules/allocation/dto/allocation.dto';
import { ApplicationsService } from '@modules/applications/applications.service';
import { ApplicationStatus } from '@modules/applications/schemas/application.schema';
import { AuditService } from '@modules/audit/audit.service';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { SettingsService } from '@modules/settings/settings.service';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';
import { Employer, EmployerDocument } from '@modules/users/schemas/employer.schema';
import { Vacancy, VacancyDocument } from '@modules/vacancies/schemas/vacancy.schema';
import { Interview, InterviewDocument } from './schemas/interview.schema';
import {
  InterviewRecording,
  InterviewRecordingDocument,
} from './schemas/interview-recording.schema';
import { LIVEKIT_CLIENT, LiveKitClient } from './livekit.client';
import {
  AttendanceDto,
  AddTranscriptDto,
  InterviewConsentDto,
  InterviewFeedbackDto,
  ProctorDisconnectDto,
  RescheduleInterviewDto,
  ScheduleInterviewDto,
} from './dto/interview.dto';

const InterviewAiReportSchema = z.object({
  authenticityVerdict: z.enum(['OWN_WORDS', 'MIXED', 'LIKELY_AI_ASSISTED']),
  aiProbabilityPercent: z.number().min(0).max(100),
  communicationScore: z.number().min(0).max(10),
  technicalDepthScore: z.number().min(0).max(10),
  confidence: z.number().min(0).max(1),
  strengths: z.array(z.string()),
  concerns: z.array(z.string()),
  detailedSummary: z.string().min(10),
  questionBreakdown: z.array(
    z.object({
      topic: z.string(),
      assessment: z.string(),
      originalityNote: z.string(),
    }),
  ),
});

@Injectable()
export class InterviewsService {
  constructor(
    @InjectModel(Interview.name)
    private readonly interviewModel: Model<InterviewDocument>,
    @InjectModel(InterviewRecording.name)
    private readonly recordingModel: Model<InterviewRecordingDocument>,
    @InjectModel(ApplicantProfile.name)
    private readonly applicantModel: Model<ApplicantProfileDocument>,
    @InjectModel(Employer.name)
    private readonly employerModel: Model<EmployerDocument>,
    @InjectModel(Vacancy.name)
    private readonly vacancyModel: Model<VacancyDocument>,
    @InjectQueue(INTERVIEWS_QUEUE) private readonly interviewsQueue: Queue,
    @Inject(LIVEKIT_CLIENT) private readonly livekitClient: LiveKitClient,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly applicationsService: ApplicationsService,
    private readonly allocationService: AllocationService,
    private readonly settingsService: SettingsService,
    private readonly storageService: StorageService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
    private readonly configService: ConfigService,
  ) {}

  async schedule(
    dto: ScheduleInterviewDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const app = await this.applicationsService.getByIdScoped(
      dto.applicationId,
      actor,
    );
    const vacancyId = String(app.vacancyId);
    const applicantId = String(app.applicantId);

    const [applicant, vacancy] = await Promise.all([
      this.applicantModel.findById(applicantId).exec(),
      this.vacancyModel.findById(vacancyId).exec(),
    ]);
    if (!applicant || !vacancy) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Application data not found' });
    }

    const participants: Array<{
      userId: Types.ObjectId;
      role: string;
      attended: boolean;
    }> = [
      { userId: applicant.userId, role: Role.APPLICANT, attended: false },
      { userId: new Types.ObjectId(actor.userId), role: actor.role, attended: false },
    ];

    if (actor.role === Role.HR_RECRUITER) {
      const employer = await this.employerModel.findById(vacancy.employerId).exec();
      if (employer && dto.roundType === 'EMPLOYER_ROUND') {
        participants.push({
          userId: employer.userId,
          role: Role.EMPLOYER,
          attended: false,
        });
      }
    }

    const roomName = `ac-int-${uuidv4().slice(0, 12)}`;
    const interview = await this.interviewModel.create({
      applicationId: new Types.ObjectId(dto.applicationId),
      vacancyId: vacancy._id,
      roundType: dto.roundType,
      scheduledAt: new Date(dto.scheduledAt),
      location: dto.location ?? 'Online LiveKit Video Room',
      roomName,
      meetingLink: `/interviews/${roomName}`,
      participants,
      notes: dto.notes ?? null,
      status: 'SCHEDULED',
    });

    // Transition application to INTERVIEW_SCHEDULED if eligible
    try {
      await this.applicationsService.transition(
        dto.applicationId,
        {
          to: ApplicationStatus.INTERVIEW_SCHEDULED,
          comment: `Interview (${dto.roundType}) scheduled for ${dto.scheduledAt}`,
        },
        actor,
      );
    } catch {
      // Ignore if application is already past INTERVIEW_SCHEDULED (e.g. FINAL round)
    }

    if (actor.role === Role.HR_RECRUITER) {
      await this.allocationService.logProgress(vacancyId, actor, {
        type: ProgressEventType.INTERVIEW_SCHEDULED,
        note: `Scheduled ${dto.roundType} interview for ${String(app.applicationNumber ?? dto.applicationId)}.`,
      });
    }

    await this.notificationsService.notify({
      userId: String(applicant.userId),
      title: 'Interview Scheduled',
      message: `Your ${dto.roundType} interview is scheduled for ${dto.scheduledAt}.`,
      link: `/interviews/${String(interview._id)}`,
      dedupeKey: `interview-scheduled-${String(interview._id)}`,
      email: applicant.email,
    });

    return interview.toJSON() as Record<string, unknown>;
  }

  async listForActor(
    actor: AuthenticatedUser,
  ): Promise<{ data: Record<string, unknown>[] }> {
    const filter =
      actor.role === Role.ADMIN
        ? {}
        : { 'participants.userId': new Types.ObjectId(actor.userId) };
    const items = await this.interviewModel
      .find(filter)
      .sort({ scheduledAt: -1 })
      .limit(50)
      .exec();
    return {
      data: items.map((i) => {
        const json = i.toJSON() as Record<string, unknown>;
        if (actor.role === Role.APPLICANT) {
          delete json.aiInterviewReport;
          delete json.proctoringEvents;
        }
        return json;
      }),
    };
  }

  async getDetails(
    interviewId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    const recordings = await this.recordingModel
      .find({ interviewId: interview._id, deletedAt: null })
      .exec();

    const json = interview.toJSON() as Record<string, unknown>;
    if (actor.role === Role.APPLICANT) {
      delete json.aiInterviewReport;
      delete json.proctoringEvents;
    }

    return {
      ...json,
      recordings: recordings.map((r) => r.toJSON()),
    };
  }

  async reschedule(
    interviewId: string,
    dto: RescheduleInterviewDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    interview.scheduledAt = new Date(dto.scheduledAt);
    if (dto.notes !== undefined) interview.notes = dto.notes;
    interview.status = 'RESCHEDULED';
    await interview.save();
    return interview.toJSON() as Record<string, unknown>;
  }

  async cancel(
    interviewId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    interview.status = 'CANCELLED';
    await interview.save();
    return interview.toJSON() as Record<string, unknown>;
  }

  async markAttendance(
    interviewId: string,
    dto: AttendanceDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    const participant = interview.participants.find(
      (p) => String(p.userId) === actor.userId,
    );
    if (participant) {
      participant.attended = dto.attended;
      await interview.save();
    }
    return interview.toJSON() as Record<string, unknown>;
  }

  async addFeedback(
    interviewId: string,
    dto: InterviewFeedbackDto,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    interview.feedback.push({
      userId: new Types.ObjectId(actor.userId),
      role: actor.role,
      rating: dto.rating,
      comment: dto.comment,
      at: this.clock.now(),
    });
    interview.status = 'COMPLETED';
    await interview.save();
    return interview.toJSON() as Record<string, unknown>;
  }

  async recordConsent(
    interviewId: string,
    dto: InterviewConsentDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ): Promise<Record<string, unknown>> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    const already = interview.consent.some(
      (c) => String(c.userId) === actor.userId,
    );
    if (!already) {
      interview.consent.push({
        userId: new Types.ObjectId(actor.userId),
        at: this.clock.now(),
        ip: ipAddress ?? null,
        textVersion: dto.textVersion,
      });
      await interview.save();
    }
    return interview.toJSON() as Record<string, unknown>;
  }

  async getJoinToken(
    interviewId: string,
    actor: AuthenticatedUser,
  ): Promise<{
    token: string;
    roomName: string;
    livekitUrl: string;
    recordingEnabled: boolean;
  }> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    const isParticipant = interview.participants.some(
      (p) => String(p.userId) === actor.userId,
    );
    if (!isParticipant) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Interview not found for participant',
      });
    }

    const token = await this.livekitClient.createParticipantToken(
      interview.roomName,
      actor.userId,
      actor.fullName,
    );
    const recordingEnabled = Boolean(
      this.configService.get<boolean>('RECORDING_ENABLED', false),
    );

    return {
      token,
      roomName: interview.roomName,
      livekitUrl: this.configService.get<string>(
        'LIVEKIT_PUBLIC_URL',
        'ws://localhost:7880',
      ),
      recordingEnabled,
    };
  }

  async startRecording(
    interviewId: string,
    actor: AuthenticatedUser,
  ): Promise<{ egressId: string; objectKey: string }> {
    const recordingEnabled = Boolean(
      this.configService.get<boolean>('RECORDING_ENABLED', false),
    );
    if (!recordingEnabled) {
      throw new ConflictException({
        code: 'RECORDING_DISABLED',
        message: 'Interview recording is disabled',
      });
    }

    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    const consentedIds = new Set(interview.consent.map((c) => String(c.userId)));
    const allConsented = interview.participants.every((p) =>
      consentedIds.has(String(p.userId)),
    );

    if (!allConsented) {
      throw new UnprocessableEntityException({
        code: 'CONSENT_REQUIRED',
        message:
          'All interview participants must record consent before starting recording.',
      });
    }

    const objectKey = `recordings/${String(interview._id)}/${Date.now()}.mp4`;
    const { egressId } = await this.livekitClient.startRoomCompositeEgress(
      interview.roomName,
      objectKey,
    );
    return { egressId, objectKey };
  }

  async handleLiveKitWebhook(
    rawBody: Buffer | undefined,
    authHeader: string | undefined,
  ): Promise<{ status: string }> {
    if (!rawBody || !authHeader) {
      throw new BadRequestException({
        code: 'INVALID_LIVEKIT_WEBHOOK',
        message: 'Missing webhook body or Authorization header',
      });
    }

    const event = await this.livekitClient.verifyWebhook(
      rawBody.toString('utf8'),
      authHeader,
    );

    if (event.event === 'egress_ended' && event.egressInfo?.egressId) {
      const interview = await this.interviewModel
        .findOne({ roomName: event.egressInfo.roomName })
        .exec();
      if (!interview) return { status: 'ignored_unknown_room' };

      const fileInfo = event.egressInfo.fileResults?.[0];
      const objectKey =
        fileInfo?.filename ||
        `recordings/${String(interview._id)}/${event.egressInfo.egressId}.mp4`;
      const retentionDays = await this.settingsService.getNumber(
        'RECORDING_RETENTION_DAYS',
        180,
      );
      const now = this.clock.now();
      const retentionUntil = new Date(
        now.getTime() + retentionDays * 24 * 60 * 60 * 1000,
      );

      await this.recordingModel.updateOne(
        { egressId: event.egressInfo.egressId },
        {
          $setOnInsert: {
            interviewId: interview._id,
            egressId: event.egressInfo.egressId,
            objectKey,
            sizeBytes: fileInfo?.size ?? 0,
            retentionUntil,
          },
        },
        { upsert: true },
      );

      await this.interviewsQueue.add('recording.fetch', {
        egressId: event.egressInfo.egressId,
        objectKey,
        sourceFile: fileInfo?.filename || `${event.egressInfo.egressId}.mp4`,
      });
    }

    return { status: 'processed' };
  }

  async getRecordingSignedUrl(
    interviewId: string,
    recordingId: string,
    actor: AuthenticatedUser,
    ipAddress?: string,
    requestId?: string,
  ): Promise<{ url: string; expiresInSeconds: number }> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    if (!Types.ObjectId.isValid(recordingId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Recording not found' });
    }
    const rec = await this.recordingModel
      .findOne({
        _id: new Types.ObjectId(recordingId),
        interviewId: interview._id,
        deletedAt: null,
      })
      .exec();
    if (!rec) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Recording not found' });
    }

    const expiresInSeconds = 300;
    const url = this.storageService.signUrl(rec.objectKey, expiresInSeconds);

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'INTERVIEW_RECORDING_ACCESSED',
      entityType: 'INTERVIEW_RECORDING',
      entityId: String(rec._id),
      ipAddress,
      requestId,
      newValue: { interviewId, expiresInSeconds },
    });

    return { url, expiresInSeconds };
  }

  async cleanupExpiredRecordings(): Promise<number> {
    const now = this.clock.now();
    const expired = await this.recordingModel
      .find({ retentionUntil: { $lte: now }, deletedAt: null })
      .exec();

    for (const rec of expired) {
      try {
        await this.storageService.delete(rec.objectKey);
      } catch {
        // Continue cleanup even if already absent on disk
      }
      rec.deletedAt = now;
      await rec.save();
    }

    return expired.length;
  }

  async addTranscript(
    interviewId: string,
    dto: AddTranscriptDto,
    actor: AuthenticatedUser,
  ): Promise<{ count: number }> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    interview.transcript.push({
      speakerRole: actor.role,
      text: dto.text.trim(),
      at: this.clock.now(),
    });
    await interview.save();
    return { count: interview.transcript.length };
  }

  async recordProctorDisconnect(
    interviewId: string,
    dto: ProctorDisconnectDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
    requestId?: string,
  ): Promise<{ disconnected: true }> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    interview.proctoringEvents.push({
      type: 'TAB_OR_WINDOW_SWITCH',
      detail: dto.reason,
      at: this.clock.now(),
    });
    await interview.save();

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'INTERVIEW_PROCTOR_DISCONNECT',
      entityType: 'Interview',
      entityId: String(interview._id),
      ipAddress,
      requestId,
      newValue: { reason: dto.reason },
    });

    return { disconnected: true };
  }

  async generateAiInterviewReport(
    interviewId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const interview = await this.findParticipantOrAdminOr404(interviewId, actor);
    const applicantTurns = interview.transcript
      .filter((t) => t.speakerRole === Role.APPLICANT)
      .map((t) => t.text);
    const allTurns = interview.transcript.map(
      (t) => `[${t.speakerRole}]: ${t.text}`,
    );
    const tabSwitches = interview.proctoringEvents.length;

    const ollamaUrl = this.configService.get<string>(
      'OLLAMA_URL',
      'http://localhost:11434',
    );
    const ollamaModel =
      (await this.settingsService.getValue('OLLAMA_MODEL')) ?? 'qwen3:4b';

    let reportData: z.infer<typeof InterviewAiReportSchema> | null = null;
    let provider = 'ollama';

    if (allTurns.length > 0) {
      try {
        const res = await fetch(`${ollamaUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ollamaModel,
            stream: false,
            format: {
              type: 'object',
              required: [
                'authenticityVerdict',
                'aiProbabilityPercent',
                'communicationScore',
                'technicalDepthScore',
                'confidence',
                'strengths',
                'concerns',
                'detailedSummary',
                'questionBreakdown',
              ],
            },
            messages: [
              {
                role: 'system',
                content:
                  'Analyze this anonymized accounting interview transcript for HR. Assess whether the candidate spoke in their own words (OWN_WORDS, MIXED, or LIKELY_AI_ASSISTED based on phrasing, robotic lists, or tabSwitches) and evaluate communication & technical depth. Return JSON only.',
              },
              {
                role: 'user',
                content: JSON.stringify({
                  roundType: interview.roundType,
                  tabSwitchCount: tabSwitches,
                  transcript: allTurns,
                  notes: interview.notes ?? '',
                }),
              },
            ],
          }),
          signal: AbortSignal.timeout(12000),
        });
        if (res.ok) {
          const raw = (await res.json()) as { message?: { content?: string } };
          reportData = InterviewAiReportSchema.parse(
            JSON.parse(raw.message?.content ?? '{}'),
          );
        }
      } catch {
        reportData = null;
      }
    }

    if (!reportData) {
      provider = 'heuristic-analyzer';
      const combined = applicantTurns.join(' ');
      const aiPhrases =
        /(in conclusion|furthermore|additionally|key aspects include|comprehensive overview|it is important to note)/gi;
      const aiHits = (combined.match(aiPhrases) ?? []).length;
      const aiProbability = Math.min(
        95,
        tabSwitches * 35 + aiHits * 15 + (applicantTurns.length === 0 ? 10 : 0),
      );
      const authenticityVerdict: 'OWN_WORDS' | 'MIXED' | 'LIKELY_AI_ASSISTED' =
        aiProbability >= 60
          ? 'LIKELY_AI_ASSISTED'
          : aiProbability >= 25
            ? 'MIXED'
            : 'OWN_WORDS';

      const accountingTerms = (
        combined.match(/\b(tally|gst|gstr|tds|itc|brs|ledger|journal|balance sheet|trial balance|excel)\b/gi) ??
        []
      ).length;

      reportData = {
        authenticityVerdict,
        aiProbabilityPercent: aiProbability,
        communicationScore: applicantTurns.length >= 2 ? 8 : 6,
        technicalDepthScore: Math.min(10, 5 + accountingTerms),
        confidence: 0.78,
        strengths: [
          accountingTerms > 0
            ? `Referenced ${accountingTerms} practical accounting concepts during the call.`
            : 'Participated in the live screening session.',
          tabSwitches === 0
            ? 'Maintained single-window focus with zero tab switches.'
            : 'Session proctoring logged window focus events.',
        ],
        concerns: [
          ...(tabSwitches > 0
            ? [`Detected ${tabSwitches} browser tab/window switch event(s) during the interview.`]
            : []),
          ...(aiHits > 0
            ? ['Phrasing contained scripted/AI-like transition markers.']
            : []),
          ...(applicantTurns.length === 0
            ? ['No spoken/logged candidate transcript turns were captured yet; ensure mic/speech capture or interviewer notes are recorded.']
            : []),
        ],
        detailedSummary:
          applicantTurns.length > 0
            ? `Candidate delivered ${applicantTurns.length} response turn(s) across ${interview.roundType}. Originality assessment: ${authenticityVerdict} (${aiProbability}% AI-assistance likelihood). Proctoring recorded ${tabSwitches} tab/window switch(es).`
            : `Interview ${interview.roundType} recorded ${tabSwitches} tab/window switch(es). Add interviewer notes or enable live speech capture for deeper transcript analysis.`,
        questionBreakdown:
          applicantTurns.length > 0
            ? applicantTurns.slice(0, 5).map((text, idx) => ({
                topic: `Response #${idx + 1}`,
                assessment: text.slice(0, 140),
                originalityNote:
                  aiPhrases.test(text) || tabSwitches > 0
                    ? 'Potential external/AI phrasing markers or focus switch.'
                    : 'Natural conversational phrasing in candidate’s own words.',
              }))
            : [
                {
                  topic: 'Live Session Summary',
                  assessment: 'No spoken transcript segments captured.',
                  originalityNote:
                    tabSwitches > 0
                      ? 'Window switch detected during session.'
                      : 'No proctoring violations recorded.',
                },
              ],
      };
    }

    const fullReport = {
      ...reportData,
      proctoringTabSwitches: tabSwitches,
      transcriptTurnCount: applicantTurns.length,
      provider,
      modelTag: provider === 'ollama' ? ollamaModel : 'local-v1',
      generatedAt: this.clock.now().toISOString(),
    };

    interview.aiInterviewReport = fullReport;
    await interview.save();
    return fullReport;
  }

  private async findParticipantOrAdminOr404(
    interviewId: string,
    actor: AuthenticatedUser,
  ): Promise<InterviewDocument> {
    if (!Types.ObjectId.isValid(interviewId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Interview not found' });
    }
    const interview = await this.interviewModel.findById(interviewId).exec();
    if (!interview) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Interview not found' });
    }

    if (actor.role === Role.ADMIN) return interview;

    const isParticipant = interview.participants.some(
      (p) => String(p.userId) === actor.userId,
    );
    if (!isParticipant) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Interview not found' });
    }
    return interview;
  }
}
