export interface PaginationQuery { page?: number; pageSize?: number; sortBy?: string; sortOrder?: 'asc' | 'desc'; search?: string; }
export interface PaginatedResult<T> { data: T[]; meta: { page: number; pageSize: number; total: number; totalPages: number }; }
export function normalizePagination(q: PaginationQuery): { page: number; pageSize: number } {
  // Guard against NaN (e.g. Number(undefined)) — `NaN ?? x` does NOT fall back. pageSize 0 -> default, never 0.
  const rawPage = Number.isFinite(q.page) ? Math.floor(q.page as number) : 1;
  const rawSize = Number.isFinite(q.pageSize) ? Math.floor(q.pageSize as number) : 20;
  const page = Math.max(1, rawPage);
  const pageSize = Math.min(100, Math.max(1, rawSize > 0 ? rawSize : 20));
  return { page, pageSize };
}
export function buildPaginated<T>(data: T[], total: number, page: number, pageSize: number): PaginatedResult<T> { return { data, meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } }; }
