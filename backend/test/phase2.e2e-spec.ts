import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { getModelToken } from '@nestjs/mongoose';
import cookieParser from 'cookie-parser';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import RedisMock from 'ioredis-mock';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Model } from 'mongoose';
import {
  ALLOCATION_QUEUE,
  AUTH_NOTIFICATIONS_QUEUE,
  REDIS_CLIENT,
} from '@common/constants/redis';
import { GlobalHttpExceptionFilter } from '@common/filters/http-exception.filter';
import { ALL_ADMIN_PERMISSIONS, Role } from '@common/constants/roles';
import { SettingsService } from '@modules/settings/settings.service';
import { UsersService } from '@modules/users/users.service';
import { CalendarService } from '@modules/calendar/calendar.service';
import { HrProfile, HrProfileDocument } from '@modules/users/schemas/hr-profile.schema';

describe('Phase 2 — Employers, HR Onboarding & Vacancies (e2e)', () => {
  let replSet: MongoMemoryReplSet;
  let app: INestApplication;
  let redisMock: InstanceType<typeof RedisMock>;
  let adminCookies: string[];
  let employer1Cookies: string[];
  let employer2Cookies: string[];
  let hrCookies: string[];
  let hrProfileId: string;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });

    process.env.NODE_ENV = 'test';
    process.env.PORT = '4000';
    process.env.MONGODB_URI = replSet.getUri('accountantcareer_phase2_test');
    process.env.REDIS_URL = 'redis://localhost:6379';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-32-chars-minimum-1234';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-32-chars-minimum-1234';
    process.env.AES_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    const { AppModule } = await import('../src/app.module');
    redisMock = new RedisMock();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(REDIS_CLIENT)
      .useValue(redisMock)
      .overrideProvider(getQueueToken(AUTH_NOTIFICATIONS_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'job-1' }) })
      .overrideProvider(getQueueToken(ALLOCATION_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'alloc-job-1' }) })
      .compile();

    app = moduleRef.createNestApplication();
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

    const emp1Reg = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'p2-emp1')
      .send({
        fullName: 'Sri Krishna Agro',
        email: 'emp1@srikrishna.com',
        phone: '9848022222',
        password: 'Password@123',
        role: 'EMPLOYER',
      })
      .expect(201);
    employer1Cookies = emp1Reg.headers['set-cookie'] as unknown as string[];

    const emp2Reg = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'p2-emp2')
      .send({
        fullName: 'Deccan Logistics',
        email: 'emp2@deccan.com',
        phone: '9848033333',
        password: 'Password@123',
        role: 'EMPLOYER',
      })
      .expect(201);
    employer2Cookies = emp2Reg.headers['set-cookie'] as unknown as string[];

    const hrReg = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'p2-hr1')
      .send({
        fullName: 'Ramesh Recruiter',
        email: 'ramesh.hr@gmail.com',
        phone: '9848044444',
        password: 'Password@123',
        role: 'HR_RECRUITER',
      })
      .expect(201);
    hrCookies = hrReg.headers['set-cookie'] as unknown as string[];
    hrProfileId = hrReg.body.user.associatedId as string;
  });

  afterAll(async () => {
    if (app) await app.close();
    if (redisMock) redisMock.disconnect();
    if (replSet) await replSet.stop();
  });

  it('manages employer profile, separate contacts, and presigned document upload', async () => {
    const server = app.getHttpServer();

    const updated = await request(server)
      .patch('/api/v1/employers/me')
      .set('Cookie', employer1Cookies)
      .send({
        organizationName: 'Sri Krishna Agro Pvt Ltd',
        district: 'Guntur',
        cityArea: 'Autonagar',
        officeAddress: 'Plot 45, Autonagar, Guntur',
        contactPerson: 'Srinivasa Rao',
        contactPhone: '9848022222',
        contactEmail: 'secret-hr@srikrishna.com',
      })
      .expect(200);

    expect(updated.body.organizationName).toBe('Sri Krishna Agro Pvt Ltd');
    expect(updated.body.contact.officeAddress).toBe('Plot 45, Autonagar, Guntur');

    const docRes = await request(server)
      .post('/api/v1/employers/me/documents')
      .set('Cookie', employer1Cookies)
      .send({
        fileName: 'gst-cert.pdf',
        contentType: 'application/pdf',
        documentType: 'GST_CERTIFICATE',
      })
      .expect(201);
    expect(docRes.body.uploadUrl).toBe('/api/v1/files');
    expect(docRes.body.key).toContain('employers/');
    expect(docRes.body.key).toContain('gst-cert.pdf');
  });

  it('encrypts HR bank & PAN at rest, masks responses, and audits HR approve/reject', async () => {
    const server = app.getHttpServer();

    const bankRes = await request(server)
      .patch('/api/v1/hr/me/bank')
      .set('Cookie', hrCookies)
      .send({
        bankAccountName: 'Ramesh Kumar K',
        bankAccountNumber: '50100234567890',
        bankIfsc: 'HDFC0001234',
        panNumber: 'ABCDE1234F',
      })
      .expect(200);

    expect(bankRes.body.bankAccountNumber).toBe('****7890');
    expect(bankRes.body.panNumber).toBe('****234F');
    expect(bankRes.body.bankAccountNumberEnc).toBeUndefined();
    expect(bankRes.body.panNumberEnc).toBeUndefined();

    // Verify encrypted in DB
    const hrModel = app.get<Model<HrProfileDocument>>(getModelToken(HrProfile.name));
    const rawHr = await hrModel.findById(hrProfileId).exec();
    expect(rawHr?.bankAccountNumberEnc).toBeDefined();
    expect(rawHr?.bankAccountNumberEnc).not.toContain('50100234567890');
    expect(rawHr?.panNumberEnc).not.toContain('ABCDE1234F');

    // Admin lists pending HR and approves
    const pendingList = await request(server)
      .get('/api/v1/admin/hr?filter[approvalStatus]=PENDING')
      .set('Cookie', adminCookies)
      .expect(200);
    expect(pendingList.body.data.length).toBeGreaterThanOrEqual(1);

    const approveRes = await request(server)
      .post(`/api/v1/admin/hr/${hrProfileId}/approve`)
      .set('Cookie', adminCookies)
      .send({ reason: 'KYC verified' })
      .expect(201);
    expect(approveRes.body.approvalStatus).toBe('APPROVED');

    // Audit log written
    const auditRes = await request(server)
      .get('/api/v1/audit-logs?q=HR_RECRUITER_APPROVED')
      .set('Cookie', adminCookies)
      .expect(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it('enforces vacancy lifecycle, 409 on invalid transitions, 404 cross-employer, and contact shielding', async () => {
    const server = app.getHttpServer();

    // 1. Create DRAFT
    const draftRes = await request(server)
      .post('/api/v1/vacancies')
      .set('Cookie', employer1Cookies)
      .send({
        jobTitle: 'Senior Accountant — Tally Prime',
        category: 'Senior Accountant',
        state: 'Andhra Pradesh',
        district: 'Guntur',
        cityArea: 'Autonagar',
        salaryMinLPA: 3.6,
        salaryMaxLPA: 5.4,
        requiredQualification: 'B.Com (Bachelor of Commerce)',
        accountingSkills: ['GST 3B Filing', 'Balance Sheet Finalization'],
        softwareRequirements: ['Tally Prime', 'Advanced MS Excel'],
        rawDescription: 'Manage Tally Prime entries, GST returns, and monthly BRS.',
      })
      .expect(201);

    const vacancyId = draftRes.body.id as string;
    expect(draftRes.body.status).toBe('DRAFT');
    expect(draftRes.body.publicRef).toMatch(/^AC-VAC-\d{4}-\d{4}$/);

    // 2. Cross-employer access -> 404
    await request(server)
      .patch(`/api/v1/vacancies/${vacancyId}`)
      .set('Cookie', employer2Cookies)
      .send({ jobTitle: 'Hacked Title' })
      .expect(404);

    await request(server)
      .post(`/api/v1/vacancies/${vacancyId}/submit`)
      .set('Cookie', employer2Cookies)
      .expect(404);

    await request(server)
      .get(`/api/v1/vacancies/${vacancyId}/history`)
      .set('Cookie', employer2Cookies)
      .expect(404);

    // 3. Invalid transitions -> 409
    const invalidDraftPublish = await request(server)
      .post(`/api/v1/vacancies/${vacancyId}/publish`)
      .set('Cookie', adminCookies)
      .expect(409);
    expect(invalidDraftPublish.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    // 4. Submit -> Review -> Approve -> Publish
    await request(server)
      .post(`/api/v1/vacancies/${vacancyId}/submit`)
      .set('Cookie', employer1Cookies)
      .expect(200);

    // Editing after submit -> 409
    await request(server)
      .patch(`/api/v1/vacancies/${vacancyId}`)
      .set('Cookie', employer1Cookies)
      .send({ jobTitle: 'Too Late' })
      .expect(409);

    // Invalid SUBMITTED -> PUBLISHED -> 409
    await request(server)
      .post(`/api/v1/vacancies/${vacancyId}/publish`)
      .set('Cookie', adminCookies)
      .expect(409);

    await request(server)
      .post(`/api/v1/vacancies/${vacancyId}/review`)
      .set('Cookie', adminCookies)
      .expect(200);

    await request(server)
      .post(`/api/v1/vacancies/${vacancyId}/approve`)
      .set('Cookie', adminCookies)
      .expect(200);

    const publishedRes = await request(server)
      .post(`/api/v1/vacancies/${vacancyId}/publish`)
      .set('Cookie', adminCookies)
      .expect(200);
    expect(publishedRes.body.status).toBe('PUBLISHED');
    expect(publishedRes.body.publishedAt).toBeDefined();

    // 5. Public list & details NEVER contain contact fields
    const publicList = await request(server)
      .get('/api/v1/vacancies?district=Guntur')
      .expect(200);
    expect(publicList.body.data).toHaveLength(1);
    expect(JSON.stringify(publicList.body)).not.toContain('secret-hr@srikrishna.com');
    expect(JSON.stringify(publicList.body)).not.toContain('Plot 45, Autonagar');

    const publicDetails = await request(server)
      .get(`/api/v1/vacancies/${vacancyId}`)
      .expect(200);
    expect(publicDetails.body.isConfidentialShieldActive).toBe(true);
    expect(publicDetails.body.employerContacts).toBeUndefined();
    expect(JSON.stringify(publicDetails.body)).not.toContain('secret-hr@srikrishna.com');

    // Owner employer and Admin DO get employerContacts
    const ownerDetails = await request(server)
      .get(`/api/v1/vacancies/${vacancyId}`)
      .set('Cookie', employer1Cookies)
      .expect(200);
    expect(ownerDetails.body.isConfidentialShieldActive).toBe(false);
    expect(ownerDetails.body.employerContacts.contactEmail).toBe('secret-hr@srikrishna.com');

    const adminDetails = await request(server)
      .get(`/api/v1/vacancies/${vacancyId}`)
      .set('Cookie', adminCookies)
      .expect(200);
    expect(adminDetails.body.employerContacts.contactEmail).toBe('secret-hr@srikrishna.com');

    // History has 5 entries
    const historyRes = await request(server)
      .get(`/api/v1/vacancies/${vacancyId}/history`)
      .set('Cookie', employer1Cookies)
      .expect(200);
    expect(historyRes.body.data).toHaveLength(5);

    // Admin overview includes counts
    const overviewRes = await request(server)
      .get('/api/v1/admin/overview')
      .set('Cookie', adminCookies)
      .expect(200);
    expect(overviewRes.body.metrics.vacanciesByStatus.PUBLISHED).toBe(1);
    expect(overviewRes.body.metrics.hrsByApprovalStatus.APPROVED).toBe(1);
  });
});
