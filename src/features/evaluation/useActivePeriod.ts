import { useQuery } from "@tanstack/react-query";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto } from "@/services/evaluation.types";

/**
 * Đợt đánh giá đang diễn ra (status OPEN — backend chỉ cho một đợt mở, của năm học hiện tại).
 * Trang thao tác dùng đợt này, không cho chọn đợt khác; chỉ trang xem lịch sử mới chọn đợt cũ (dùng `periods`).
 * Danh sách đợt được cache 60 giây dùng chung giữa các trang.
 */
export function useActivePeriod(enabled = true) {
  const query = useQuery({ queryKey: ["evaluation-periods"], queryFn: evaluationApi.getPeriods, enabled, staleTime: 60_000 });
  const periods: PeriodResponseDto[] = query.data ?? [];
  return {
    activePeriod: periods.find((p) => p.status === "OPEN") ?? null,
    /** Đợt nhận điểm tháng: đang chuẩn bị (trước khi mở) hoặc đang mở (PHASE-11). */
    ratingPeriod: periods.find((p) => p.status === "PREPARING" || p.status === "OPEN") ?? null,
    periods,
    loading: query.isLoading,
    error: query.error,
  };
}
