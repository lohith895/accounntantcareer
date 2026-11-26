import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { getModelToken } from '@nestjs/mongoose';
import cookieParser from 'cookie-parser';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import RedisMock from 'ioredis-mock';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Model, Types } from 'mongoose';
import {
  AI_QUEUE,
  ALLOCATION_QUEUE,
  ASSESSMENTS_QUEUE,
  AUTH_NOTIFICATIONS_QUEUE,
  INTERVIEWS_QUEUE,
  NOTIFICATIONS_QUEUE,
  PAYMENTS_QUEUE,
  PLACEMENTS_QUEUE,
  REDIS_CLIENT,
} from '@common/constants/redis';
import { GlobalHttpExceptionFilter } from '@common/filters/http-exception.filter';
import { ALL_ADMIN_PERMISSIONS, Role } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { StorageService } from '@common/storage/storage.service';
import { SettingsService } from '@modules/settings/settings.service';
import { UsersService } from '@modules/users/users.service';
import { CalendarService } from '@modules/calendar/calendar.service';
import { AssessmentsService } from '@modules/assessments/assessments.service';
import { AiService } from '@modules/ai/ai.service';
import { AI_PROVIDERS } from '@modules/ai/ai.providers';
import { InterviewsService } from '@modules/interviews/interviews.service';
import { LIVEKIT_CLIENT } from '@modules/interviews/livekit.client';
import {
  InterviewRecording,
  InterviewRecordingDocument,
} from '@modules/interviews/schemas/interview-recording.schema';
import { SkillPassportService } from '@modules/skill-passport/skill-passport.service';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';

class FakeClock implements Clock {
  private current = new Date('2026-11-24T10:00:00.000Z');
  now(): Date {
    return new Date(this.current.getTime());
  }
  advanceMinutes(mins: number): void {
    this.current = new Date(this.current.getTime() + mins * 60_000);
  }
  advanceDays(days: number): void {
    this.current = new Date(this.current.getTime() + days * 24 * 60 * 60_000);
  }
}

