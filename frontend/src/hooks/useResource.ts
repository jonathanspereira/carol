'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface Paged<T> { data: T[]; meta: { page: number; pageSize: number; total: number; totalPages: number }; }

export function useResource<T>(key: string, path: string, params: Record<string, string> = {}) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '')).toString();
  return useQuery({ queryKey: [key, params], queryFn: () => api.get<Paged<T> | T[]>(`${path}${qs ? `?${qs}` : ''}`) });
}

export function useMutate(key: string) {
  const qc = useQueryClient();
  return {
    invalidate: () => qc.invalidateQueries({ queryKey: [key] }),
    create: useMutation({ mutationFn: (body: unknown) => api.post(`/${key}`, body), onSuccess: () => qc.invalidateQueries({ queryKey: [key] }) }),
    update: useMutation({ mutationFn: ({ id, body }: { id: string; body: unknown }) => api.patch(`/${key}/${id}`, body), onSuccess: () => qc.invalidateQueries({ queryKey: [key] }) }),
    remove: useMutation({ mutationFn: (id: string) => api.delete(`/${key}/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: [key] }) })
  };
}
