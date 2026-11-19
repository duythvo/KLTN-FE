import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { AnnualEvaluationRating, VoteSessionResponseDto } from "@/services/evaluation.types";

export type RoundKind = "UNIT_RATING" | "UNIT_CSTDCS";

/** Unit meeting: round 1 agrees with each self rating, round 2 elects CSTĐCS. */
export const meetingApi = {
  current: async (periodId: string, departmentId: string, kind: RoundKind) =>
    (await apiClient.get<{ result: VoteSessionResponseDto | null }>("/api/ees/v1/voting/unit-sessions/current",
      { params: { periodId, departmentId, kind } })).data.result,
  start: async (periodId: string, departmentId: string, kind: RoundKind, durationMinutes: number) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>("/api/ees/v1/voting/unit-sessions",
      { periodId, departmentId, kind, durationMinutes })).data.result,
  extend: async (id: string, minutes: number) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>(`/api/ees/v1/voting/sessions/${id}/extend`, null, { params: { minutes } })).data.result,
  close: async (id: string) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>(`/api/ees/v1/voting/sessions/${id}/close`)).data.result,
  rerate: async (evaluationId: string, rating: AnnualEvaluationRating, note: string) =>
    (await apiClient.put<{ result: string }>(`/api/ees/v1/voting/unit-ratings/${evaluationId}`, { rating, note })).data.result,
  openForMe: async () =>
    (await apiClient.get<{ result: VoteSessionResponseDto[] }>("/api/ees/v1/voting/sessions/open-for-me")).data.result ?? [],
};

export const ROUND_TITLES: Record<RoundKind, string> = {
  UNIT_RATING: "Vòng 1 · Biểu quyết xếp loại",
  UNIT_CSTDCS: "Vòng 2 · Bầu Chiến sĩ thi đua cơ sở",
};

export function useSecondsLeft(expiresAt?: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return expiresAt ? Math.max(0, Math.floor((new Date(expiresAt).getTime() - now) / 1000)) : 0;
}

export const mmss = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

/** Votes open for the signed-in user right now (unit meeting rounds and the school council vote). */
export const useOpenVotes = () =>
  useQuery({ queryKey: ["open-votes"], queryFn: meetingApi.openForMe, refetchInterval: 10_000 });
