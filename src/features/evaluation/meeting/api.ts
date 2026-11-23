import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import { HEAVY_TIMEOUT } from "@/features/evaluation/api";
import type { AnnualEvaluationRating, VoteSessionResponseDto } from "@/services/evaluation.types";

export type RoundKind = "UNIT_RATING" | "UNIT_CSTDCS" | "UNIT_CSTDCS_TIE" | "SCHOOL_CSTDCS" | "SCHOOL_CSTDCS_TIE";

export interface CstdcsPreviewItem {
  evaluationId: string;
  fullName: string;
  unitRating?: string | null;
  eligible: boolean;
  reasons: string[];
}

/** Unit meeting: round 1 agrees with each self rating, round 2 elects CSTĐCS. */
export const meetingApi = {
  current: async (periodId: string, departmentId: string, kind: RoundKind) =>
    // chưa mở vòng: backend bỏ "result": null khỏi JSON → undefined, React Query coi là lỗi → trả null
    (await apiClient.get<{ result?: VoteSessionResponseDto | null }>("/api/ees/v1/voting/unit-sessions/current",
      { params: { periodId, departmentId, kind } })).data.result ?? null,
  /** attendeeCount: số người dự họp — mẫu số tỷ lệ biểu quyết (> 50% số người dự họp). */
  start: async (periodId: string, departmentId: string, kind: RoundKind, durationMinutes: number, attendeeCount: number) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>("/api/ees/v1/voting/unit-sessions",
      { periodId, departmentId, kind, durationMinutes, attendeeCount })).data.result,
  updateAttendees: async (id: string, attendeeCount: number) =>
    (await apiClient.put<{ result: VoteSessionResponseDto }>(`/api/ees/v1/voting/sessions/${id}/attendees`, { attendeeCount })).data.result,
  /** Họp trực tiếp bằng phiếu giấy: agreeVotes = evaluationId → số phiếu đồng ý. */
  /** presentEvaluationIds: ứng viên có mặt — không tự bầu nên mẫu số của họ trừ 1 (PHASE-12 H4). */
  recordPaper: async (periodId: string, departmentId: string, kind: RoundKind, attendeeCount: number, agreeVotes: Record<string, number>,
                      presentEvaluationIds: string[]) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>("/api/ees/v1/voting/unit-sessions/paper",
      { periodId, departmentId, kind, attendeeCount, agreeVotes, presentEvaluationIds })).data.result,
  /** Huỷ vòng gần nhất để làm lại (bắt buộc lý do). */
  cancel: async (id: string, reason: string) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>(`/api/ees/v1/voting/sessions/${id}/cancel`, { reason })).data.result,
  /** Người đăng ký CSTĐCS còn đủ điều kiện sau họp không (mức đơn vị chốt + điểm tháng thật). */
  cstdcsPreview: async (periodId: string, departmentId: string) =>
    (await apiClient.get<{ result: CstdcsPreviewItem[] }>("/api/ees/v1/voting/unit-sessions/cstdcs-preview",
      { params: { periodId, departmentId }, timeout: HEAVY_TIMEOUT })).data.result ?? [],
  extend: async (id: string, minutes: number) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>(`/api/ees/v1/voting/sessions/${id}/extend`, null, { params: { minutes } })).data.result,
  close: async (id: string) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>(`/api/ees/v1/voting/sessions/${id}/close`)).data.result,
  rerate: async (evaluationId: string, rating: AnnualEvaluationRating, note: string) =>
    (await apiClient.put<{ result: string }>(`/api/ees/v1/voting/unit-ratings/${evaluationId}`, { rating, note })).data.result,
  /** Bầu lại 1 lần vẫn bằng tỷ lệ: chủ trì chọn người lấy suất CSTĐCS (bắt buộc lý do). */
  pickTie: async (periodId: string, departmentId: string, evaluationIds: string[], reason: string) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>("/api/ees/v1/voting/unit-sessions/tie-pick",
      { periodId, departmentId, evaluationIds, reason })).data.result,
  /** Phòng bỏ phiếu: vòng đơn vị đang mở theo mã QR chiếu tại cuộc họp. */
  join: async (code: string) =>
    (await apiClient.get<{ result: VoteSessionResponseDto }>("/api/ees/v1/voting/unit-sessions/join", { params: { code } })).data.result,
  /** "Hoàn thành & tiếp tục": ký Mẫu 6 (chữ ký Trưởng đơn vị) cho người được bầu CSTĐCS. */
  complete: async (periodId: string, departmentId: string) =>
    (await apiClient.post<{ result: string }>("/api/ees/v1/voting/unit-sessions/complete", { periodId, departmentId })).data.result,
  openForMe: async () =>
    (await apiClient.get<{ result: VoteSessionResponseDto[] }>("/api/ees/v1/voting/sessions/open-for-me")).data.result ?? [],
};

export const ROUND_TITLES: Record<RoundKind, string> = {
  UNIT_RATING: "Vòng 1 · Biểu quyết xếp loại",
  UNIT_CSTDCS: "Vòng 2 · Bầu Chiến sĩ thi đua cơ sở",
  UNIT_CSTDCS_TIE: "Bầu lại · Những người bằng tỷ lệ ở suất cuối",
  SCHOOL_CSTDCS: "Hội đồng trường · Bầu CSTĐCS suất thêm",
  SCHOOL_CSTDCS_TIE: "Hội đồng trường · Bầu lại (bằng tỷ lệ)",
};

export function useSecondsLeft(expiresAt?: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!expiresAt) return; // no countdown → no per-second re-render
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  return expiresAt ? Math.max(0, Math.floor((new Date(expiresAt).getTime() - now) / 1000)) : 0;
}

export const mmss = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

/** Votes open for the signed-in user right now (unit meeting rounds and the school council vote). */
export const useOpenVotes = () =>
  useQuery({ queryKey: ["open-votes"], queryFn: meetingApi.openForMe, refetchInterval: 10_000 });
