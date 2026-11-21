import { BadgeCheck, MessageSquareText, RotateCcw, Send, History } from "lucide-react";
import type { EvaluationAction, EvaluationActionLogDto } from "@/services/evaluation.types";

const ACTIONS: Record<EvaluationAction, { label: string; icon: typeof Send; tone: string }> = {
  SUBMITTED: { label: "Nộp hồ sơ", icon: Send, tone: "text-[#21409A] bg-blue-50 border-blue-200" },
  RESUBMITTED: { label: "Nộp lại sau khi bị trả về", icon: Send, tone: "text-[#21409A] bg-blue-50 border-blue-200" },
  PARTY_REVIEWED: { label: "Chi bộ nhận xét (Mẫu 03)", icon: MessageSquareText, tone: "text-violet-700 bg-violet-50 border-violet-200" },
  APPROVED: { label: "Duyệt vào danh sách bình xét", icon: BadgeCheck, tone: "text-emerald-700 bg-emerald-50 border-emerald-200" },
  RETURNED: { label: "Trả về để sửa", icon: RotateCcw, tone: "text-red-600 bg-red-50 border-red-200" },
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });

/** Lịch sử xử lý hồ sơ tự đánh giá: ai nộp / nhận xét / duyệt / trả về, lúc nào, lý do. */
export function EvaluationHistory({ items }: { items?: EvaluationActionLogDto[] }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
        <History className="h-4 w-4 text-[#21409A]" />
        Lịch sử xử lý hồ sơ
      </h3>
      <ol className="space-y-2.5">
        {items.map((h, i) => {
          const meta = ACTIONS[h.action] ?? { label: h.action, icon: History, tone: "text-slate-600 bg-slate-50 border-slate-200" };
          const Icon = meta.icon;
          return (
            <li key={`${h.createdAt}-${i}`} className="flex items-start gap-3">
              <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${meta.tone}`}>
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 text-sm">
                <div className="font-medium text-slate-900">{meta.label}</div>
                <div className="text-xs text-slate-500">
                  {h.actorName || h.actorPersonalId} · {when(h.createdAt)}
                </div>
                {h.note && <div className="mt-0.5 break-words text-xs text-slate-700">{h.note}</div>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
