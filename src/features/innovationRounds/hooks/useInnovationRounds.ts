import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { innovationRoundApi } from "../api";
import type { InnovationRoundCreationRequest } from "@/services/innovationRound.types";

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

/** Paginated innovation rounds — GET /api/innovation-rounds */
export function useInnovationRounds({
  keyword,
  status,
  year,
  active,
  page = 0,
  size = 10,
  enabled = true,
}: UseInnovationRoundsOptions = {}) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: roundKeys.list({ keyword, status, year, active, page, size }),
    queryFn: async () => {
      const res = await innovationRoundApi.getAll({ keyword, status, year, active, page, size });
      return res.data.result;
    },
    enabled,
    staleTime: 30 * 1000, // 30 giây
    placeholderData: (prev) => prev,
  });

  return {
    rounds: data?.content ?? [],
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    hasNext: data?.hasNext ?? false,
    isLoading,
    isError,
    error,
    refetch,
  };
}

/** Create innovation round */
export function useCreateInnovationRound() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: InnovationRoundCreationRequest) => innovationRoundApi.create(body),
    onSuccess: () =>
      qc.invalidateQueries({
        queryKey: roundKeys.lists(),
        refetchType: "active",
      }),
  });
}

