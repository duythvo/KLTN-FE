import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { userApi } from "../api";
import type { UserCreationRequest } from "@/services/user.types";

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
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: userKeys.list({ keyword, departmentId, roleName, page, size }),
    queryFn: async () => {
      const res = await userApi.getAll({ keyword, departmentId, roleName, page, size });
      return res.data.result;
    },
    enabled,
    staleTime: 2 * 60 * 1000,
    placeholderData: (prev) => prev,
  });

  return {
    users: data?.content ?? [],
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    isLoading,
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

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => userApi.remove(userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.lists() }),
  });
}
