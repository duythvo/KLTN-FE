import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { departmentApi } from "../api";
import type { DepartmentRequest } from "@/services/department.types";

/** Bộ tạo query key cho danh mục khoa. */
export const departmentKeys = {
  all: ["departments"] as const,
  lists: () => [...departmentKeys.all, "list"] as const,
  list: (filters: Record<string, unknown>) => [...departmentKeys.lists(), filters] as const,
  detail: (id: string) => [...departmentKeys.all, "detail", id] as const,
};

interface UseDepartmentsOptions {
  keyword?: string;
  page?: number;
  size?: number;
  enabled?: boolean;
}

/** Danh sách khoa có phân trang và tìm kiếm. */
export function useDepartments({ keyword, page = 0, size = 10, enabled = true }: UseDepartmentsOptions = {}) {
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: departmentKeys.list({ keyword, page, size }),
    queryFn: async () => {
      const res = await departmentApi.getAll({ keyword, page, size });
      return res.data.result;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  return {
    departments: data?.content ?? [],
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    pageNumber: data?.pageNumber ?? 0,
    hasNext: data?.hasNext ?? false,
    hasPrevious: data?.hasPrevious ?? false,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  };
}

/** Hook lấy toàn bộ khoa cho ô chọn (kích thước trang lớn) */
export function useAllDepartments() {
  const { data, isLoading } = useQuery({
    queryKey: [...departmentKeys.all, "all-select"],
    queryFn: async () => {
      const res = await departmentApi.getAll({ page: 0, size: 100 });
      return res.data.result?.content ?? [];
    },
    staleTime: 10 * 60 * 1000,
  });

  return { departments: data ?? [], isLoading };
}

/** Mutation tạo khoa; xong thì làm mới danh sách. */
export function useCreateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: DepartmentRequest) => departmentApi.create(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: departmentKeys.all });
    },
  });
}

/** Mutation sửa khoa; xong thì làm mới danh sách và chi tiết. */
export function useUpdateDepartment(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: DepartmentRequest) => departmentApi.update(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: departmentKeys.all });
    },
  });
}

/** Mutation xóa khoa; xong thì làm mới danh sách. */
export function useDeleteDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => departmentApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: departmentKeys.all });
    },
  });
}
