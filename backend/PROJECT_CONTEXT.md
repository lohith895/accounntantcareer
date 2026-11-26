# Accountantscareer.com Backend — Project Context

## What this is

Backend for an accountant recruitment marketplace. Employers post vacancies, Admin approves and publishes them, freelance HR recruiters claim vacancies and run hiring, applicants pay ₹299 for an entitlement and apply, and HRs earn a commission per verified placement.
The backend is the single source of truth: every rule, permission, money calculation and status change is enforced server-side. Never trust the frontend.

## Monorepo layout

- FRONTEND (root): `accountantcareer/` — Next.js 16 App Router, React 19, Tailwind 4.
  Its remaining Prisma/SQLite & JSON API routes in `src/app/api` (`/vacancies`, `/applications`, `/payments`, `/admin`, `/jobs`) are being REPLACED phase by phase by `backend/`. Do not add new logic to them. (`src/app/api/auth/*` has already been removed and migrated.)
- BACKEND (`backend/`): `accountantcareer/backend` — NestJS, runs on port 4000.
  - Next.js forwards unmatched `/api/:path*` requests to `${BACKEND_URL}/api/v1/:path*` (`http://localhost:4000/api/v1/:path*` via `next.config.ts` `fallback` rewrites), so the browser stays same-origin and cookies just work.

## Stack (do not change)

- Node.js 20 LTS, TypeScript (strict), NestJS 10+
- MongoDB 7+ as a REPLICA SET (single-node replica set in dev) + Mongoose
- Redis 7 + BullMQ for queues, delayed jobs and rate limits
- Auth in httpOnly cookies: access JWT in `ac_auth_token` (15 min), refresh token in `ac_refresh` (30 days, path `/api/auth`). Also accept `Authorization: Bearer` for Swagger/tests.
- `class-validator` DTOs, `@nestjs/swagger` (OpenAPI at `/api/docs`)
- S3-compatible private storage (MinIO in dev) with pre-signed URLs
- AI: Ollama + Qwen3 (self-hosted), fallbacks Groq and Cloudflare Workers AI free tiers
- Video: self-hosted LiveKit + Egress. Payments: Razorpay (test mode until approved)
- Jest + Supertest; `mongodb-memory-server` (replica set mode) for integration tests
- Docker Compose for local dev (`api`, `worker`, `mongo` rs, `redis`, `minio`)

## Architecture

- Modular monolith. One NestJS app, one module per domain under `src/modules/<name>`.
- Modules call each other only through exported services, never another module's models.
- Same codebase runs two processes: API (`src/main.ts`) and worker (`src/worker.ts`).
- Shared code lives in `src/common` (guards, interceptors, filters, decorators, utils).

## Roles (names must match the frontend exactly)

`APPLICANT`, `EMPLOYER`, `HR_RECRUITER`, `ADMIN`. Admin power is split into permissions stored on the user (`vacancy.approve`, `allocation.override`, `finance.approve`, `pii.read`, `settings.write`, `users.manage`, `audit.read`).

## Field names

Keep the field names already used by the frontend's `prisma/schema.prisma` (`fullName`, `organizationName`, `district`, `cityArea`, `tallyPrimeLevel`, `isEntitled`, `applicationNumber`, `publicRef`, `offeredCtcLPA`, `dateOfJoining` …). Every JSON response exposes `id` (string of `_id`), never `_id` or `__v`.

## Non-negotiable rules

1. Every endpoint: role guard + object-level policy check. Object check failure -> `404`.
2. Status changes only via explicit action endpoints, validated against a state machine.
3. Every status change writes a history document (actor, time, from, to, comment).
4. Writes with money or ownership effects require an `Idempotency-Key` header.
5. Multi-document changes use `session.withTransaction()` with writeConcern `majority`.
6. All times come from the server / database (`$$NOW`). Ignore client timestamps.
7. Money is stored as integer paise. Never floats. Salaries may stay as LPA numbers.
8. Business numbers (limits, hours, fees, weights) live in `system_settings`.
9. Every Admin action on another user's data writes an `audit_logs` document.
10. AI never changes an application status. Nothing is recorded without consent.
11. Bank account number and PAN are encrypted at rest (AES-256-GCM, key from env) and returned masked (last 4 only) except to finance Admins.

## API conventions

- Prefix `/api/v1`. Pagination `?page=&limit=` (max 100), `?sort=-createdAt`, `?q=`, `?filter[x]=`
- Success: the resource or `{ data, meta }` for lists.
- Error envelope: `{ "error": { "code", "message", "details", "requestId" } }`
- `400` validation, `401` auth, `402` entitlement required, `403` role, `404` not found or not visible, `409` conflict/duplicate/invalid transition, `422` business rule, `429` rate limited.

## Coding standards

- No `any`. DTOs for every input. Services hold logic, controllers stay thin.
- Each module has unit tests for services and e2e tests for its endpoints.
- Env vars validated at startup; `.env.example` kept up to date; no secrets in git.

## Phase status

- Phase 1 (Foundation, Auth & Permissions): **done**
- Phase 2 (Vacancies, Employers & HR Allocation): **done**
- Phase 3 (Vacancy Allocation Engine): **done**
- Phase 4 (Applicants, Payments, Applications & Screening): **done**
- Phase 5 (Assessments, Skill Passport & Interviews): **done**
- Phase 6 (Placements, Cooling Period & HR Commissions): **done**
