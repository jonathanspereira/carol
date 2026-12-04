'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { LoadingState, EmptyState, ErrorState } from '@/components/ui/States';
import { api } from '@/lib/api';

export interface Paged<T> { data: T[]; meta: { total: number; totalPages: number; page: number }; }

export function ResourceList<T extends { id: string }>({
  queryKey, path, title, description, columns, rowKey, action, searchPlaceholder, emptyTitle
}: {
  queryKey: string; path: string; title: string; description?: string; columns: Column<T>[]; rowKey?: (r: T) => string; action?: React.ReactNode; searchPlaceholder?: string; emptyTitle?: string;
}) {
  const [page, setPage] = useState(1); const [search, setSearch] = useState('');
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [queryKey, page, search],
    queryFn: async () => {
      const res = await api.get<Paged<T> | T[]>(`${path}?page=${page}&pageSize=20${search ? `&search=${encodeURIComponent(search)}` : ''}`);
      if (Array.isArray(res)) return { data: res, meta: { total: res.length, totalPages: 1, page: 1 } };
      return res;
    }
  });
  const rows = data?.data ?? [];
  return <PageContainer>
    <PageHeader title={title} description={description} action={action} />
    <div className="mb-4 max-w-sm"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder={searchPlaceholder} /></div>
    {isLoading ? <LoadingState /> : isError ? <ErrorState onRetry={() => refetch()} /> : rows.length === 0 ? <EmptyState title={emptyTitle ?? 'Nenhum registro'} /> :
      <><DataTable columns={columns} data={rows} rowKey={rowKey ?? ((r) => r.id)} /><Pagination page={data?.meta?.page ?? 1} totalPages={data?.meta?.totalPages ?? 1} onPageChange={setPage} /></>}
  </PageContainer>;
}
