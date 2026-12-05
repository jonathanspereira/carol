"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizePagination = normalizePagination;
exports.buildPaginated = buildPaginated;
function normalizePagination(q) {
    const rawPage = Number.isFinite(q.page) ? Math.floor(q.page) : 1;
    const rawSize = Number.isFinite(q.pageSize) ? Math.floor(q.pageSize) : 20;
    const page = Math.max(1, rawPage);
    const pageSize = Math.min(100, Math.max(1, rawSize > 0 ? rawSize : 20));
    return { page, pageSize };
}
function buildPaginated(data, total, page, pageSize) { return { data, meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } }; }
//# sourceMappingURL=pagination.js.map