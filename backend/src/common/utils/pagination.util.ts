export interface PaginationQuery {
  page?: string | number;
  limit?: string | number;
  sort?: string;
  q?: string;
}

export interface ParsedPagination {
  page: number;
  limit: number;
  skip: number;
  sort: Record<string, 1 | -1>;
  q?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function parsePagination(query: PaginationQuery): ParsedPagination {
  const rawPage = Number(query.page ?? 1);
  const rawLimit = Number(query.limit ?? 20);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 100) : 20;
  const skip = (page - 1) * limit;

  const sortField = (query.sort ?? '-createdAt').trim();
  const sort: Record<string, 1 | -1> = {};
  if (sortField.startsWith('-')) {
    sort[sortField.slice(1) || 'createdAt'] = -1;
  } else if (sortField) {
    sort[sortField] = 1;
  } else {
    sort.createdAt = -1;
  }

  return {
    page,
    limit,
    skip,
    sort,
    q: query.q?.trim() || undefined,
  };
}

export function buildPaginatedResult<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
): PaginatedResult<T> {
  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
