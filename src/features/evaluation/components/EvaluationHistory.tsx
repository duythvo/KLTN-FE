import { BadgeCheck, FilePlus2, History, MessageSquareText, RotateCcw, Send } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

/** Một thao tác: action là mã đã biết (SUBMITTED, APPROVED…) hoặc nhãn tự do (hiện nguyên văn). */
export interface HistoryItem {
  action: string;
  actorName?: string;
  actorPersonalId?: string;
  note?: string | null;
  createdAt: string;
}

const ACTIONS: Record<string, { label: string; icon: typeof Send; tone: string }> = {
  CREATED: { label: "Tạo hồ sơ", icon: FilePlus2, tone: "text-slate-600 bg-slate-50 ring-slate-200" },
  SUBMITTED: { label: "Nộp hồ sơ", icon: Send, tone: "text-[#21409A] bg-blue-50 ring-blue-200" },
  RESUBMITTED: { label: "Nộp lại sau khi bị trả về", icon: Send, tone: "text-[#21409A] bg-blue-50 ring-blue-200" },
  PARTY_REVIEWED: { label: "Chi bộ nhận xét (Mẫu 03)", icon: MessageSquareText, tone: "text-violet-700 bg-violet-50 ring-violet-200" },
  APPROVED: { label: "Đơn vị duyệt vào danh sách bình xét", icon: BadgeCheck, tone: "text-emerald-700 bg-emerald-50 ring-emerald-200" },
  RETURNED: { label: "Trả về để sửa", icon: RotateCcw, tone: "text-rose-600 bg-rose-50 ring-rose-200" },
};

interface Entry { action: string; actor?: string; note?: string; at: Date }

/**
 * Lịch sử xử lý hồ sơ dạng cây: mỗi ngày là một nhánh, bên dưới là các thao tác trong ngày (ai làm, lúc nào, ghi chú).
 * createdAt: thêm nút "Tạo hồ sơ" đầu cây. emptyText: hiện khi chưa có thao tác (không truyền thì ẩn hẳn).
 */
export function EvaluationHistory({ items, createdAt, emptyText, className }: {
  items?: HistoryItem[];
  createdAt?: string;
  emptyText?: string;
  className?: string;
}) {
  const entries: Entry[] = [
    ...(createdAt ? [{ action: "CREATED", at: new Date(createdAt) }] : []),
    ...(items ?? []).map((h) => ({ action: h.action, actor: h.actorName || h.actorPersonalId, note: h.note ?? undefined, at: new Date(h.createdAt) })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  if (entries.length === 0 && !emptyText) return null;

  const days = new Map<string, Entry[]>();
  for (const e of entries) {
    const key = format(e.at, "dd/MM/yyyy");
    days.set(key, [...(days.get(key) ?? []), e]);
  }

  return (
    <section className={cn("rounded-xl border border-slate-200 bg-white p-5", className)}>
      <h3 className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-900">
        <History className="h-5 w-5 text-[#21409A]" aria-hidden />
        Lịch sử hồ sơ
      </h3>
      {entries.length === 0 ? (
        <p className="text-sm text-slate-500">{emptyText}</p>
      ) : (
        <ol className="space-y-4">
          {[...days].map(([day, list]) => (
            <li key={day}>
              <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-700">
                <span className="h-3.5 w-3.5 rounded-full border-2 border-[#21409A] bg-white" aria-hidden />
                {day}
              </div>
              <ul className="ml-[6px] mt-2 space-y-3 border-l border-slate-200 pl-5">
                {list.map((e, i) => {
                  const meta = ACTIONS[e.action] ?? { label: e.action, icon: History, tone: "text-slate-600 bg-slate-50 ring-slate-200" };
                  return (
                    <li key={i} className="relative flex gap-3">
                      <span aria-hidden className="absolute -left-5 top-4 w-4 border-t border-slate-200" />
                      <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1", meta.tone)}>
                        <meta.icon className="h-4 w-4" aria-hidden />
                      </span>
                      <div className="min-w-0 text-sm">
                        <p className="font-medium text-slate-900">{meta.label}</p>
                        <p className="text-slate-500">
                          {format(e.at, "HH:mm")}{e.actor ? `, ${e.actor}` : ""}
                        </p>
                        {e.note && <p className="mt-1 break-words rounded-md bg-slate-50 px-2.5 py-1.5 text-slate-700">{e.note}</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
