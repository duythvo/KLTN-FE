/**
 * Tên dùng chung (UI_RULES §12) — mỗi khái niệm một cách gọi trên mọi màn hình.
 * Trạng thái sáng kiến ở features/innovations/status.ts, trạng thái đợt ở features/innovationRounds/roundDisplay.ts.
 */

export const COUNCIL_STATUS: Record<string, { label: string; className: string }> = {
  NEW: { label: "Mới lập", className: "bg-slate-100 text-slate-700" },
  IN_PROGRESS: { label: "Đang chấm", className: "bg-amber-50 text-amber-700" },
  COMPLETED: { label: "Đã kết thúc", className: "bg-emerald-50 text-emerald-700" },
  CANCELLED: { label: "Đã huỷ", className: "bg-red-50 text-red-700" },
};
export const councilStatusOf = (status?: string | null) =>
  COUNCIL_STATUS[status ?? ""] ?? { label: status || "—", className: "bg-slate-100 text-slate-700" };

/** Kết luận của hội đồng về một sáng kiến. */
export const COUNCIL_RESULT = { PASSED: "Đạt", FAILED: "Không đạt", PENDING: "Chờ" } as const;

export const COUNCIL_LEVEL: Record<string, string> = { KHOA: "Hội đồng Khoa", TRUONG: "Hội đồng Trường" };
