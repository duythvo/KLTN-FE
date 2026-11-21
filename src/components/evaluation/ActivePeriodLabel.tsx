import type { PeriodResponseDto } from "@/services/evaluation.types";

/**
 * Nhãn đợt đánh giá đang diễn ra (chỉ đọc) — trang thao tác không cho chọn đợt khác;
 * xem đợt cũ dùng các trang lịch sử.
 */
export function ActivePeriodLabel({ period }: { period?: PeriodResponseDto | null }) {
  if (!period) {
    return (
      <span className="inline-flex h-9 items-center rounded-md border border-amber-200 bg-amber-50 px-3 text-xs text-amber-800">
        Chưa có đợt đánh giá nào đang mở
      </span>
    );
  }
  return (
    <span className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800"
      title="Đợt đánh giá đang diễn ra">
      <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
      {period.academicYear} — {period.name}
    </span>
  );
}
