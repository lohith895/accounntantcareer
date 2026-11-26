import { buildPaginatedResult, parsePagination } from './pagination.util';

describe('pagination.util', () => {
  it('caps limit at 100 and parses sort', () => {
    const parsed = parsePagination({ page: '2', limit: '500', sort: '-createdAt', q: ' tally ' });
    expect(parsed.page).toBe(2);
    expect(parsed.limit).toBe(100);
    expect(parsed.skip).toBe(100);
    expect(parsed.sort).toEqual({ createdAt: -1 });
    expect(parsed.q).toBe('tally');
  });

  it('builds paginated result meta', () => {
    const res = buildPaginatedResult([{ id: '1' }], 45, 2, 20);
    expect(res.meta).toEqual({
      page: 2,
      limit: 20,
      total: 45,
      totalPages: 3,
    });
  });
});
