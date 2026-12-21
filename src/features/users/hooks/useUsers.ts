import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { userApi } from "../api";
import type { UserCreationRequest, UserUpdateRequest } from "@/services/user.types";

/** Bộ tạo query key cho người dùng. */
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

/** Danh sách người dùng có phân trang, lọc theo từ khóa / khoa / vai trò. */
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
    gcTime: 10 * 60 * 1000, // 10 minutes cache retention
    placeholderData: keepPreviousData, // Keep existing data smoothly when changing pages
  });

  // ── Tải trước phía client ──
  // Tự tải trước trang kế và trang trước để chuyển trang gần như tức thì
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

/** Mutation tạo người dùng. */
export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UserCreationRequest) => userApi.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.lists() }),
  });
}

/** Mutation sửa người dùng. */
export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: UserUpdateRequest }) => userApi.update(userId, body),
    onSuccess: (_res, variables) => {
      // Làm mới danh sách người dùng để các query phân trang tải lại
      qc.invalidateQueries({ queryKey: userKeys.lists() });
      // Làm mới cache của người dùng cụ thể
      qc.invalidateQueries({ queryKey: userKeys.detail(variables.userId) });
      // Làm mới hồ sơ người dùng hiện tại nếu bị sửa
      qc.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}

/** Mutation xóa người dùng. */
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
