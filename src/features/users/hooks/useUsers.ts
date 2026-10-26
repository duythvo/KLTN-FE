import { useEffect } from "react";
import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { userApi } from "../api";
import type { UserCreationRequest, UserUpdateRequest } from "@/services/user.types";

export const userKeys = {
  all: ["users"] as const,
  lists: () => [...userKeys.all, "list"] as const,
  list: (filters: Record<string, unknown>) => [...userKeys.lists(), filters] as const,
  detail: (id: string) => [...userKeys.all, "detail", id] as const,
};

interface UseUsersOptions {
  keyword?: string;
  departmentId?: string;
  roleName?: string;
  page?: number;
  size?: number;
  enabled?: boolean;
}

export function useUsers({
  keyword,
  departmentId,
  roleName,
  page = 0,
  size = 15,
  enabled = true,
}: UseUsersOptions = {}) {
  const qc = useQueryClient();

  const { data, isLoading, isFetching, isPlaceholderData, isError, error, refetch } = useQuery({
    queryKey: userKeys.list({ keyword, departmentId, roleName, page, size }),
    queryFn: async () => {
      const res = await userApi.getAll({ keyword, departmentId, roleName, page, size });
      return res.data.result;
    },
    enabled,
    staleTime: 5 * 60 * 1000, // 5 minutes cache validity
    gcTime: 10 * 60 * 1000,    // 10 minutes cache retention
    placeholderData: keepPreviousData, // Keep existing data smoothly when changing pages
  });

  // ── Ultra-fast Client-side Prefetching ──
  // Automatically prefetch next page and previous page so user sees 0ms page switch
  useEffect(() => {
    if (data && data.hasNext) {
      qc.prefetchQuery({
        queryKey: userKeys.list({ keyword, departmentId, roleName, page: page + 1, size }),
        queryFn: async () => {
          const res = await userApi.getAll({ keyword, departmentId, roleName, page: page + 1, size });
          return res.data.result;
        },
        staleTime: 5 * 60 * 1000,
      });
    }
    if (page > 0) {
      qc.prefetchQuery({
        queryKey: userKeys.list({ keyword, departmentId, roleName, page: page - 1, size }),
        queryFn: async () => {
          const res = await userApi.getAll({ keyword, departmentId, roleName, page: page - 1, size });
          return res.data.result;
        },
        staleTime: 5 * 60 * 1000,
      });
    }
  }, [data, page, size, keyword, departmentId, roleName, qc]);

  return {
    users: data?.content ?? [],
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    hasNext: data?.hasNext ?? false,
    hasPrevious: data?.hasPrevious ?? false,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    error,
    refetch,
  };
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UserCreationRequest) => userApi.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.lists() }),
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: UserUpdateRequest }) =>
      userApi.update(userId, body),
    onSuccess: (_res, variables) => {
      // Invalidate user lists so paginated queries refresh
      qc.invalidateQueries({ queryKey: userKeys.lists() });
      // Invalidate specific user cache
      qc.invalidateQueries({ queryKey: userKeys.detail(variables.userId) });
      // Invalidate current user profile if modified
      qc.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => userApi.remove(userId),
    onSuccess: (_res, userId) => {
      qc.invalidateQueries({ queryKey: userKeys.lists() });
      qc.invalidateQueries({ queryKey: userKeys.detail(userId) });
    },
  });
}
