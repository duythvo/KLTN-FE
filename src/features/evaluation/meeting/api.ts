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

/** Lịch 3 vòng bỏ phiếu do Trưởng khoa đặt (ISO); vòng 3 = bầu lại khi bằng tỷ lệ ở suất cuối (tuỳ chọn). */
export interface UnitVoteSchedule {
  round1Start: string; round1End: string; round2Start: string; round2End: string;
  round3Enabled: boolean; round3Start?: string | null; round3End?: string | null;
}

export interface UnitVoteScheduleView {
  schedule?: UnitVoteSchedule | null;
  /** Khung giai đoạn bình xét: chốt danh sách (hạn duyệt hồ sơ) → hạn nộp hồ sơ đơn vị. */
  windowStart?: string | null;
  windowEnd?: string | null;
  /** Số người không đạt vòng 1 còn chờ Trưởng khoa xếp loại lại (vòng 2 chờ). */
  pendingRerates: number;
  editable: boolean;
}

/** Bình xét online: vòng 1 biểu quyết mức tự xếp loại, vòng 2 bầu CSTĐCS, vòng 3 bầu lại khi bằng phiếu — tự mở / đóng theo lịch. */
export const meetingApi = {
  current: async (periodId: string, departmentId: string, kind: RoundKind) =>
    // chưa mở vòng: backend bỏ "result": null khỏi JSON → undefined, React Query coi là lỗi → trả null
    (await apiClient.get<{ result?: VoteSessionResponseDto | null }>("/api/ees/v1/voting/unit-sessions/current",
      { params: { periodId, departmentId, kind } })).data.result ?? null,
  /** Người đăng ký CSTĐCS còn đủ điều kiện sau họp không (mức đơn vị chốt + điểm tháng thật). */
  cstdcsPreview: async (periodId: string, departmentId: string) =>
    (await apiClient.get<{ result: CstdcsPreviewItem[] }>("/api/ees/v1/voting/unit-sessions/cstdcs-preview",
      { params: { periodId, departmentId }, timeout: HEAVY_TIMEOUT })).data.result ?? [],
  /** Đóng vòng Hội đồng trường (vòng đơn vị tự đóng theo lịch). */
  close: async (id: string) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>(`/api/ees/v1/voting/sessions/${id}/close`)).data.result,
  rerate: async (evaluationId: string, rating: AnnualEvaluationRating, note: string) =>
    (await apiClient.put<{ result: string }>(`/api/ees/v1/voting/unit-ratings/${evaluationId}`, { rating, note })).data.result,
  /** Bằng tỷ lệ ở suất cuối (không bật vòng 3, hoặc vòng 3 vẫn bằng): Trưởng khoa chọn người lấy suất (bắt buộc lý do). */
  /** Trưởng khoa đề nghị (add) / bỏ đề nghị CSTĐCS vượt trần 15% — người > 50% phiếu ngoài suất, bắt buộc lý do khi đề nghị. */
  overCeiling: async (periodId: string, departmentId: string, evaluationId: string, add: boolean, reason?: string) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>("/api/ees/v1/voting/unit-sessions/over-ceiling",
      { periodId, departmentId, evaluationId, add, reason })).data.result,
  pickTie: async (periodId: string, departmentId: string, evaluationIds: string[], reason: string) =>
    (await apiClient.post<{ result: VoteSessionResponseDto }>("/api/ees/v1/voting/unit-sessions/tie-pick",
      { periodId, departmentId, evaluationIds, reason })).data.result,
  /** Lịch bỏ phiếu bình xét online của đơn vị (gọi cũng làm hệ thống mở / đóng các vòng đã tới giờ). */
  schedule: async (periodId: string, departmentId: string) =>
    (await apiClient.get<{ result: UnitVoteScheduleView }>("/api/ees/v1/voting/unit-sessions/schedule", { params: { periodId, departmentId } })).data.result,
  /** Trưởng khoa đặt lịch: mỗi vòng ≥ 1 ngày, nối tiếp nhau, trong giai đoạn bình xét; vòng 3 tuỳ chọn. */
  saveSchedule: async (periodId: string, departmentId: string, schedule: UnitVoteSchedule) =>
    (await apiClient.put<{ result: UnitVoteScheduleView }>("/api/ees/v1/voting/unit-sessions/schedule", { periodId, departmentId, schedule })).data.result,
  /** "Hoàn thành & tiếp tục": ký Mẫu 6 (chữ ký Trưởng đơn vị) cho người được bầu CSTĐCS; không gửi chữ ký thì dùng chữ ký Profile. */
  complete: async (periodId: string, departmentId: string, signature?: string) =>
    (await apiClient.post<{ result: string }>("/api/ees/v1/voting/unit-sessions/complete", { periodId, departmentId, signature })).data.result,
  openForMe: async () =>
    (await apiClient.get<{ result: VoteSessionResponseDto[] }>("/api/ees/v1/voting/sessions/open-for-me")).data.result ?? [],
};

export const ROUND_TITLES: Record<RoundKind, string> = {
  UNIT_RATING: "Vòng 1 · Biểu quyết xếp loại",
  UNIT_CSTDCS: "Vòng 2 · Bầu Chiến sĩ thi đua cơ sở",
  UNIT_CSTDCS_TIE: "Vòng 3 · Bầu lại những người bằng tỷ lệ ở suất cuối",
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

const pad = (n: number) => String(n).padStart(2, "0");
/** Thời gian còn lại: "mm:ss" dưới 1 giờ, "hh:mm:ss" dưới 1 ngày, "N ngày hh:mm" khi dài hơn. */
export const mmss = (seconds: number) => {
  const d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / 3600), m = Math.floor((seconds % 3600) / 60), sec = seconds % 60;
  if (d > 0) return `${d} ngày ${pad(h)}:${pad(m)}`;
  if (h > 0) return `${pad(h)}:${pad(m)}:${pad(sec)}`;
  return `${pad(m)}:${pad(sec)}`;
};

/** Vòng còn từ 24 giờ trở lên: chỉ ghi giờ kết thúc; dưới 24 giờ: đồng hồ đếm ngược (hết giờ vòng tự đóng). */
export const COUNTDOWN_SECONDS = 24 * 3600;
export const timeLeftLabel = (seconds: number, expiresAt?: string | null) =>
  seconds >= COUNTDOWN_SECONDS && expiresAt
    ? new Date(expiresAt).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })
    : mmss(seconds);

/** Votes open for the signed-in user right now (unit meeting rounds and the school council vote). */
export const useOpenVotes = () =>
  // 30 giây, dừng khi tab ẩn: vòng mở / đóng do tác vụ nền (≤ 30 giây) — không cần hỏi dày
  useQuery({ queryKey: ["open-votes"], queryFn: meetingApi.openForMe, refetchInterval: 30_000, refetchIntervalInBackground: false });
