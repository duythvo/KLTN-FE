import { apiClient } from "@/lib/axios";
import { HEAVY_TIMEOUT } from "@/features/evaluation/api";
import type { VoteSessionResponseDto } from "@/services/evaluation.types";
import type { RoundKind } from "./api";

export interface SchoolPoolCandidate {
  evaluationId: string;
  userId: string;
  fullName: string;
  personalId: string;
  departmentId: string;
  departmentName: string;
  unitVoteRatio: number | null;
}
/** ldtt: LĐTT được công nhận toàn trường; ceiling = 20%; groupA: CSTĐCS khoa đề nghị; slots = suất Hội đồng bầu thêm. */
export interface SchoolPool {
  ready: boolean;
  pending: string[];
  ldtt: number;
  ceiling: number;
  groupA: number;
  slots: number;
  candidates: SchoolPoolCandidate[];
}

/** PHASE-15 ②: họp Hội đồng TĐKT trường (bầu nhóm B). */
export const schoolVoteApi = {
  pool: async (periodId: string) =>
    (await apiClient.get<{ result: SchoolPool }>("/api/ees/v1/council/school-vote/pool", { params: { periodId }, timeout: HEAVY_TIMEOUT })).data.result,
  current: async (periodId: string, kind: RoundKind) =>
    (await apiClient.get<{ result?: VoteSessionResponseDto | null }>("/api/ees/v1/voting/school-sessions/current", { params: { periodId, kind } })).data.result ?? null,
  start: async (periodId: string, kind: RoundKind, durationMinutes: number, attendeeCount: number) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>("/api/ees/v1/voting/school-sessions",
      { periodId, kind, durationMinutes, attendeeCount }, { timeout: HEAVY_TIMEOUT })).data.result,
  paper: async (periodId: string, kind: RoundKind, attendeeCount: number, agreeVotes: Record<string, number>) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>("/api/ees/v1/voting/school-sessions/paper",
      { periodId, kind, attendeeCount, agreeVotes }, { timeout: HEAVY_TIMEOUT })).data.result,
};
