import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { getModelToken } from '@nestjs/mongoose';
import cookieParser from 'cookie-parser';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import RedisMock from 'ioredis-mock';
import request from 'supertest';
import * as argon2 from 'argon2';
import { createHmac } from 'crypto';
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
import { LIVEKIT_CLIENT } from '@modules/interviews/livekit.client';
import { RAZORPAY_CLIENT } from '@modules/payments/razorpay.client';
import { Employer, EmployerDocument } from '@modules/users/schemas/employer.schema';
import { HrProfile, HrProfileDocument } from '@modules/users/schemas/hr-profile.schema';
import { Vacancy, VacancyDocument } from '@modules/vacancies/schemas/vacancy.schema';
import {
  Application,
  ApplicationDocument,
} from '@modules/applications/schemas/application.schema';
import {
  HrCommission,
  HrCommissionDocument,
} from '@modules/commissions/schemas/hr-commission.schema';

class FakeClock implements Clock {
  private current = new Date('2026-11-25T10:00:00.000Z');
  now(): Date {
    return new Date(this.current.getTime());
  }
  setNow(d: Date): void {
    this.current = d;
  }
}

describe('Phase 6 — 15 Mandatory Blueprint Scenarios & Hardening (e2e)', () => {
  let replSet: MongoMemoryReplSet;
  let app: INestApplication;
  const fakeClock = new FakeClock();
  const mockQueue = { add: jest.fn().mockResolvedValue({ id: 'mock-job' }) };

  let admin1Token: string;
  let admin2Token: string;
  let employerToken: string;
  let hrToken: string;
  let applicantToken: string;
  let unpaidApplicantToken: string;

  let employerProfileId: string;
  let hrProfileId: string;
  let vacancyId: string;
  let applicationId: string;
  let offerId: string;
  let placementId: string;
  let commissionId: string;
  let batchId: string;

  beforeAll(async () => {
    jest.setTimeout(60000);
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = replSet.getUri();
    process.env.REDIS_URL = 'redis://localhost:6379';
    process.env.JWT_ACCESS_SECRET = 'test_jwt_access_secret_32_characters_min';
    process.env.JWT_REFRESH_SECRET = 'test_jwt_refresh_secret_32_characters_min';
    process.env.AES_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_key';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_webhook_secret';

    const redisMock = new RedisMock();
    const queueNames = [
      AUTH_NOTIFICATIONS_QUEUE,
      ALLOCATION_QUEUE,
      PAYMENTS_QUEUE,
      ASSESSMENTS_QUEUE,
      AI_QUEUE,
      INTERVIEWS_QUEUE,
      PLACEMENTS_QUEUE,
      NOTIFICATIONS_QUEUE,
    ];

    const { AppModule } = await import('../src/app.module');
    const builder = Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(REDIS_CLIENT)
      .useValue(redisMock)
      .overrideProvider(CLOCK)
      .useValue(fakeClock)
      .overrideProvider(StorageService)
      .useValue({
        put: jest.fn().mockResolvedValue({ key: 'resumes/2026/11/test.pdf', size: 1024 }),
        exists: jest.fn().mockResolvedValue({ exists: true, size: 1024 }),
        signUrl: jest.fn().mockReturnValue('/api/v1/files/signed/mock-token'),
        delete: jest.fn().mockResolvedValue(undefined),
        ping: jest.fn().mockResolvedValue(true),
      })
      .overrideProvider(RAZORPAY_CLIENT)
      .useValue({
        createOrder: jest.fn().mockResolvedValue({
          id: 'order_test_p6_001',
          amount: 29900,
          currency: 'INR',
          receipt: 'rcpt_p6',
          status: 'created',
        }),
        fetchPayment: jest.fn().mockResolvedValue({
          id: 'pay_test_p6_001',
          order_id: 'order_test_p6_001',
          status: 'captured',
          amount: 29900,
        }),
        refundPayment: jest.fn().mockResolvedValue({ id: 'rfnd_001', status: 'processed' }),
      })
      .overrideProvider(AI_PROVIDERS)
      .useValue([
        {
          name: 'ollama',
          evaluate: jest.fn().mockResolvedValue({
            modelTag: 'qwen3:4b',
            raw: {
              categoryScores: [{ category: 'GST', score: 8, max: 10 }],
              observations: [{ claim: 'Accurate ITC', evidenceQuote: 'Input credit matched GSTR-2B' }],
              strengths: ['GSTR-2B reconciliation'],
              gaps: [],
              recommendations: ['Proceed to interview'],
              summary: 'Strong practical GST accuracy.',
              confidence: 0.92,
            },
          }),
        },
      ])
      .overrideProvider(LIVEKIT_CLIENT)
      .useValue({
        ensureRoom: jest.fn().mockResolvedValue(undefined),
        createParticipantToken: jest.fn().mockResolvedValue('lk_jwt_token'),
        startRoomCompositeEgress: jest.fn().mockResolvedValue({ egressId: 'egress_p6' }),
        verifyWebhook: jest.fn().mockResolvedValue({ event: 'egress_ended', egressInfo: { egressId: 'egress_p6' } }),
      });

    for (const q of queueNames) {
      builder.overrideProvider(getQueueToken(q)).useValue(mockQueue);
    }

    const moduleRef = await builder.compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new GlobalHttpExceptionFilter());
    await app.init();

    const settingsService = app.get(SettingsService);
    await settingsService.seedDefaults();
    await app.get(CalendarService).seed2026To2027();
    await app.get(AssessmentsService).seedCategories();

    const usersService = app.get(UsersService);
    const pwHash = await argon2.hash('Password@123');
    await usersService.createUserWithProfile({
      email: 'admin1@p6.test',
      passwordHash: pwHash,
      role: Role.ADMIN,
      fullName: 'Admin One',
      phone: '9000000001',
      permissions: ['*', ...ALL_ADMIN_PERMISSIONS],
      status: 'ACTIVE',
    });
    await usersService.createUserWithProfile({
      email: 'admin2@p6.test',
      passwordHash: pwHash,
      role: Role.ADMIN,
      fullName: 'Admin Two',
      phone: '9000000002',
      permissions: ['*', ...ALL_ADMIN_PERMISSIONS],
      status: 'ACTIVE',
    });
    const emp = await usersService.createUserWithProfile({
      email: 'emp@p6.test',
      passwordHash: pwHash,
      role: Role.EMPLOYER,
      fullName: 'Sri Sai Agro',
      phone: '9000000003',
    });
    const hr = await usersService.createUserWithProfile({
      email: 'hr@p6.test',
      passwordHash: pwHash,
      role: Role.HR_RECRUITER,
      fullName: 'Priya HR',
      phone: '9000000004',
    });
    await usersService.createUserWithProfile({
      email: 'app1@p6.test',
      passwordHash: pwHash,
      role: Role.APPLICANT,
      fullName: 'Anil Applicant',
      phone: '9000000005',
    });
    await usersService.createUserWithProfile({
      email: 'app2@p6.test',
      passwordHash: pwHash,
      role: Role.APPLICANT,
      fullName: 'Unpaid Applicant',
      phone: '9000000006',
    });

    const empDoc = await app.get<Model<EmployerDocument>>(getModelToken(Employer.name)).findOne({ userId: emp.user._id }).exec();
    employerProfileId = String(empDoc!._id);
    const hrDoc = await app.get<Model<HrProfileDocument>>(getModelToken(HrProfile.name)).findOne({ userId: hr.user._id }).exec();
    hrProfileId = String(hrDoc!._id);

    const login = async (email: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password@123' })
        .expect(200);
      const cookies = (res.headers['set-cookie'] as unknown as string[]) || [];
      const tokenCookie = cookies.find((c) => c.startsWith('ac_auth_token='));
      return tokenCookie!.split(';')[0].split('=')[1];
    };

    admin1Token = await login('admin1@p6.test');
    admin2Token = await login('admin2@p6.test');
    employerToken = await login('emp@p6.test');
    hrToken = await login('hr@p6.test');
    applicantToken = await login('app1@p6.test');
    unpaidApplicantToken = await login('app2@p6.test');
  });

  afterAll(async () => {
    if (app) await app.close();
    if (replSet) await replSet.stop();
  });

  it('Scenario 1-3: Employer verified, free vacancy published, HR approved & accepts vacancy', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/admin/employers/${employerProfileId}/verify`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ status: 'VERIFIED' })
      .expect((r) => expect([200, 201]).toContain(r.status));

    await request(app.getHttpServer())
      .post(`/api/v1/admin/hr/${hrProfileId}/approve`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({})
      .expect((r) => expect([200, 201]).toContain(r.status));

    const vacRes = await request(app.getHttpServer())
      .post('/api/v1/vacancies')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        jobTitle: 'Senior GST Accountant',
        category: 'ACCOUNTING',
        state: 'Andhra Pradesh',
        district: 'Visakhapatnam',
        cityArea: 'MVP Colony',
        vacanciesCount: 1,
        salaryMinLPA: 3.5,
        salaryMaxLPA: 4.8,
        requiredQualification: 'B.Com',
        accountingSkills: ['GST Filing', 'TDS'],
        softwareRequirements: ['Tally Prime'],
        rawDescription: 'Manage GST returns, Tally Prime entries, and monthly TDS filings.',
      })
      .expect(201);
    vacancyId = vacRes.body.id;

    await request(app.getHttpServer())
      .post(`/api/v1/vacancies/${vacancyId}/submit`)
      .set('Authorization', `Bearer ${employerToken}`)
      .expect((r) => expect([200, 201]).toContain(r.status));

    await request(app.getHttpServer())
      .post(`/api/v1/vacancies/${vacancyId}/review`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .expect((r) => expect([200, 201]).toContain(r.status));

    await request(app.getHttpServer())
      .post(`/api/v1/vacancies/${vacancyId}/approve`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .expect((r) => expect([200, 201]).toContain(r.status));

    await request(app.getHttpServer())
      .post(`/api/v1/vacancies/${vacancyId}/publish`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .expect((r) => expect([200, 201]).toContain(r.status));

    await request(app.getHttpServer())
      .post(`/api/v1/vacancies/${vacancyId}/accept`)
      .set('Authorization', `Bearer ${hrToken}`)
      .set('Idempotency-Key', 'p6-hr-accept-1')
      .expect((r) => expect([200, 201]).toContain(r.status));
  });

  it('Scenario 4-5: Razorpay ₹299 payment grants entitlement; unpaid applicant blocked (402)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${unpaidApplicantToken}`)
      .send({ vacancyId })
      .expect(402);

    await request(app.getHttpServer())
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${applicantToken}`)
      .set('Idempotency-Key', 'p6-order-1')
      .send({})
      .expect(201);

    const sig = createHmac('sha256', 'rzp_test_secret')
      .update('order_test_p6_001|pay_test_p6_001')
      .digest('hex');

    await request(app.getHttpServer())
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        orderId: 'order_test_p6_001',
        paymentId: 'pay_test_p6_001',
        signature: sig,
      })
      .expect(200);

    const appRes = await request(app.getHttpServer())
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ vacancyId })
      .expect(201);
    applicationId = appRes.body.application.id;
  });

  it('Scenario 6-9: HR screens & shortlists; Assessment + AI PENDING_REVIEW -> Approved + Interview consent', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/transition`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ to: 'HR_SCREENING', comment: 'Start HR screening' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/screening`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ outcome: 'PASS', notes: 'Strong Tally & GST', skillsVerified: ['GST'] })
      .expect((r) => expect([200, 201]).toContain(r.status));

    await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/transition`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ to: 'INTERVIEW_COMPLETED', comment: 'HR interview done' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/transition`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ to: 'EMPLOYER_SHORTLISTED', comment: 'Shortlisted for employer' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/share`)
      .set('Authorization', `Bearer ${hrToken}`)
      .expect((r) => expect([200, 201]).toContain(r.status));

    await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/transition`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ to: 'SELECTED', comment: 'Selected after final round' })
      .expect(200);

    // Assessment + AI visibility check
    const tplRes = await request(app.getHttpServer())
      .post('/api/v1/admin/assessment-templates')
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ title: 'GST Test', categoryCode: 'GST' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/assessment-templates/${tplRes.body.id}/versions`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({
        durationMinutes: 20,
        negativeMarking: 0.25,
        randomCount: 1,
        passPercent: 50,
        questions: [
          {
            id: 'q1',
            type: 'WRITTEN',
            prompt: 'Explain GSTR-2B ITC reconciliation.',
            maxMarks: 10,
            rubric: 'Mention GSTR-2B matching',
            modelAnswer: 'Input credit matched GSTR-2B',
          },
        ],
      })
      .expect(201);

    const attRes = await request(app.getHttpServer())
      .post(`/api/v1/assessments/${tplRes.body.id}/attempts`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .put(`/api/v1/attempts/${attRes.body.id}/answers/q1`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ value: 'Input credit matched GSTR-2B' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/attempts/${attRes.body.id}/submit`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(200);

    const evalDoc = await app.get(AiService).runEvaluationJob(attRes.body.id);

    // Applicant cannot see PENDING_REVIEW report
    const hiddenRes = await request(app.getHttpServer())
      .get(`/api/v1/attempts/${attRes.body.id}/ai-evaluation`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(200);
    expect(hiddenRes.body.data).toHaveLength(0);

    // HR approves -> visible to Applicant
    await request(app.getHttpServer())
      .post(`/api/v1/ai-evaluations/${String(evalDoc.id)}/review`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ approve: true })
      .expect(200);

    const visibleRes = await request(app.getHttpServer())
      .get(`/api/v1/attempts/${attRes.body.id}/ai-evaluation`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(200);
    expect(visibleRes.body.data).toHaveLength(1);

    // Interview consent gate
    const intRes = await request(app.getHttpServer())
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ applicationId, roundType: 'HR_SCREENING', scheduledAt: '2026-11-26T10:00:00.000Z' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/interviews/${intRes.body.id}/recording/start`)
      .set('Authorization', `Bearer ${hrToken}`)
      .expect(409);

    await request(app.getHttpServer())
      .post(`/api/v1/interviews/${intRes.body.id}/consent`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ textVersion: 'v1.0' })
      .expect(200);
  });

  it('Scenario 10-13: Offer release -> Accept -> DOJ joining gate -> Cooling verify -> Commission & Dual-Control Payout', async () => {
    const offerRes = await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/offer`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        offeredCtcLPA: 4.2,
        offeredSalaryMonthly: 35000,
        dateOfJoining: '2026-12-01T00:00:00.000Z',
      })
      .expect(201);
    offerId = offerRes.body.id;

    const acceptRes = await request(app.getHttpServer())
      .post(`/api/v1/offers/${offerId}/accept`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(200);
    placementId = acceptRes.body.placement.id;

    // Cannot confirm before DOJ
    await request(app.getHttpServer())
      .post(`/api/v1/placements/${placementId}/confirm-joining`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(422);

    // Advance clock to DOJ
    fakeClock.setNow(new Date('2026-12-01T09:00:00.000Z'));

    await request(app.getHttpServer())
      .post(`/api/v1/placements/${placementId}/confirm-joining`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(200);

    const joinRes = await request(app.getHttpServer())
      .post(`/api/v1/placements/${placementId}/confirm-joining`)
      .set('Authorization', `Bearer ${employerToken}`)
      .expect(200);
    expect(joinRes.body.status).toBe('IN_COOLING_PERIOD');

    // Vacancy should be FILLED
    const vacAfter = await request(app.getHttpServer())
      .get(`/api/v1/vacancies/${vacancyId}`)
      .set('Authorization', `Bearer ${employerToken}`)
      .expect(200);
    expect(vacAfter.body.status).toBe('FILLED');

    // Admin verifies VERIFIED_SUCCESSFUL -> creates commission
    await request(app.getHttpServer())
      .post(`/api/v1/admin/placements/${placementId}/verify`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ outcome: 'VERIFIED_SUCCESSFUL', notes: '7-day retention verified' })
      .expect(200);

    const hrCommRes = await request(app.getHttpServer())
      .get('/api/v1/hr/me/commissions')
      .set('Authorization', `Bearer ${hrToken}`)
      .expect(200);
    expect(hrCommRes.body.data).toHaveLength(1);
    commissionId = hrCommRes.body.data[0].id;
    expect(hrCommRes.body.data[0].fundingStatus).toBe('UNFUNDED');

    // COMMISSIONS_LIVE=false blocks approval (422)
    await request(app.getHttpServer())
      .post(`/api/v1/admin/commissions/${commissionId}/approve`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .expect(422);

    // Enable COMMISSIONS_LIVE and fund commission for live payout test
    await request(app.getHttpServer())
      .put('/api/v1/admin/settings/COMMISSIONS_LIVE')
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ value: 'true' })
      .expect(200);

    await app
      .get<Model<HrCommissionDocument>>(getModelToken(HrCommission.name))
      .updateOne({ _id: new Types.ObjectId(commissionId) }, { $set: { fundingStatus: 'FUNDED' } })
      .exec();

    await request(app.getHttpServer())
      .post(`/api/v1/admin/commissions/${commissionId}/approve`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .expect(200);

    const batchRes = await request(app.getHttpServer())
      .post('/api/v1/admin/payouts')
      .set('Authorization', `Bearer ${admin1Token}`)
      .set('Idempotency-Key', 'p6-batch-1')
      .send({ commissionIds: [commissionId] })
      .expect(201);
    batchId = batchRes.body.id;

    // Same admin cannot authorise (dual control -> 403)
    await request(app.getHttpServer())
      .post(`/api/v1/admin/payouts/${batchId}/authorise`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .expect(403);

    // Different admin authorises
    await request(app.getHttpServer())
      .post(`/api/v1/admin/payouts/${batchId}/authorise`)
      .set('Authorization', `Bearer ${admin2Token}`)
      .expect(200);

    const paidRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/payouts/${batchId}/mark-paid`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ reference: 'UTR-2026-P6-001' })
      .expect(200);
    expect(paidRes.body.status).toBe('PAID');
  });

  it('Scenario 14-15: Notifications, Complaints, Stepway, Admin Reports CSV, Audit Logs & explain() indexes', async () => {
    const notifRes = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(200);
    expect(notifRes.body.data.length).toBeGreaterThanOrEqual(1);

    await request(app.getHttpServer())
      .post('/api/v1/notifications/readall')
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(200);

    const compRes = await request(app.getHttpServer())
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ subject: 'Test query', description: 'Need confirmation on onboarding docs.' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/complaints/${compRes.body.id}/resolve`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ status: 'RESOLVED', resolutionNotes: 'Confirmed via email' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/referrals/stepway')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ track: 'GST_TDS_MASTERY' })
      .expect(201);

    const overviewRes = await request(app.getHttpServer())
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${admin1Token}`)
      .expect(200);
    expect(overviewRes.body.metrics.financials.applicantRevenue).toBe(299);

    const csvRes = await request(app.getHttpServer())
      .get('/api/v1/admin/reports/collections?format=csv')
      .set('Authorization', `Bearer ${admin1Token}`)
      .expect(200);
    expect(csvRes.text).toContain('totalPaise');

    await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${admin1Token}`)
      .expect(200);

    // Hot query explain() index check
    const appExplain = await app
      .get<Model<ApplicationDocument>>(getModelToken(Application.name))
      .find({ vacancyId: new Types.ObjectId(vacancyId), currentStatus: 'JOINED' })
      .explain('executionStats');
    expect(JSON.stringify(appExplain)).toContain('IXSCAN');

    const vacExplain = await app
      .get<Model<VacancyDocument>>(getModelToken(Vacancy.name))
      .find({ status: 'FILLED', district: 'Visakhapatnam' })
      .explain('executionStats');
    expect(JSON.stringify(vacExplain)).toContain('IXSCAN');
  });
});
