import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import cookieParser from 'cookie-parser';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import RedisMock from 'ioredis-mock';
import request from 'supertest';
import * as argon2 from 'argon2';
import { AUTH_NOTIFICATIONS_QUEUE, REDIS_CLIENT } from '@common/constants/redis';
import { GlobalHttpExceptionFilter } from '@common/filters/http-exception.filter';
import { ALL_ADMIN_PERMISSIONS, Role } from '@common/constants/roles';
import { SettingsService } from '@modules/settings/settings.service';
import { UsersService } from '@modules/users/users.service';

describe('Phase 1 — Foundation, Auth & Permissions (e2e)', () => {
  let replSet: MongoMemoryReplSet;
  let app: INestApplication;
  let redisMock: InstanceType<typeof RedisMock>;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });

    process.env.NODE_ENV = 'test';
    process.env.PORT = '4000';
    process.env.MONGODB_URI = replSet.getUri('accountantcareer_test');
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

    const settingsService = app.get(SettingsService);
    await settingsService.seedDefaults();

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
  });

  afterAll(async () => {
    if (app) await app.close();
    if (redisMock) redisMock.disconnect();
    if (replSet) await replSet.stop();
  });

  it('GET /api/v1/health returns ok', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.mongo).toBe('up');
    expect(res.body.redis).toBe('up');
  });

  it('enforces Idempotency-Key on register and replays first response', async () => {
    const server = app.getHttpServer();

    // Missing Idempotency-Key -> 400 with standard error envelope
    const missingRes = await request(server)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Anil Varma',
        email: 'anil.test@gmail.com',
        phone: '9848066666',
        password: 'Password@123',
        role: 'APPLICANT',
      })
      .expect(400);
    expect(missingRes.body.error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
    expect(missingRes.body.error.requestId).toBeDefined();

    const idempotencyKey = 'reg-key-1';
    const payload = {
      fullName: 'Anil Varma',
      email: 'anil.test@gmail.com',
      phone: '9848066666',
      password: 'Password@123',
      role: 'APPLICANT',
    };

    const first = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', idempotencyKey)
      .send(payload)
      .expect(201);

    expect(first.body.success).toBe(true);
    expect(first.body.user.email).toBe('anil.test@gmail.com');
    expect(first.headers['set-cookie']).toBeDefined();

    // Replay with same Idempotency-Key
    const second = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', idempotencyKey)
      .send(payload)
      .expect(201);

    expect(second.body.user.id).toBe(first.body.user.id);
  });

  it('GET /api/v1/auth/me returns 401 without cookie and returns { user } with cookie', async () => {
    const server = app.getHttpServer();

    await request(server).get('/api/v1/auth/me').expect(401);

    const loginRes = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'anil.test@gmail.com', password: 'Password@123' })
      .expect(200);

    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    const meRes = await request(server)
      .get('/api/v1/auth/me')
      .set('Cookie', cookies)
      .expect(200);

    expect(meRes.body.user.role).toBe('APPLICANT');
    expect(meRes.body.user.applicant).toBeDefined();
    expect(meRes.body.user.applicant.isEntitled).toBe(false);
    expect(meRes.body.user._id).toBeUndefined();
  });

  it('returns 403 when APPLICANT calls Admin route and 200 when ADMIN calls it', async () => {
    const server = app.getHttpServer();

    const applicantLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'anil.test@gmail.com', password: 'Password@123' })
      .expect(200);
    const applicantCookies = applicantLogin.headers['set-cookie'] as unknown as string[];

    await request(server)
      .get('/api/v1/settings')
      .set('Cookie', applicantCookies)
      .expect(403);

    const adminLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@accountantscareer.com', password: 'Password@123' })
      .expect(200);
    const adminCookies = adminLogin.headers['set-cookie'] as unknown as string[];

    const settingsRes = await request(server)
      .get('/api/v1/settings')
      .set('Cookie', adminCookies)
      .expect(200);

    const keys = (settingsRes.body.data as Array<{ key: string; value: string }>).map(
      (s) => s.key,
    );
    expect(keys).toContain('APPLICANT_FEE_INR');
    expect(keys).toContain('HR_COMMISSION_DEFAULT_INR');
    expect(keys).toContain('COOLING_PERIOD_DAYS');
  });

  it('revokes entire session family when an old refresh token is reused', async () => {
    const server = app.getHttpServer();

    const loginRes = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'anil.test@gmail.com', password: 'Password@123' })
      .expect(200);

    const initialCookies = loginRes.headers['set-cookie'] as unknown as string[];

    // First refresh succeeds and rotates token
    const refresh1 = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookies)
      .expect(200);

    const rotatedCookies = refresh1.headers['set-cookie'] as unknown as string[];

    // Reusing initialCookies (old refresh token) -> 401 and revokes family
    const reuseRes = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookies)
      .expect(401);
    expect(reuseRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    // Even rotatedCookies are now revoked because the whole family was revoked
    await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rotatedCookies)
      .expect(401);
  });

  it('rate limits login to 5/min and OTP send to 3/10min', async () => {
    const server = app.getHttpServer();
    const rateEmail = 'ratelimit@gmail.com';

    for (let i = 0; i < 5; i++) {
      await request(server)
        .post('/api/v1/auth/login')
        .send({ email: rateEmail, password: 'wrong' })
        .expect(401);
    }

    const login6 = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: rateEmail, password: 'wrong' })
      .expect(429);
    expect(login6.body.error.code).toBe('RATE_LIMITED');

    for (let i = 0; i < 3; i++) {
      await request(server)
        .post('/api/v1/auth/otp/send')
        .send({ identifier: rateEmail, purpose: 'LOGIN' })
        .expect(200);
    }

    const otp4 = await request(server)
      .post('/api/v1/auth/otp/send')
      .send({ identifier: rateEmail, purpose: 'LOGIN' })
      .expect(429);
    expect(otp4.body.error.code).toBe('RATE_LIMITED');
  });

  it('registers EMPLOYER and HR_RECRUITER (PENDING), blocks ADMIN self-register, and supports logout + password reset', async () => {
    const server = app.getHttpServer();

    // ADMIN cannot self-register -> 400
    await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'reg-admin-fail')
      .send({
        fullName: 'Fake Admin',
        email: 'fakeadmin@gmail.com',
        phone: '9848099999',
        password: 'Password@123',
        role: 'ADMIN',
      })
      .expect(400);

    // EMPLOYER registration
    const empRes = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'reg-emp-1')
      .send({
        fullName: 'Sri Krishna Agro',
        email: 'emp.test@gmail.com',
        phone: '9848022222',
        password: 'Password@123',
        role: 'EMPLOYER',
      })
      .expect(201);
    const empCookies = empRes.headers['set-cookie'] as unknown as string[];
    const empMe = await request(server)
      .get('/api/v1/auth/me')
      .set('Cookie', empCookies)
      .expect(200);
    expect(empMe.body.user.employer.organizationName).toContain('Sri Krishna Agro');

    // HR_RECRUITER registration starts PENDING
    const hrRes = await request(server)
      .post('/api/v1/auth/register')
      .set('Idempotency-Key', 'reg-hr-1')
      .send({
        fullName: 'Priya HR',
        email: 'hr.test@gmail.com',
        phone: '9848055555',
        password: 'Password@123',
        role: 'HR_RECRUITER',
      })
      .expect(201);
    const hrCookies = hrRes.headers['set-cookie'] as unknown as string[];
    const hrMe = await request(server)
      .get('/api/v1/auth/me')
      .set('Cookie', hrCookies)
      .expect(200);
    expect(hrMe.body.user.hrRecruiter.approvalStatus).toBe('PENDING');

    // Logout revokes session
    await request(server)
      .post('/api/v1/auth/logout')
      .set('Cookie', hrCookies)
      .expect(200);
    await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', hrCookies)
      .expect(401);

    // Forgot & reset password
    const forgotRes = await request(server)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'hr.test@gmail.com' })
      .expect(200);
    const devOtp = forgotRes.body.devOtp as string;
    expect(devOtp).toHaveLength(6);

    await request(server)
      .post('/api/v1/auth/password/reset')
      .send({
        email: 'hr.test@gmail.com',
        otp: devOtp,
        newPassword: 'NewPassword@123',
      })
      .expect(200);

    await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'hr.test@gmail.com', password: 'NewPassword@123' })
      .expect(200);
  });
});
