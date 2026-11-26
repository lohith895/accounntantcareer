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
  ALLOCATION_QUEUE,
  AUTH_NOTIFICATIONS_QUEUE,
  REDIS_CLIENT,
} from '@common/constants/redis';
import { GlobalHttpExceptionFilter } from '@common/filters/http-exception.filter';
import { ALL_ADMIN_PERMISSIONS, Role } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { SettingsService } from '@modules/settings/settings.service';
import { UsersService } from '@modules/users/users.service';
import { CalendarService } from '@modules/calendar/calendar.service';
import { AllocationService } from '@modules/allocation/allocation.service';
import {
  VacancyAssignment,
  VacancyAssignmentDocument,
} from '@modules/allocation/schemas/vacancy-assignment.schema';
import {
  VacancyAllocationEvent,
  VacancyAllocationEventDocument,
} from '@modules/allocation/schemas/vacancy-allocation-event.schema';
import { HrProfile, HrProfileDocument } from '@modules/users/schemas/hr-profile.schema';
import { Holiday, HolidayDocument } from '@modules/calendar/schemas/holiday.schema';

class FakeClock implements Clock {
  private current = new Date('2026-11-02T09:00:00.000Z'); // Monday

  now(): Date {
    return new Date(this.current.getTime());
  }

  set(date: Date): void {
    this.current = new Date(date.getTime());
  }

  advanceHours(hours: number): void {
    this.current = new Date(this.current.getTime() + hours * 60 * 60 * 1000);
  }
}

