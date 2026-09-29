import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { councilApi } from "../api";
import type {
  CouncilCreateRequest,
  CouncilScoreRequest,
  CouncilDecisionRequest,
} from "@/services/council.types";

// ─── Query key factory ────────────────────────────────────────────────────────

export const councilKeys = {
  all: ["councils"] as const,
  lists: () => [...councilKeys.all, "list"] as const,
  list: (filters: Record<string, unknown>) =>
    [...councilKeys.lists(), filters] as const,
  myCouncils: (filters: Record<string, unknown>) =>
    [...councilKeys.all, "my-councils", filters] as const,
  detail: (id: string) => [...councilKeys.all, "detail", id] as const,
  innovations: (id: string, filters?: Record<string, unknown>) =>
    [...councilKeys.all, "innovations", id, ...(filters ? [filters] : [])] as const,
  results: (id: string) => [...councilKeys.all, "results", id] as const,
};

// ─── Queries ──────────────────────────────────────────────────────────────────

interface UseCouncilsOptions {
  level?: string;
  departmentId?: string;
  roundId?: string;
  status?: string;
  keyword?: string;
  active?: boolean;
  page?: number;
  size?: number;
  enabled?: boolean;
}

/** 2. Paginated council list — GET /api/councils */
export function useCouncils({
  level,
  departmentId,
  roundId,
  status,
  keyword,
  active,
  page = 0,
  size = 10,
  enabled = true,
}: UseCouncilsOptions = {}) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: councilKeys.list({ level, departmentId, roundId, status, keyword, active, page, size }),
    queryFn: async () => {
      const res = await councilApi.getAll({ level, departmentId, roundId, status, keyword, active, page, size });
      return res.data.result;
    },
    enabled,
    staleTime: 2 * 60 * 1000,
    placeholderData: (prev) => prev,
  });

  return {
    councils: data?.content ?? [],
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    hasNext: data?.hasNext ?? false,
    isLoading,
    isError,
    error,
    refetch,
  };
}

/** 3. My councils — GET /api/councils/my-councils */
export function useMyCouncils({
  page = 0,
  size = 10,
  enabled = true,
}: { page?: number; size?: number; enabled?: boolean } = {}) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: councilKeys.myCouncils({ page, size }),
    queryFn: async () => {
      const res = await councilApi.getMyCouncils({ page, size });
      return res.data.result;
    },
    enabled,
    staleTime: 2 * 60 * 1000,
    placeholderData: (prev) => prev,
  });

  return {
    councils: data?.content ?? [],
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    hasNext: data?.hasNext ?? false,
    isLoading,
    isError,
    error,
    refetch,
  };
}

/** Single council detail — GET /api/councils/{id} */
export function useCouncil(id: string) {
  return useQuery({
    queryKey: councilKeys.detail(id),
    queryFn: async () => {
      const res = await councilApi.getById(id);
      return res.data.result;
    },
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
}

/** Council innovations — GET /api/councils/{id}/innovations */
export function useCouncilInnovations(
  councilId: string,
  params?: { page?: number; size?: number; keyword?: string }
) {
  return useQuery({
    queryKey: councilKeys.innovations(councilId, params),
    queryFn: async () => {
      const res = await councilApi.getInnovations(councilId, params);
      return res.data.result;
    },
    enabled: !!councilId,
    staleTime: 60 * 1000,
  });
}

/** Council results — GET /api/councils/{id}/results */
export function useCouncilResults(councilId: string) {
  return useQuery({
    queryKey: councilKeys.results(councilId),
    queryFn: async () => {
      const res = await councilApi.getResults(councilId);
      return res.data.result;
    },
    enabled: !!councilId,
    staleTime: 60 * 1000,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

/** 1. Create department council — POST /api/councils/department */
export function useCreateDeptCouncil() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CouncilCreateRequest) => councilApi.createDepartment(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: councilKeys.all }),
  });
}

/** 1. Create university council — POST /api/councils/university */
export function useCreateUniversityCouncil() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CouncilCreateRequest) => councilApi.createUniversity(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: councilKeys.all }),
  });
}

/** 4. Assign innovations to council — POST /api/councils/{councilId}/innovations/assign */
export function useAssignInnovations(councilId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (innovationIds: string[]) =>
      councilApi.assignInnovations(councilId, { innovationIds }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: councilKeys.detail(councilId) });
      qc.invalidateQueries({ queryKey: councilKeys.innovations(councilId) });
    },
  });
}

/** 5. Score an innovation in a council — POST /api/councils/{councilId}/innovations/{innovationId}/scores */
export function useScoreInnovation(councilId: string, innovationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CouncilScoreRequest) =>
      councilApi.scoreInnovation(councilId, innovationId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: councilKeys.innovations(councilId) });
      qc.invalidateQueries({ queryKey: councilKeys.results(councilId) });
    },
  });
}

/** 6. Complete / Close council — POST /api/councils/{councilId}/complete */
export function useCompleteCouncil(councilId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => councilApi.completeCouncil(councilId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: councilKeys.all });
    },
  });
}

/** 7. Make decision (APPROVED/REJECTED) — POST /api/councils/{councilId}/innovations/{innovationId}/decision */
export function useMakeCouncilDecision(councilId: string, innovationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CouncilDecisionRequest) =>
      councilApi.makeDecision(councilId, innovationId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: councilKeys.innovations(councilId) });
      qc.invalidateQueries({ queryKey: councilKeys.results(councilId) });
      qc.invalidateQueries({ queryKey: councilKeys.detail(councilId) });
    },
  });
}
