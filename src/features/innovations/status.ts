import type { InnovationStatus } from "@/services/innovation.types";

export const INNOVATION_STATUS_CONFIG = {
  DRAFT: { label: "Bản nháp", className: "bg-slate-100 text-slate-700" },
  SUBMITTED: { label: "Đã nộp", className: "bg-blue-100 text-blue-800" },
  PENDING_KHOA_REVIEW: { label: "Chờ khoa duyệt", className: "bg-amber-100 text-amber-900" },
  KHOA_APPROVED: { label: "Khoa đã duyệt", className: "bg-teal-100 text-teal-800" },
  KHOA_REJECTED: { label: "Khoa từ chối", className: "bg-red-100 text-red-800" },
  PENDING_TRUONG_REVIEW: { label: "Chờ trường duyệt", className: "bg-amber-100 text-amber-900" },
  TRUONG_APPROVED: { label: "Trường đạt – chờ công bố", className: "bg-teal-100 text-teal-800" },
  TRUONG_REJECTED: { label: "Trường từ chối", className: "bg-red-100 text-red-800" },
  FINAL_APPROVED: { label: "Đã công nhận", className: "bg-emerald-100 text-emerald-800" },
} satisfies Record<InnovationStatus, { label: string; className: string }>;

export const INNOVATION_STATUS_OPTIONS = [
  { value: "ALL", label: "Tất cả trạng thái" },
  ...Object.entries(INNOVATION_STATUS_CONFIG).map(([value, { label }]) => ({ value, label })),
];