describe('Phase 3 — Vacancy Allocation Engine (e2e)', () => {
  let replSet: MongoMemoryReplSet;
  let app: INestApplication;
  let redisMock: InstanceType<typeof RedisMock>;
  let fakeClock: FakeClock;
  let adminCookies: string[];
  let employerCookies: string[];
  let hrModel: Model<HrProfileDocument>;
  let assignmentModel: Model<VacancyAssignmentDocument>;
  let eventModel: Model<VacancyAllocationEventDocument>;
  let holidayModel: Model<HolidayDocument>;
  let allocationService: AllocationService;

  const createPublishedVacancy = async (title: string): Promise<string> => {
    const server = app.getHttpServer();
    const draft = await request(server)
      .post('/api/v1/vacancies')
      .set('Cookie', employerCookies)
      .send({
        jobTitle: title,
        category: 'Senior Accountant',
        state: 'Andhra Pradesh',
        district: 'Guntur',
        cityArea: 'Autonagar',
        salaryMinLPA: 3.6,
        salaryMaxLPA: 5.4,
        requiredQualification: 'B.Com (Bachelor of Commerce)',
        accountingSkills: ['GST 3B Filing', 'Balance Sheet Finalization'],
        softwareRequirements: ['Tally Prime'],
        rawDescription: 'Handle Tally Prime accounting, GST 3B returns, and BRS.',
      })
      .expect(201);
    const id = draft.body.id as string;
    await request(server).post(`/api/v1/vacancies/${id}/submit`).set('Cookie', employerCookies).expect(200);
    await request(server).post(`/api/v1/vacancies/${id}/approve`).set('Cookie', adminCookies).expect(200);
    await request(server).post(`/api/v1/vacancies/${id}/publish`).set('Cookie', adminCookies).expect(200);
    return id;
  };

  const createApprovedHr = async (
    email: string,
    fullName: string,
  ): Promise<{ cookies: string[]; hrId: string }> => {
    const server = app.getHttpServer();
    const reg = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', `reg-${email}`)
      .send({
        fullName,
        email,
        phone: '9848044444',
        password: 'Password@123',
        role: 'HR_RECRUITER',
      })
      .expect(201);
    const hrId = reg.body.user.associatedId as string;
    await request(server)
      .post(`/api/v1/admin/hr/${hrId}/approve`)
      .set('Cookie', adminCookies)
      .send({ reason: 'Approved for test' })
      .expect(201);

    const login = await request(server)
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password@123' })
      .expect(200);
    return {
      cookies: login.headers['set-cookie'] as unknown as string[],
      hrId,
    };
  };

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });

    process.env.NODE_ENV = 'test';
    process.env.PORT = '4000';
    process.env.MONGODB_URI = replSet.getUri('accountantcareer_phase3_test');
    process.env.REDIS_URL = 'redis://localhost:6379';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-32-chars-minimum-1234';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-32-chars-minimum-1234';
    process.env.AES_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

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
      .overrideProvider(getQueueToken(AUTH_NOTIFICATIONS_QUEUE))
      .useValue({ add: jest.fn().mockResolvedValue({ id: 'auth-job-1' }) })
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

    hrModel = app.get<Model<HrProfileDocument>>(getModelToken(HrProfile.name));
    assignmentModel = app.get<Model<VacancyAssignmentDocument>>(
      getModelToken(VacancyAssignment.name),
    );
    eventModel = app.get<Model<VacancyAllocationEventDocument>>(
      getModelToken(VacancyAllocationEvent.name),
    );
    holidayModel = app.get<Model<HolidayDocument>>(getModelToken(Holiday.name));
    allocationService = app.get(AllocationService);

    await assignmentModel.syncIndexes();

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
      .set('Idempotency-Key', 'p3-emp')
      .send({
        fullName: 'Sri Krishna Agro',
        email: 'emp@srikrishna.com',
        phone: '9848022222',
        password: 'Password@123',
        role: 'EMPLOYER',
      })
      .expect(201);
    employerCookies = empReg.headers['set-cookie'] as unknown as string[];
  });

  afterAll(async () => {
    if (app) await app.close();
    if (redisMock) redisMock.disconnect();
    if (replSet) await replSet.stop();
  });

  it('CONCURRENCY: 50 parallel accepts on one vacancy -> exactly 1 live assignment', async () => {
    const server = app.getHttpServer();
    const vacancyId = await createPublishedVacancy('50-Way Race Accountant');

    const hrs = await Promise.all(
      Array.from({ length: 50 }, (_, idx) =>
        createApprovedHr(`racehr${idx}@gmail.com`, `Race HR ${idx}`),
      ),
    );

    const results = await Promise.all(
      hrs.map((hr, idx) =>
        request(server)
          .post(`/api/v1/vacancies/${vacancyId}/accept`)
          .set('Cookie', hr.cookies)
          .set('Idempotency-Key', `race-key-${idx}`),
      ),
    );

    const successes = results.filter((r) => r.status === 200);
    const conflicts = results.filter((r) => r.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(49);

    const liveAssignments = await assignmentModel
      .find({ vacancyId: new Types.ObjectId(vacancyId), isLive: true })
      .exec();
    expect(liveAssignments).toHaveLength(1);
  });

  it('CONCURRENCY: One HR claiming 2 vacancies in parallel -> one 200, one 422', async () => {
    const server = app.getHttpServer();
    const vacA = await createPublishedVacancy('Parallel A Accountant');
    const vacB = await createPublishedVacancy('Parallel B Accountant');
    const hr = await createApprovedHr('parallel-hr@gmail.com', 'Parallel HR');

    const [resA, resB] = await Promise.all([
      request(server)
        .post(`/api/v1/vacancies/${vacA}/accept`)
        .set('Cookie', hr.cookies)
        .set('Idempotency-Key', 'par-a'),
      request(server)
        .post(`/api/v1/vacancies/${vacB}/accept`)
        .set('Cookie', hr.cookies)
        .set('Idempotency-Key', 'par-b'),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 422]);

    const updatedHr = await hrModel.findById(hr.hrId).exec();
    expect(updatedHr?.activeVacanciesCount).toBe(1);
  });

  it('Idempotency-Key replay returns original 200 and unlocks employer contacts for owning HR', async () => {
    const server = app.getHttpServer();
    const vacId = await createPublishedVacancy('Idempotent Accountant');
    const hr = await createApprovedHr('idem-hr@gmail.com', 'Idem HR');

    const first = await request(server)
      .post(`/api/v1/vacancies/${vacId}/accept`)
      .set('Cookie', hr.cookies)
      .set('Idempotency-Key', 'idem-accept-1')
      .expect(200);

    const replay = await request(server)
      .post(`/api/v1/vacancies/${vacId}/accept`)
      .set('Cookie', hr.cookies)
      .set('Idempotency-Key', 'idem-accept-1')
      .expect(200);

    expect(replay.body.assignment.id).toBe(first.body.assignment.id);

    // Owning HR can read employerContacts
    const details = await request(server)
      .get(`/api/v1/vacancies/${vacId}`)
      .set('Cookie', hr.cookies)
      .expect(200);
    expect(details.body.isConfidentialShieldActive).toBe(false);
    expect(details.body.employerContacts).toBeDefined();

    // Progress logging validation (<20 chars rejected) & PROVISIONAL -> ACTIVE
    await request(server)
      .post(`/api/v1/vacancies/${vacId}/progress`)
      .set('Cookie', hr.cookies)
      .send({ type: 'EMPLOYER_CONTACTED', note: 'Too short' })
      .expect(400);

    const progressRes = await request(server)
      .post(`/api/v1/vacancies/${vacId}/progress`)
      .set('Cookie', hr.cookies)
      .send({
        type: 'REQUIREMENTS_CONFIRMED',
        note: 'Called Srinivasa Rao and confirmed Tally Prime + GSTR-3B scope.',
      })
      .expect(200);
    expect(progressRes.body.assignment.state).toBe('ACTIVE');
  });

  it('Clock tests: 24h cooldown, 48h SLA release (idempotent), Fair Queue & working-day inactivity (skipping Sundays & holidays)', async () => {
    const server = app.getHttpServer();
    fakeClock.set(new Date('2026-11-02T09:00:00.000Z')); // Monday

    const vac1 = await createPublishedVacancy('Clock Vacancy 1');
    const vac2 = await createPublishedVacancy('Clock Vacancy 2');
    const hr = await createApprovedHr('clock-hr@gmail.com', 'Clock HR');

    // Claim vac1 at T=0
    const claim1 = await request(server)
      .post(`/api/v1/vacancies/${vac1}/accept`)
      .set('Cookie', hr.cookies)
      .set('Idempotency-Key', 'clock-1')
      .expect(200);
    const assignment1Id = claim1.body.assignment.id as string;

    // 23h later -> 24h cooldown blocks vac2 (422)
    fakeClock.advanceHours(23);
    await request(server)
      .post(`/api/v1/vacancies/${vac2}/accept`)
      .set('Cookie', hr.cookies)
      .set('Idempotency-Key', 'clock-2-fail')
      .expect(422);

    // Boost clock-hr scores so Fair Queue selects clock-hr first
    await hrModel
      .updateOne(
        { _id: new Types.ObjectId(hr.hrId) },
        {
          $set: {
            responsivenessScore: 1,
            slaComplianceScore: 1,
            feedbackScore: 1,
            completionScore: 1,
            qualityScore: 1,
          },
        },
      )
      .exec();

    // 48h later -> SLA requirements timeout releases PROVISIONAL vac1; duplicate run is a no-op
    fakeClock.advanceHours(26);
    const releasedFirst = await allocationService.handleSlaRequirements(assignment1Id);
    const releasedSecond = await allocationService.handleSlaRequirements(assignment1Id);
    expect(releasedFirst).toBe(true);
    expect(releasedSecond).toBe(false);

    // Fair queue created an exclusive offer (waiving 24h cooldown)
    const offersRes = await request(server)
      .get('/api/v1/hr/me/offers')
      .set('Cookie', hr.cookies)
      .expect(200);
    expect(offersRes.body.exclusiveOffers.length).toBeGreaterThanOrEqual(1);

    // Now test working-day inactivity (skipping Sunday & a Holiday)
    const vac3 = await createPublishedVacancy('Inactivity Vacancy');
    const inactivityHr = await createApprovedHr('inactivity-hr@gmail.com', 'Inactivity HR');
    const startMonday = new Date('2026-11-02T09:00:00.000Z');
    fakeClock.set(startMonday);
    await request(server)
      .post(`/api/v1/vacancies/${vac3}/accept`)
      .set('Cookie', inactivityHr.cookies)
      .set('Idempotency-Key', 'clock-vac3')
      .expect(200);

    // Add Wednesday 2026-11-04 as a holiday
    await holidayModel.create({
      date: '2026-11-04',
      name: 'Test Midweek Holiday',
      state: 'ALL',
      isOptional: false,
    });

    // Advance to Friday 2026-11-06: Tue(1), Wed(holiday=0), Thu(2), Fri(3) => 3 working days -> reminder
    fakeClock.set(new Date('2026-11-06T09:00:00.000Z'));
    const day3 = await allocationService.handleDailyInactivityCheck();
    expect(day3.reminders).toBeGreaterThanOrEqual(1);

    // Advance to Monday 2026-11-09: Sat(4), Sun(off=0), Mon(5) => 5 working days -> warning + Admin case
    fakeClock.set(new Date('2026-11-09T09:00:00.000Z'));
    const day5 = await allocationService.handleDailyInactivityCheck();
    expect(day5.warnings).toBeGreaterThanOrEqual(1);

    // Advance to Tuesday 2026-11-10: Tue(6) => 5+1 working days -> auto-reassigned!
    fakeClock.set(new Date('2026-11-10T09:00:00.000Z'));
    const day6 = await allocationService.handleDailyInactivityCheck();
    expect(day6.reassigned).toBeGreaterThanOrEqual(1);

    const events = await eventModel
      .find({ vacancyId: new Types.ObjectId(vac3) })
      .exec();
    expect(events.some((e) => e.type === 'INACTIVITY_CASE')).toBe(true);
    expect(events.some((e) => e.type === 'REASSIGNED')).toBe(true);
  });
});
