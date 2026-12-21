import type { InnovationStatus } from "@/services/innovation.types";

/**
 * Nguồn duy nhất của tên trạng thái sáng kiến (UI_RULES §12). Tên nói sáng kiến đang chờ ở đâu:
 * KHOA_APPROVED (chờ xếp HĐ Trường) và PENDING_TRUONG_REVIEW (đang ở HĐ Trường) đều là "Chờ Trường duyệt".
 */
export const INNOVATION_STATUS_CONFIG = {
  DRAFT: { label: "Bản nháp", className: "bg-slate-100 text-slate-700" },
  SUBMITTED: { label: "Đã nộp", className: "bg-blue-50 text-blue-700" },
  PENDING_KHOA_REVIEW: { label: "Chờ Khoa duyệt", className: "bg-amber-50 text-amber-700" },
  KHOA_APPROVED: { label: "Chờ Trường duyệt", className: "bg-amber-50 text-amber-700" },
  KHOA_REJECTED: { label: "Khoa từ chối", className: "bg-red-50 text-red-700" },
  PENDING_TRUONG_REVIEW: { label: "Chờ Trường duyệt", className: "bg-amber-50 text-amber-700" },
  TRUONG_APPROVED: { label: "Chờ công nhận", className: "bg-teal-50 text-teal-700" },
  TRUONG_REJECTED: { label: "Trường từ chối", className: "bg-red-50 text-red-700" },
  FINAL_APPROVED: { label: "Đã công nhận", className: "bg-emerald-50 text-emerald-700" },
} satisfies Record<InnovationStatus, { label: string; className: string }>;

/** Tên hiển thị của trạng thái sáng kiến. */
export const statusLabel = (status?: string | null) =>
  (status && INNOVATION_STATUS_CONFIG[status as InnovationStatus]?.label) || "—";

/**
 * Các lựa chọn lọc trạng thái cho một tập trạng thái, mỗi nhãn một lựa chọn: các trạng thái cùng nhãn được nối bằng
 * dấu phẩy (server nhận `status=A,B`). Bản nháp không bao giờ xuất hiện trong danh sách dùng chung.
 */
export function statusFilterOptions(statuses: InnovationStatus[]): { value: string; label: string }[] {
  const groups = new Map<string, InnovationStatus[]>();
  for (const s of statuses) {
    const label = INNOVATION_STATUS_CONFIG[s].label;
    groups.set(label, [...(groups.get(label) ?? []), s]);
  }
  return [...groups].map(([label, list]) => ({ value: list.join(","), label }));
}

/** Giá trị lựa chọn chứa `status` (một trạng thái đến từ link có thể thuộc một lựa chọn gộp). */
export function statusFilterValue(statuses: InnovationStatus[], status: string): string {
  if (status === "ALL" || status.includes(",")) return status;
  return statusFilterOptions(statuses).find((o) => o.value.split(",").includes(status))?.value ?? "ALL";
}

const ALL_STATUSES = Object.keys(INNOVATION_STATUS_CONFIG) as InnovationStatus[];
/** Lựa chọn lọc trạng thái cho mọi trạng thái (kèm "Tất cả"). */
export const INNOVATION_STATUS_OPTIONS = [
  { value: "ALL", label: "Tất cả trạng thái" },
  ...statusFilterOptions(ALL_STATUSES),
];
