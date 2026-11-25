import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.API_URL || 'http://localhost:4000/api/v1';
const HR_TOKENS = (__ENV.HR_TOKENS || '').split(',').filter(Boolean);
const APPLICANT_TOKEN = __ENV.APPLICANT_TOKEN || '';
const VACANCY_IDS = (__ENV.VACANCY_IDS || '').split(',').filter(Boolean);

export const options = {
  scenarios: {
    hr_concurrent_accepts: {
      executor: 'shared-iterations',
      vus: 200,
      iterations: 200,
      exec: 'acceptVacancy',
    },
    applicant_applies_500_per_min: {
      executor: 'constant-arrival-rate',
      rate: 500,
      timeUnit: '1m',
      duration: '1m',
      preAllocatedVUs: 50,
      maxVUs: 120,
      exec: 'applyVacancy',
    },
  },
};

export function acceptVacancy() {
  if (VACANCY_IDS.length === 0 || HR_TOKENS.length === 0) return;
  const vId = VACANCY_IDS[__VU % VACANCY_IDS.length];
  const token = HR_TOKENS[__VU % HR_TOKENS.length];
  const res = http.post(`${BASE_URL}/hr/vacancies/${vId}/accept`, null, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Idempotency-Key': `k6-accept-${__VU}-${__ITER}`,
    },
  });
  check(res, {
    'accept returned 200 or 409': (r) => r.status === 200 || r.status === 409,
  });
}

export function applyVacancy() {
  if (VACANCY_IDS.length === 0 || !APPLICANT_TOKEN) return;
  const vId = VACANCY_IDS[__ITER % VACANCY_IDS.length];
  const res = http.post(
    `${BASE_URL}/applications`,
    JSON.stringify({ vacancyId: vId }),
    {
      headers: {
        Authorization: `Bearer ${APPLICANT_TOKEN}`,
        'Content-Type': 'application/json',
      },
    },
  );
  check(res, {
    'apply returned 201 or 409': (r) => r.status === 201 || r.status === 409,
  });
  sleep(0.05);
}
