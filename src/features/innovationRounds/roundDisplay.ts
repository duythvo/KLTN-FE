import type { InnovationRoundStatus, PhaseType } from "@/services/innovationRound.types";
import { format, isAfter, isWithinInterval } from "date-fns";

/** Giao diện dùng chung của đợt sáng kiến và các giai đoạn (tab tổng quan, hộp chi tiết). */
export const ROUND_STATUS: Record<InnovationRoundStatus, { label: string; className: string }> = {
  DRAFT: { label: "Nháp", className: "border-amber-200 text-amber-800 bg-amber-50" },
  ACTIVE: { label: "Đang hoạt động", className: "border-emerald-200 text-emerald-800 bg-emerald-50" },
  COMPLETE: { label: "Hoàn thành", className: "border-indigo-200 text-indigo-800 bg-indigo-50" },
  DISABLED: { label: "Đã huỷ", className: "border-red-200 text-red-800 bg-red-50" },
};

/** Hiển thị cho trạng thái đợt không xác định. */
export const UNKNOWN_ROUND_STATUS = {
  label: "Không xác định",
  className: "border-slate-200 text-slate-700 bg-slate-50",
};

const PHASE_TYPE_LABELS: Record<PhaseType, string> = {
  SUBMISSION: "Nộp hồ sơ",
  SCORING: "Chấm điểm",
  ANNOUNCEMENT: "Công bố",
};

/** Trạng thái giai đoạn so với hôm nay. */
export type PhaseStatus = "COMPLETED" | "ACTIVE" | "UPCOMING";

/** Trạng thái của giai đoạn so với hôm nay: sắp tới / đang diễn ra / đã xong. */
export function phaseStatus(startDate?: string, endDate?: string): PhaseStatus {
  if (!startDate || !endDate) return "UPCOMING";
  const now = new Date();
  const e = new Date(endDate);
  e.setHours(23, 59, 59, 999);
  if (isAfter(now, e)) return "COMPLETED";
  if (isWithinInterval(now, { start: new Date(startDate), end: e })) return "ACTIVE";
  return "UPCOMING";
}

/** Nhãn loại giai đoạn; dữ liệu cũ không có loại thì đoán từ tên. */
export function phaseTypeLabel(phase: { name?: string; phaseType?: PhaseType }): string {
  if (phase.phaseType && PHASE_TYPE_LABELS[phase.phaseType]) return PHASE_TYPE_LABELS[phase.phaseType];
  const n = (phase.name || "").toLowerCase();
  if (n.includes("nộp") || n.includes("hồ sơ") || n.includes("đăng ký")) return PHASE_TYPE_LABELS.SUBMISSION;
  if (n.includes("chấm") || n.includes("đánh giá") || n.includes("thẩm định")) return PHASE_TYPE_LABELS.SCORING;
  if (n.includes("công bố") || n.includes("hội đồng") || n.includes("kết quả")) return PHASE_TYPE_LABELS.ANNOUNCEMENT;
  return "Giai đoạn";
}

/** The step number is shown separately, so drop a repeated "Giai đoạn N:" prefix. */
export const phaseTitle = (name?: string) => (name || "").replace(/^Giai đoạn\s*\d+\s*[:.\-–]\s*/i, "");

/** Định dạng ngày d/M/yyyy ("?" nếu không có). */
export function formatDay(dateStr?: string): string {
  if (!dateStr) return "?";
  try {
    return format(new Date(dateStr), "d/M/yyyy");
  } catch {
    return dateStr;
  }
}

/** Sắp giai đoạn theo thứ tự, rồi theo ngày bắt đầu, rồi theo tên. */
export function sortPhases<T extends { phaseOrder?: number; startDate?: string; name?: string }>(list: T[] = []): T[] {
  return [...list].sort((a, b) => {
    if (a.phaseOrder != null && b.phaseOrder != null && a.phaseOrder !== b.phaseOrder)
      return a.phaseOrder - b.phaseOrder;
    if (a.startDate && b.startDate) return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
    return (a.name || "").localeCompare(b.name || "");
  });
}

/** Giai đoạn đã xong tính đủ, giai đoạn đang chạy tính một nửa; giai đoạn Công bố tính đủ ngay khi bắt đầu (lúc đó kết quả đã công bố). */
export function phaseProgress(phases: { startDate?: string; endDate?: string; phaseType?: PhaseType }[]): number {
  if (phases.length === 0) return 0;
  const score = phases.reduce((sum, p) => {
    const st = phaseStatus(p.startDate, p.endDate);
    return (
      sum + (st === "COMPLETED" || (st === "ACTIVE" && p.phaseType === "ANNOUNCEMENT") ? 1 : st === "ACTIVE" ? 0.5 : 0)
    );
  }, 0);
  return Math.min(100, Math.round((score / phases.length) * 100));
}
