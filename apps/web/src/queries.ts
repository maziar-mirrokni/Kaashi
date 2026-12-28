// TanStack Query hooks for the schema API (ADR-0058). Every change refreshes
// the cached objects, so each page shows what the server has.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';

export const queryKeys = {
  health: ['health'] as const,
  objects: ['schemas'] as const,
  object: (name: string) => ['schemas', name] as const,
};

export function useHealth() {
  return useQuery({ queryKey: queryKeys.health, queryFn: api.health, retry: false });
}

export function useObjects() {
  return useQuery({ queryKey: queryKeys.objects, queryFn: api.listObjects });
}

export function useObject(name: string) {
  return useQuery({ queryKey: queryKeys.object(name), queryFn: () => api.getObject(name) });
}

/** Refreshes every cached object after a change. */
function useRefreshObjects() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.objects });
}

export function useCreateObject() {
  const refresh = useRefreshObjects();
  return useMutation({ mutationFn: api.createObject, onSuccess: refresh });
}

export function useDeleteObject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deleteObject,
    onSuccess: (_, name) => {
      queryClient.removeQueries({ queryKey: queryKeys.object(name) });
      return queryClient.invalidateQueries({ queryKey: queryKeys.objects, exact: true });
    },
  });
}

export function useAddField(object: string) {
  const refresh = useRefreshObjects();
  return useMutation({
    mutationFn: (field: unknown) => api.addField(object, field),
    onSuccess: refresh,
  });
}

export function useDeleteField(object: string) {
  const refresh = useRefreshObjects();
  return useMutation({
    mutationFn: (field: string) => api.deleteField(object, field),
    onSuccess: refresh,
  });
}
