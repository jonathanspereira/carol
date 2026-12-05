import { normalizePagination } from '../pagination';
describe('normalizePagination', () => {
  it('defaults when page/pageSize missing', () => { expect(normalizePagination({})).toEqual({ page: 1, pageSize: 20 }); });
  it('GUARDS NaN (Number(undefined)) — no `NaN ?? x` trap', () => { expect(normalizePagination({ page: NaN, pageSize: NaN })).toEqual({ page: 1, pageSize: 20 }); });
  it('missing page + provided pageSize (the /products case)', () => { expect(normalizePagination({ page: NaN, pageSize: 20 })).toEqual({ page: 1, pageSize: 20 }); });
  it('clamps page >=1 and pageSize 1..100, never 0', () => { expect(normalizePagination({ page: 0, pageSize: 0 })).toEqual({ page: 1, pageSize: 20 }); expect(normalizePagination({ page: -5, pageSize: 999 })).toEqual({ page: 1, pageSize: 100 }); });
  it('floors + keeps valid', () => { expect(normalizePagination({ page: 3, pageSize: 25 })).toEqual({ page: 3, pageSize: 25 }); });
});
