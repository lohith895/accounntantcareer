# Project Status — AccountantsCareer.com

**Last Updated:** 2026-11-21  
**Workspace:** `accountantcareer` (Next.js 16 Frontend + NestJS Backend in `backend/`)

---

## 1. Executive Summary

**AccountantsCareer.com** is a specialized recruitment portal for accounting professionals (Junior/Senior Accountants, AP/AR Executives, GST & TDS Filers, Tally/Zoho Operators).

The project is migrating from Next.js Prisma/SQLite API routes (`src/app/api/*`) to a dedicated **NestJS + MongoDB (Replica Set) + Redis + BullMQ** backend in `backend/` (port `4000`, prefix `/api/v1`), connected to the Next.js frontend via `next.config.ts` `fallback` rewrites.

- **Phase 1 (Foundation, Auth & Permissions): DONE**
- **Phases 2–6 (Vacancies, Applications, Assessments/Video, Payments, Go-live): Not Started**

---

## 2. Environment & Verification Health

| Check | Status | Notes |
| :--- | :--- | :--- |
| **Frontend `node_modules`** | **Installed** | Next.js `16.4.6`, React `19.3.0`, Tailwind CSS v4. |
| **Frontend TypeScript (`npx tsc --noEmit`)** | **Passing** | 0 errors (`backend/` excluded in `tsconfig.json`). |
| **Frontend ESLint (`AuthContext.tsx`)** | **Passing** | 0 errors (`backend/**` ignored in `eslint.config.mjs`). |
| **Backend `node_modules`** | **Installed** | NestJS `10.4.15`, Mongoose `8.9.5`, BullMQ, Argon2, Swagger. |
| **Backend Build (`npm run build:api`)** | **Passing** | `nest build` succeeds with strict TypeScript. |
| **Backend Unit Tests (`npm test`)** | **Passing (7/7)** | 3 suites: `encryption.util`, `state-machine.helper`, `pagination.util`. |
| **Backend E2E Tests (`npm run test:e2e`)** | **Passing (7/7)** | `test/phase1.e2e-spec.ts` using `MongoMemoryReplSet` + `ioredis-mock`. |
| **Docker Compose (`backend/docker-compose.yml`)** | **Configured** | Defines `api`, `worker`, `mongo` (`rs0`), `redis`, `minio`. *(Not started locally; Docker Desktop was stopped.)* |

---

## 3. What Is Implemented (Phase 1 — Backend + Frontend Cutover)

### A. NestJS Backend (`backend/`)
- **Core & Common (`backend/src/common/`):**
  - Startup env validation (`env.validation.ts`).
  - Global error envelope `{ error: { code, message, details, requestId } }` (`http-exception.filter.ts`), `X-Request-Id` middleware, structured HTTP logging.
  - `JwtAuthGuard` (`ac_auth_token` httpOnly cookie + `Authorization: Bearer`), `RolesGuard` (`@Roles`, `@RequirePermissions`), `PolicyGuard` (`@CheckPolicy` → `404` on failure), `RateLimitGuard` (Redis-backed: login `5/min`, OTP send `3/10min`).
  - `IdempotencyInterceptor` (`@Idempotent()`, `idempotency_keys` collection with 24h TTL).
  - Helpers: `runInTransaction` (`snapshot` readConcern, `majority` writeConcern), `assertValidTransition`, `parsePagination`, AES-256-GCM field encryption + `maskLast4`, Mongoose `id` transform.
- **Modules (`backend/src/modules/`):**
  - `health`: `GET /api/v1/health` (MongoDB, Redis, MinIO).
  - `audit`: `audit_logs` collection + `AuditService` + `GET /api/v1/audit-logs`.
  - `settings`: `system_settings` collection (Redis-cached) + seeded keys (`APPLICANT_FEE_INR=299`, `HR_COMMISSION_DEFAULT_INR=500`, `COOLING_PERIOD_DAYS=7`, `HR_MAX_ACTIVE_VACANCIES=5`, `HR_ROLLING_COOLDOWN_HOURS=24`).
  - `users`: `users`, `applicant_profiles`, `employers`, `hr_profiles` + Admin endpoints (`GET /api/v1/admin/users`, `GET /api/v1/admin/hr-profiles/:id`).
  - `auth`: `POST /register` (transactional + idempotent), `POST /login`, `POST /refresh` (rotation + reuse family revocation), `POST /logout`, `GET /me`, `POST /otp/send`, `POST /otp/verify`, `POST /password/forgot`, `POST /password/reset`.
- **Worker & Seed:** `backend/src/worker.ts` (BullMQ `auth-notifications`), `backend/src/seed.ts` (`npm run seed:api`).

### B. Next.js Frontend (`src/` & root config)
- `next.config.ts`: Added `fallback` rewrite `/api/:path*` → `${BACKEND_URL}/api/v1/:path*` and removed hard-coded `JWT_SECRET` fallback.
- `src/lib/api.ts`: Created `apiFetch()` and `ApiError` parsing the backend error envelope.
- `src/context/AuthContext.tsx`: Migrated session, login, register (with `Idempotency-Key`), and logout to `apiFetch()`.
- Deleted legacy `src/app/api/auth/*` routes (`login`, `register`, `logout`, `me`).

---

## 4. Remaining Legacy Surface & Next Phases

- **Legacy Next.js API Routes Still Active (to be replaced in Phases 2–6):**
  - `src/app/api/vacancies/*`, `src/app/api/applications/*`, `src/app/api/payments/*`, `src/app/api/admin/*` (Prisma/SQLite).
  - `src/app/api/jobs/route.ts` and `src/lib/db.ts` (`data/jobs.json` used by `/`, `/jobs`, `/jobs/[id]`, `/post-job`).
- **Next Up — Phase 2:** Migrate Employers, Vacancies, and HR Allocation to NestJS (`backend/src/modules/`).
