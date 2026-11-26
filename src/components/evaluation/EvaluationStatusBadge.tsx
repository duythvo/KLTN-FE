import { NO_SCHOOL } from "@/features/evaluation/schoolMode";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/** 5 nhóm màu dùng chung cho mọi trạng thái của phân hệ Đánh giá. */
export type StatusTone = "draft" | "progress" | "success" | "danger" | "muted";

const TONE_CLASS: Record<StatusTone, string> = {
  draft: "bg-slate-100 text-slate-700 ring-slate-200",
  progress: "bg-blue-50 text-blue-800 ring-blue-200",
  success: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  danger: "bg-rose-50 text-rose-800 ring-rose-200",
  muted: "bg-slate-50 text-slate-500 ring-slate-200",
};

const TONE_OF: Record<string, StatusTone> = {
  DRAFT: "draft", WAITING: "draft",
  SUBMITTED: "progress", RESUBMITTED: "progress", PENDING: "progress", SIGNING: "progress", PARTY_REVIEWED: "progress",
  UNIT_APPROVED: "progress", APPRAISED: "progress", PENDING_COUNCIL_EXCEPTION: "progress",
  // không có cấp trường: đơn vị duyệt là bước cuối
  UNIT_REVIEWED: NO_SCHOOL ? "success" : "progress",
  APPROVED: "success", VERIFIED: "success", COMPLETED: "success", SIGNED: "success", FINAL_APPROVED: "success", COUNCIL_APPROVED: "success",
  RETURNED: "danger", REJECTED: "danger",
  CANCELLED: "muted",
};

export const statusTone = (status?: string | null): StatusTone => TONE_OF[status ?? ""] ?? "draft";

/** Nhãn lấy từ bảng nhãn của từng màn hình (ngữ cảnh khác nhau: "Bị trả về" / "Bị trả lại"…); màu theo trạng thái. */
export function EvaluationStatusBadge({ status, tone, title, className, children }: {
  status?: string | null; tone?: StatusTone; title?: string; className?: string; children: ReactNode;
}) {
  return <span title={title} className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1",
    TONE_CLASS[tone ?? statusTone(status)], className)}>{children}</span>;
}
