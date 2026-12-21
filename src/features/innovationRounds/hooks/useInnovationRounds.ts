import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { innovationRoundApi } from "../api";
import type { InnovationRoundCreationRequest } from "@/services/innovationRound.types";

/** Bộ tạo query key cho đợt sáng kiến. */
export const roundKeys = {
  all: ["innovationRounds"] as const,
  lists: () => [...roundKeys.all, "list"] as const,
  list: (filters: Record<string, unknown>) => [...roundKeys.lists(), filters] as const,
  detail: (id: string) => [...roundKeys.all, "detail", id] as const,
};

interface UseInnovationRoundsOptions {
  keyword?: string;
  status?: string;
  year?: string;
  active?: boolean;
  page?: number;
  size?: number;
  enabled?: boolean;
}

/** Đợt sáng kiến có phân trang — GET /api/innovation-rounds */
export function useInnovationRounds({
  keyword,
  status,
  year,
  active,
  page = 0,
  size = 10,
  enabled = true,
}: UseInnovationRoundsOptions = {}) {
  const qc = useQueryClient();

  const { data, isLoading, isFetching, isPlaceholderData, isError, error, refetch } = useQuery({
    queryKey: roundKeys.list({ keyword, status, year, active, page, size }),
    queryFn: async () => {
      const res = await innovationRoundApi.getAll({ keyword, status, year, active, page, size });
      return res.data.result;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  // Tải trước phía client để chuyển trang tức thì (chỉ tải trước trang kế khi rảnh)
  useEffect(() => {
    if (!isFetching && data && data.hasNext) {
      qc.prefetchQuery({
        queryKey: roundKeys.list({ keyword, status, year, active, page: page + 1, size }),
        queryFn: async () => {
          const res = await innovationRoundApi.getAll({ keyword, status, year, active, page: page + 1, size });
          return res.data.result;
        },
        staleTime: 5 * 60 * 1000,
      });
    }
  }, [data, isFetching, page, size, keyword, status, year, active, qc]);

  return {
    rounds: data?.content ?? [],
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

/** Tạo đợt sáng kiến */
export function useCreateInnovationRound() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: InnovationRoundCreationRequest) => innovationRoundApi.create(body),
    onSuccess: (res) => {
      qc.invalidateQueries({
        queryKey: roundKeys.lists(),
        refetchType: "active",
      });
      const newRound = res.data.result;
      const newId = newRound?.innovationRound?.id;
      if (newId && newRound) {
        qc.setQueryData(roundKeys.detail(newId), newRound);
      }
    },
  });
}

/** Cập nhật đợt sáng kiến */
export function useUpdateInnovationRound() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: InnovationRoundCreationRequest }) =>
      innovationRoundApi.update(id, body),
    onSuccess: (res, { id }) => {
      qc.invalidateQueries({ queryKey: roundKeys.lists() });
      qc.invalidateQueries({ queryKey: roundKeys.detail(id) });
      const updatedRound = res.data.result;
      if (updatedRound) {
        qc.setQueryData(roundKeys.detail(id), updatedRound);
      }
    },
  });
}

/** Kích hoạt một đợt Nháp đã lưu. */
export function useActivateInnovationRound() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => innovationRoundApi.activate(id),
    onSuccess: (res, id) => {
      qc.invalidateQueries({ queryKey: roundKeys.lists() });
      qc.setQueryData(roundKeys.detail(id), res.data.result);
    },
  });
}

/** Xóa đợt sáng kiến */
export function useDeleteInnovationRound() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => innovationRoundApi.delete(id),
    onSuccess: () =>
      qc.invalidateQueries({
        queryKey: roundKeys.lists(),
        refetchType: "active",
      }),
  });
}

/** Lấy chi tiết một đợt sáng kiến */
export function useInnovationRoundDetail(id?: string) {
  return useQuery({
    queryKey: roundKeys.detail(id ?? ""),
    queryFn: async () => {
      if (!id) return null;
      const res = await innovationRoundApi.getById(id);
      return res.data.result;
    },
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}