describe('Phase 5 — Assessments, AI, Interviews & Skill Passport (e2e)', () => {
  let replSet: MongoMemoryReplSet;
  let app: INestApplication;
  let redisMock: InstanceType<typeof RedisMock>;
  let fakeClock: FakeClock;
  let adminCookies: string[];
  let employerCookies: string[];
  let hrCookies: string[];
  let applicantCookies: string[];
  let applicantId: string;
  let aiService: AiService;
  let interviewsService: InterviewsService;
  let skillPassportService: SkillPassportService;
  let recordingModel: Model<InterviewRecordingDocument>;
  let applicantModel: Model<ApplicantProfileDocument>;

  const mockStorage = {
    put: jest.fn().mockResolvedValue({
      key: 'resumes/2026/11/test.pdf',
      size: 1024,
    }),
    exists: jest.fn().mockResolvedValue({
      exists: true,
      size: 1024000,
    }),
    signUrl: jest.fn().mockReturnValue('/api/v1/files/signed/signed-300s'),
    delete: jest.fn().mockResolvedValue(undefined),
    ping: jest.fn().mockResolvedValue(true),
  };

  const mockLiveKit = {
    createParticipantToken: jest.fn().mockResolvedValue('lk_jwt_token_123'),
    startRoomCompositeEgress: jest.fn().mockResolvedValue({ egressId: 'egress_1' }),
    verifyWebhook: jest.fn().mockResolvedValue({
      event: 'egress_ended',
      egressInfo: {
        egressId: 'egress_1',
        roomName: '',
        fileResults: [{ filename: 'recordings/int1/egress_1.mp4', size: 1024000 }],
      },
    }),
  };

  const mockAiProvider = {
    name: 'ollama',
    evaluate: jest.fn().mockResolvedValue({
      modelTag: 'qwen3:4b',
      raw: {
        categoryScores: [{ category: 'TALLY_PRIME', score: 8, max: 10 }],
        observations: [
          {
            claim: 'Understands BRS and GSTR-3B',
            evidenceQuote: 'Reconciled bank ledger and GSTR-3B',
          },
        ],
        strengths: ['Practical Tally'],
        gaps: [],
        recommendations: ['Practice TDS 194Q'],
        summary: 'Strong practical accounting response',
        confidence: 0.91,
      },
    }),
  };

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });

    process.env.NODE_ENV = 'test';
    process.env.PORT = '4000';
    process.env.MONGODB_URI = replSet.getUri('accountantcareer_phase5_test');
    process.env.REDIS_URL = 'redis://localhost:6379';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-32-chars-minimum-1234';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-32-chars-minimum-1234';
    process.env.AES_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    process.env.LIVEKIT_PUBLIC_URL = 'ws://localhost:7880';
    process.env.RECORDING_ENABLED = 'true';

    const { AppModule } = await import('../src/app.module');
    redisMock = new RedisMock();
    fakeClock = new FakeClock();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(REDIS_CLIENT)
      .useValue(redisMock)
      .overrideProvider(CLOCK)
      .useValue(fakeClock)
      .overrideProvider(StorageService)
      .useValue(mockStorage)
      .overrideProvider(LIVEKIT_CLIENT)
      .useValue(mockLiveKit)
      .overrideProvider(AI_PROVIDERS)
      .useValue([mockAiProvider])
      .overrideProvider(getQueueToken(AUTH_NOTIFICATIONS_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'j1' }) })
      .overrideProvider(getQueueToken(ALLOCATION_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'j2' }) })
      .overrideProvider(getQueueToken(PAYMENTS_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'j3' }) })
      .overrideProvider(getQueueToken(ASSESSMENTS_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'j4' }) })
      .overrideProvider(getQueueToken(AI_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'j5' }) })
      .overrideProvider(getQueueToken(INTERVIEWS_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'j6' }) })
      .overrideProvider(getQueueToken(NOTIFICATIONS_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'j7' }) })
      .overrideProvider(getQueueToken(PLACEMENTS_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'j8' }) })
      .compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalHttpExceptionFilter());

    await app.init();

    await app.get(SettingsService).seedDefaults();
    await app.get(CalendarService).seed2026To2027();
    await app.get(AssessmentsService).seedCategories();

    aiService = app.get(AiService);
    interviewsService = app.get(InterviewsService);
    skillPassportService = app.get(SkillPassportService);
    recordingModel = app.get<Model<InterviewRecordingDocument>>(
      getModelToken(InterviewRecording.name),
    );
    applicantModel = app.get<Model<ApplicantProfileDocument>>(
      getModelToken(ApplicantProfile.name),
    );

    const usersService = app.get(UsersService);
    const adminHash = await argon2.hash('Password@123');
    await usersService.createUserWithProfile({
      email: 'admin@accountantscareer.com',
      passwordHash: adminHash,
      role: Role.ADMIN,
      fullName: 'Super Admin',
      phone: '9848012345',
      permissions: ['*', ...ALL_ADMIN_PERMISSIONS],
      status: 'ACTIVE',
    });

    const server = app.getHttpServer();
    const adminLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@accountantscareer.com', password: 'Password@123' })
      .expect(200);
    adminCookies = adminLogin.headers['set-cookie'] as unknown as string[];

    const empReg = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'p5-emp')
      .send({
        fullName: 'Sri Krishna Agro',
        email: 'emp@srikrishna.com',
        phone: '9848022222',
        password: 'Password@123',
        role: 'EMPLOYER',
      })
      .expect(201);
    employerCookies = empReg.headers['set-cookie'] as unknown as string[];

    const hrReg = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'p5-hr')
      .send({
        fullName: 'Ramesh HR',
        email: 'hr@gmail.com',
        phone: '9848044444',
        password: 'Password@123',
        role: 'HR_RECRUITER',
      })
      .expect(201);
    await request(server)
      .post(`/api/v1/admin/hr/${hrReg.body.user.associatedId}/approve`)
      .set('Cookie', adminCookies)
      .send({ reason: 'OK' })
      .expect(201);
    const hrLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'hr@gmail.com', password: 'Password@123' })
      .expect(200);
    hrCookies = hrLogin.headers['set-cookie'] as unknown as string[];

    const appReg = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'p5-app')
      .send({
        fullName: 'Anil Varma',
        email: 'anil@gmail.com',
        phone: '9848066666',
        password: 'Password@123',
        role: 'APPLICANT',
      })
      .expect(201);
    applicantCookies = appReg.headers['set-cookie'] as unknown as string[];
    applicantId = appReg.body.user.associatedId as string;

    await applicantModel.updateOne(
      { _id: new Types.ObjectId(applicantId) },
      { $set: { isEntitled: true } },
    );
  });

  afterAll(async () => {
    if (app) await app.close();
    if (redisMock) redisMock.disconnect();
    if (replSet) await replSet.stop();
  });

  it('enforces assessment deadline, strips answer keys, scores negative marking, and writes Skill Passport + AI review', async () => {
    const server = app.getHttpServer();

    const tmpl = await request(server)
      .post('/api/v1/admin/assessment-templates')
      .set('Cookie', adminCookies)
      .send({ title: 'Tally Prime Practical', categoryCode: 'TALLY_PRIME' })
      .expect(201);
    const templateId = tmpl.body.id as string;

    await request(server)
      .post(`/api/v1/admin/assessment-templates/${templateId}/versions`)
      .set('Cookie', adminCookies)
      .send({
        durationMinutes: 10,
        negativeMarking: 1,
        randomCount: 3,
        passPercent: 50,
        retakePolicy: { maxAttempts: 3, cooldownHours: 0 },
        questions: [
          {
            id: 'q1',
            type: 'MCQ',
            prompt: 'Shortcut for Payment Voucher in Tally Prime?',
            options: ['F5', 'F6'],
            answerKey: 'F5',
            maxMarks: 10,
          },
          {
            id: 'q2',
            type: 'NUMERICAL',
            prompt: '18% GST on ₹1000?',
            answerKey: 180,
            tolerance: 1,
            maxMarks: 10,
          },
          {
            id: 'q3',
            type: 'WRITTEN',
            prompt: 'Explain BRS and GSTR-3B reconciliation.',
            maxMarks: 10,
            rubric: 'Mention bank ledger and GSTR-3B',
            modelAnswer: 'Reconcile bank ledger and GSTR-3B',
          },
        ],
      })
      .expect(201);

    // Start attempt 1
    const attempt1 = await request(server)
      .post(`/api/v1/assessments/${templateId}/attempts`)
      .set('Cookie', applicantCookies)
      .expect(201);
    const attempt1Id = attempt1.body.id as string;

    // Answer keys must NEVER be exposed to applicant
    for (const q of attempt1.body.questions as Array<Record<string, unknown>>) {
      expect(q.answerKey).toBeUndefined();
      expect(q.modelAnswer).toBeUndefined();
    }

    // Autosave answers: q1 correct (+10), q2 wrong (-1), q3 written
    await request(server)
      .put(`/api/v1/attempts/${attempt1Id}/answers/q1`)
      .set('Cookie', applicantCookies)
      .send({ value: 'F5' })
      .expect(200);
    await request(server)
      .put(`/api/v1/attempts/${attempt1Id}/answers/q2`)
      .set('Cookie', applicantCookies)
      .send({ value: 500 })
      .expect(200);
    await request(server)
      .put(`/api/v1/attempts/${attempt1Id}/answers/q3`)
      .set('Cookie', applicantCookies)
      .send({ value: 'Reconciled bank ledger and GSTR-3B' })
      .expect(200);

    // Submit within deadline
    const submitted = await request(server)
      .post(`/api/v1/attempts/${attempt1Id}/submit`)
      .set('Cookie', applicantCookies)
      .expect(200);
    expect(submitted.body.objectiveScore).toBe(9); // 10 - 1 negative marking

    // Manual grade by HR finalizes & writes Skill Passport
    const graded = await request(server)
      .post(`/api/v1/attempts/${attempt1Id}/manual-grade`)
      .set('Cookie', hrCookies)
      .send({ grades: [{ questionId: 'q3', score: 8 }] })
      .expect(200);
    expect(graded.body.status).toBe('GRADED');
    expect(graded.body.totalScore).toBe(17);

    // Skill passport & reuse rule
    const passportRes = await request(server)
      .get('/api/v1/applicants/me/skill-passport')
      .set('Cookie', applicantCookies)
      .expect(200);
    expect(passportRes.body.records).toHaveLength(1);
    expect(
      await skillPassportService.hasReusableSkillRecord(applicantId, 'TALLY_PRIME'),
    ).toBe(true);

    // AI evaluation job -> PENDING_REVIEW -> APPROVED + clarification
    const evalDoc = await aiService.runEvaluationJob(attempt1Id);
    expect(evalDoc.status).toBe('PENDING_REVIEW');
    await request(server)
      .post(`/api/v1/ai-evaluations/${evalDoc.id}/review`)
      .set('Cookie', hrCookies)
      .send({ approve: true })
      .expect(200);
    await request(server)
      .post(`/api/v1/ai-evaluations/${evalDoc.id}/clarification`)
      .set('Cookie', applicantCookies)
      .send({ message: 'Can you clarify TDS 194Q recommendation?' })
      .expect(200);

    // Start attempt 2 and advance past deadline -> 422 ATTEMPT_DEADLINE_EXCEEDED
    const attempt2 = await request(server)
      .post(`/api/v1/assessments/${templateId}/attempts`)
      .set('Cookie', applicantCookies)
      .expect(201);
    fakeClock.advanceMinutes(15);
    await request(server)
      .put(`/api/v1/attempts/${attempt2.body.id}/answers/q1`)
      .set('Cookie', applicantCookies)
      .send({ value: 'F5' })
      .expect(422);
  });

  it('requires full participant consent before recording, audits 300s recording URL, and runs retention cleanup', async () => {
    const server = app.getHttpServer();

    // Create vacancy -> publish -> claim -> apply
    const vac = await request(server)
      .post('/api/v1/vacancies')
      .set('Cookie', employerCookies)
      .send({
        jobTitle: 'Accounts Executive',
        category: 'Senior Accountant',
        state: 'Andhra Pradesh',
        district: 'Guntur',
        cityArea: 'Autonagar',
        salaryMinLPA: 3.0,
        salaryMaxLPA: 4.5,
        requiredQualification: 'B.Com',
        accountingSkills: ['Tally Prime'],
        softwareRequirements: ['Tally Prime'],
        rawDescription: 'Daily Tally Prime accounting and bank reconciliation.',
      })
      .expect(201);
    const vacId = vac.body.id as string;
    await request(server).post(`/api/v1/vacancies/${vacId}/submit`).set('Cookie', employerCookies).expect(200);
    await request(server).post(`/api/v1/vacancies/${vacId}/approve`).set('Cookie', adminCookies).expect(200);
    await request(server).post(`/api/v1/vacancies/${vacId}/publish`).set('Cookie', adminCookies).expect(200);
    await request(server)
      .post(`/api/v1/vacancies/${vacId}/accept`)
      .set('Cookie', hrCookies)
      .set('Idempotency-Key', 'p5-claim')
      .expect(200);

    const appRes = await request(server)
      .post('/api/v1/applications')
      .set('Cookie', applicantCookies)
      .send({ vacancyId: vacId })
      .expect(201);
    const applicationId = appRes.body.application.id as string;

    // Schedule interview
    const intRes = await request(server)
      .post('/api/v1/interviews')
      .set('Cookie', hrCookies)
      .send({
        applicationId,
        roundType: 'HR_SCREENING',
        scheduledAt: '2026-12-01T10:00:00.000Z',
      })
      .expect(201);
    const interviewId = intRes.body.id as string;
    const roomName = intRes.body.roomName as string;

    // Join token
    const joinRes = await request(server)
      .post(`/api/v1/interviews/${interviewId}/join-token`)
      .set('Cookie', applicantCookies)
      .expect(200);
    expect(joinRes.body.token).toBe('lk_jwt_token_123');

    // Recording without full consent -> 422 CONSENT_REQUIRED
    await request(server)
      .post(`/api/v1/interviews/${interviewId}/recording/start`)
      .set('Cookie', hrCookies)
      .expect(422);

    // Both participants consent -> recording starts
    await request(server)
      .post(`/api/v1/interviews/${interviewId}/consent`)
      .set('Cookie', applicantCookies)
      .send({ textVersion: 'v1.0' })
      .expect(200);
    await request(server)
      .post(`/api/v1/interviews/${interviewId}/consent`)
      .set('Cookie', hrCookies)
      .send({ textVersion: 'v1.0' })
      .expect(200);

    await request(server)
      .post(`/api/v1/interviews/${interviewId}/recording/start`)
      .set('Cookie', hrCookies)
      .expect(200);

    // LiveKit webhook egress_ended saves recording
    mockLiveKit.verifyWebhook.mockResolvedValueOnce({
      event: 'egress_ended',
      egressInfo: {
        egressId: 'egress_1',
        roomName,
        fileResults: [{ filename: `recordings/${interviewId}/egress_1.mp4`, size: 2048 }],
      },
    });
    await request(server)
      .post('/api/v1/webhooks/livekit')
      .set('Authorization', 'Bearer lk_webhook')
      .send({ event: 'egress_ended' })
      .expect(200);

    const rec = await recordingModel.findOne({ egressId: 'egress_1' }).exec();
    expect(rec).toBeDefined();

    // 5-min signed URL & audit
    const urlRes = await request(server)
      .get(`/api/v1/interviews/${interviewId}/recordings/${String(rec!._id)}/url`)
      .set('Cookie', hrCookies)
      .expect(200);
    expect(urlRes.body.expiresInSeconds).toBe(300);

    const auditRes = await request(server)
      .get('/api/v1/audit-logs?q=INTERVIEW_RECORDING_ACCESSED')
      .set('Cookie', adminCookies)
      .expect(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(1);

    // Advance 181 days -> retention cleanup deletes expired recording
    fakeClock.advanceDays(181);
    const cleaned = await interviewsService.cleanupExpiredRecordings();
    expect(cleaned).toBe(1);
    expect(mockStorage.delete).toHaveBeenCalled();
  });
});
