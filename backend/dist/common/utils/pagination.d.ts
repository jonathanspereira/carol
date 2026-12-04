export interface PaginationQuery {
    page?: number;
    pageSize?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    search?: string;
}
export interface PaginatedResult<T> {
    data: T[];
    meta: {
        page: number;
        pageSize: number;
        total: number;
        totalPages: number;
    };
}
export declare function normalizePagination(q: PaginationQuery): {
    page: number;
    pageSize: number;
};
export declare function buildPaginated<T>(data: T[], total: number, page: number, pageSize: number): PaginatedResult<T>;
