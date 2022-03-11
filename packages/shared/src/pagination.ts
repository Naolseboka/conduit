export interface PaginationParams {
  page?: number;
  limit?: number;
  cursor?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface CursorPaginationMeta {
  limit: number;
  nextCursor: string | null;
  prevCursor: string | null;
  hasMore: boolean;
}

export interface CursorPaginatedResult<T> {
  data: T[];
  meta: CursorPaginationMeta;
}

export function normalizePagination(params: PaginationParams): { page: number; limit: number; offset: number } {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 20));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

export function paginatedResult<T>(data: T[], page: number, limit: number, total: number): PaginatedResult<T> {
  return {
    data,
    meta: buildPaginationMeta(page, limit, total),
  };
}

export function encodeCursor(id: string, timestamp: Date): string {
  return Buffer.from(JSON.stringify({ id, ts: timestamp.toISOString() })).toString('base64');
}

export function decodeCursor(cursor: string): { id: string; ts: Date } | null {
  try {
    const decoded = JSON.parse(Buffer.from(cursor, 'base64').toString('utf8'));
    return { id: decoded.id, ts: new Date(decoded.ts) };
  } catch {
    return null;
  }
}

export function parsePaginationParams(
  params: PaginationParams & { maxLimit?: number } = {},
  defaults?: { limit?: number; maxLimit?: number },
) {
  const maxLimit = params.maxLimit ?? defaults?.maxLimit ?? 100;
  const limit = Math.min(maxLimit, Math.max(1, params.limit ?? defaults?.limit ?? 20));
  const page = Math.max(1, params.page ?? 1);
  const skip = (page - 1) * limit;
  return { page, limit, skip, take: limit };
}

export function buildPaginatedResult<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
): PaginatedResult<T> {
  return paginatedResult(data, page, limit, total);
}
