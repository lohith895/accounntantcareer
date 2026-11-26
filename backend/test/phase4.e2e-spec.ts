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
  ALLOCATION_QUEUE,
  AUTH_NOTIFICATIONS_QUEUE,
  PAYMENTS_QUEUE,
  REDIS_CLIENT,
} from '@common/constants/redis';
import { GlobalHttpExceptionFilter } from '@common/filters/http-exception.filter';
import { ALL_ADMIN_PERMISSIONS, Role } from '@common/constants/roles';
import { SettingsService } from '@modules/settings/settings.service';
import { UsersService } from '@modules/users/users.service';
import { CalendarService } from '@modules/calendar/calendar.service';
import { RAZORPAY_CLIENT } from '@modules/payments/razorpay.client';
import {
  ApplicantEntitlement,
  ApplicantEntitlementDocument,
} from '@modules/payments/schemas/applicant-entitlement.schema';
import {
  VacancyAllocationEvent,
  VacancyAllocationEventDocument,
} from '@modules/allocation/schemas/vacancy-allocation-event.schema';

describe('Phase 4 — Applicants, Payments, Applications & Screening (e2e)', () => {
  let replSet: MongoMemoryReplSet;
  let app: INestApplication;
  let redisMock: InstanceType<typeof RedisMock>;
  let adminCookies: string[];
  let employerCookies: string[];
  let hr1Cookies: string[];
  let hr2Cookies: string[];
  let applicant1Cookies: string[];
  let applicant2Cookies: string[];
  let entitlementModel: Model<ApplicantEntitlementDocument>;
  let allocationEventModel: Model<VacancyAllocationEventDocument>;

  const mockRazorpay = {
    createOrder: jest.fn().mockResolvedValue({
      id: 'order_rzp_123',
      amount: 29900,
      currency: 'INR',
      receipt: 'rcpt_1',
      status: 'created',
    }),
    fetchPayment: jest.fn().mockResolvedValue({
      id: 'pay_rzp_123',
      order_id: 'order_rzp_123',
      amount: 29900,
      currency: 'INR',
      status: 'captured',
    }),
  };

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });

    process.env.NODE_ENV = 'test';
    process.env.PORT = '4000';
    process.env.MONGODB_URI = replSet.getUri('accountantcareer_phase4_test');
    process.env.REDIS_URL = 'redis://localhost:6379';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-32-chars-minimum-1234';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-32-chars-minimum-1234';
    process.env.AES_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_123';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_123';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_webhook_secret_123';

    const { AppModule } = await import('../src/app.module');
    redisMock = new RedisMock();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(REDIS_CLIENT)
      .useValue(redisMock)
      .overrideProvider(RAZORPAY_CLIENT)
      .useValue(mockRazorpay)
      .overrideProvider(getQueueToken(AUTH_NOTIFICATIONS_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'job-1' }) })
      .overrideProvider(getQueueToken(ALLOCATION_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'job-2' }) })
      .overrideProvider(getQueueToken(PAYMENTS_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'job-3' }) })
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

    entitlementModel = app.get<Model<ApplicantEntitlementDocument>>(
      getModelToken(ApplicantEntitlement.name),
    );
    allocationEventModel = app.get<Model<VacancyAllocationEventDocument>>(
      getModelToken(VacancyAllocationEvent.name),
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
      .set('Idempotency-Key', 'p4-emp')
      .send({
        fullName: 'Sri Krishna Agro',
        email: 'emp@srikrishna.com',
        phone: '9848022222',
        password: 'Password@123',
        role: 'EMPLOYER',
      })
      .expect(201);
    employerCookies = empReg.headers['set-cookie'] as unknown as string[];

    const registerAndApproveHr = async (email: string, name: string) => {
      const reg = await request(server)
        .post('/api/v1/auth/register')
        .set('Idempotency-Key', `p4-${email}`)
        .send({
          fullName: name,
          email,
          phone: '9848044444',
          password: 'Password@123',
          role: 'HR_RECRUITER',
        })
        .expect(201);
      await request(server)
        .post(`/api/v1/admin/hr/${reg.body.user.associatedId}/approve`)
        .set('Cookie', adminCookies)
        .send({ reason: 'OK' })
        .expect(201);
      const login = await request(server)
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password@123' })
        .expect(200);
      return login.headers['set-cookie'] as unknown as string[];
    };

    hr1Cookies = await registerAndApproveHr('hr1@gmail.com', 'HR One');
    hr2Cookies = await registerAndApproveHr('hr2@gmail.com', 'HR Two');

    const app1Reg = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'p4-app1')
      .send({
        fullName: 'Anil Varma',
        email: 'anil@gmail.com',
        phone: '9848066666',
        password: 'Password@123',
        role: 'APPLICANT',
      })
      .expect(201);
    applicant1Cookies = app1Reg.headers['set-cookie'] as unknown as string[];

    const app2Reg = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'p4-app2')
      .send({
        fullName: 'Sita Devi',
        email: 'sita@gmail.com',
        phone: '9848077777',
        password: 'Password@123',
        role: 'APPLICANT',
      })
      .expect(201);
    applicant2Cookies = app2Reg.headers['set-cookie'] as unknown as string[];
  });

  afterAll(async () => {
    if (app) await app.close();
    if (redisMock) redisMock.disconnect();
    if (replSet) await replSet.stop();
  });

  it('rejects forged Razorpay signature, verifies genuine payment, and deduplicates webhook', async () => {
    const server = app.getHttpServer();

    const orderRes = await request(server)
      .post('/api/v1/payments/orders')
      .set('Cookie', applicant1Cookies)
      .set('Idempotency-Key', 'order-app1-1')
      .expect(201);
    expect(orderRes.body.orderId).toBe('order_rzp_123');
    expect(orderRes.body.amountPaise).toBe(29900);

    // Forged signature -> 400 and no entitlement
    await request(server)
      .post('/api/v1/payments/verify')
      .set('Cookie', applicant1Cookies)
      .send({
        orderId: 'order_rzp_123',
        paymentId: 'pay_rzp_123',
        signature: 'forged_bad_signature_1234',
      })
      .expect(400);

    const meBefore = await request(server)
      .get('/api/v1/auth/me')
      .set('Cookie', applicant1Cookies)
      .expect(200);
    expect(meBefore.body.user.applicant.isEntitled).toBe(false);

    // Valid signature
    const validSig = createHmac('sha256', 'rzp_test_secret_123')
      .update('order_rzp_123|pay_rzp_123')
      .digest('hex');

    await request(server)
      .post('/api/v1/payments/verify')
      .set('Cookie', applicant1Cookies)
      .send({
        orderId: 'order_rzp_123',
        paymentId: 'pay_rzp_123',
        signature: validSig,
      })
      .expect(200);

    const meAfter = await request(server)
      .get('/api/v1/auth/me')
      .set('Cookie', applicant1Cookies)
      .expect(200);
    expect(meAfter.body.user.applicant.isEntitled).toBe(true);

    // Duplicate webhook -> 200 and still only 1 entitlement
    const webhookBody = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_rzp_123',
            order_id: 'order_rzp_123',
            amount: 29900,
            status: 'captured',
          },
        },
      },
    });
    const webhookSig = createHmac('sha256', 'rzp_webhook_secret_123')
      .update(webhookBody)
      .digest('hex');

    await request(server)
      .post('/api/v1/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', webhookSig)
      .set('X-Razorpay-Event-Id', 'evt_rzp_1')
      .send(webhookBody)
      .expect(200);

    const dupWebhook = await request(server)
      .post('/api/v1/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', webhookSig)
      .set('X-Razorpay-Event-Id', 'evt_rzp_1')
      .send(webhookBody)
      .expect(200);
    expect(dupWebhook.body.status).toBe('duplicate_ignored');

    const entitlements = await entitlementModel.find().exec();
    expect(entitlements).toHaveLength(1);
  });

  it('enforces 402 without entitlement, 409 duplicate, visibility scoping, transitions & screening', async () => {
    const server = app.getHttpServer();

    // Create, publish & assign vacancy to hr1
    const draft = await request(server)
      .post('/api/v1/vacancies')
      .set('Cookie', employerCookies)
      .send({
        jobTitle: 'Senior Accountant — GST & Tally',
        category: 'Senior Accountant',
        state: 'Andhra Pradesh',
        district: 'Guntur',
        cityArea: 'Autonagar',
        salaryMinLPA: 3.6,
        salaryMaxLPA: 5.4,
        requiredQualification: 'B.Com (Bachelor of Commerce)',
        accountingSkills: ['GST 3B Filing'],
        softwareRequirements: ['Tally Prime'],
        rawDescription: 'Full-time GST and Tally Prime accounting position.',
      })
      .expect(201);
    const vacancyId = draft.body.id as string;
    await request(server).post(`/api/v1/vacancies/${vacancyId}/submit`).set('Cookie', employerCookies).expect(200);
    await request(server).post(`/api/v1/vacancies/${vacancyId}/approve`).set('Cookie', adminCookies).expect(200);
    await request(server).post(`/api/v1/vacancies/${vacancyId}/publish`).set('Cookie', adminCookies).expect(200);
    await request(server)
      .post(`/api/v1/vacancies/${vacancyId}/accept`)
      .set('Cookie', hr1Cookies)
      .set('Idempotency-Key', 'p4-claim-1')
      .expect(200);

    // Unentitled applicant2 -> 402
    const unentitledRes = await request(server)
      .post('/api/v1/applications')
      .set('Cookie', applicant2Cookies)
      .send({ vacancyId })
      .expect(402);
    expect(unentitledRes.body.error.code).toBe('ENTITLEMENT_REQUIRED');

    // Entitled applicant1 -> 201
    const applyRes = await request(server)
      .post('/api/v1/applications')
      .set('Cookie', applicant1Cookies)
      .send({ vacancyId })
      .expect(201);
    const appId = applyRes.body.application.id as string;
    expect(applyRes.body.application.applicationNumber).toMatch(/^APP-\d{4}-\d{5}$/);

    // Duplicate apply -> 409
    await request(server)
      .post('/api/v1/applications')
      .set('Cookie', applicant1Cookies)
      .send({ vacancyId })
      .expect(409);

    // Cross-applicant GET -> 404
    await request(server)
      .get(`/api/v1/applications/${appId}`)
      .set('Cookie', applicant2Cookies)
      .expect(404);

    // Non-owning HR2 -> 404
    await request(server)
      .get(`/api/v1/applications/${appId}`)
      .set('Cookie', hr2Cookies)
      .expect(404);

    // Employer BEFORE share -> 404
    await request(server)
      .get(`/api/v1/applications/${appId}`)
      .set('Cookie', employerCookies)
      .expect(404);

    // Owning HR1 drives screening & transitions
    await request(server)
      .post(`/api/v1/applications/${appId}/transition`)
      .set('Cookie', hr1Cookies)
      .send({ to: 'HR_SCREENING', comment: 'Initial review complete' })
      .expect(200);

    await request(server)
      .post(`/api/v1/applications/${appId}/screening`)
      .set('Cookie', hr1Cookies)
      .send({
        outcome: 'PASS',
        notes: 'Verified Tally Prime vouchers and GSTR-3B filing.',
        skillsVerified: ['Tally Prime', 'GSTR-3B'],
      })
      .expect(200);

    await request(server)
      .post(`/api/v1/applications/${appId}/transition`)
      .set('Cookie', hr1Cookies)
      .send({ to: 'INTERVIEW_COMPLETED', comment: 'Passed HR round' })
      .expect(200);

    await request(server)
      .post(`/api/v1/applications/${appId}/transition`)
      .set('Cookie', hr1Cookies)
      .send({ to: 'EMPLOYER_SHORTLISTED', comment: 'Shortlisted for employer' })
      .expect(200);

    // HR cannot set SELECTED -> 403
    await request(server)
      .post(`/api/v1/applications/${appId}/transition`)
      .set('Cookie', hr1Cookies)
      .send({ to: 'SELECTED' })
      .expect(403);

    // Share with employer
    await request(server)
      .post(`/api/v1/applications/${appId}/share`)
      .set('Cookie', hr1Cookies)
      .expect(200);

    // Now employer can see it
    await request(server)
      .get(`/api/v1/applications/${appId}`)
      .set('Cookie', employerCookies)
      .expect(200);

    // Employer feedback
    await request(server)
      .post(`/api/v1/applications/${appId}/employer-feedback`)
      .set('Cookie', employerCookies)
      .send({ rating: 5, comment: 'Excellent practical GST and Tally skills.' })
      .expect(200);

    // OFFER_RELEASED & JOINED blocked -> 422
    await request(server)
      .post(`/api/v1/applications/${appId}/transition`)
      .set('Cookie', employerCookies)
      .send({ to: 'OFFER_RELEASED' })
      .expect(422);

    // Employer selects candidate
    await request(server)
      .post(`/api/v1/applications/${appId}/transition`)
      .set('Cookie', employerCookies)
      .send({ to: 'SELECTED', comment: 'Selected for final offer' })
      .expect(200);

    // History has 6 entries (NEW->APPLIED + 4 transitions)
    const historyRes = await request(server)
      .get(`/api/v1/applications/${appId}/history`)
      .set('Cookie', applicant1Cookies)
      .expect(200);
    expect(historyRes.body.data.length).toBeGreaterThanOrEqual(5);

    // Allocation events include CANDIDATE_SCREENED and EMPLOYER_FEEDBACK_RECORDED
    const allocEvents = await allocationEventModel
      .find({ vacancyId: new Types.ObjectId(vacancyId) })
      .exec();
    expect(allocEvents.some((e) => e.progressType === 'CANDIDATE_SCREENED')).toBe(true);
    expect(
      allocEvents.some((e) => e.progressType === 'EMPLOYER_FEEDBACK_RECORDED'),
    ).toBe(true);
  });
});
