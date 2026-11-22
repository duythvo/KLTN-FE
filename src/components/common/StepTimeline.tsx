import { format } from "date-fns";
import { Check, History } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProgressStep } from "./ProgressSteps";

export interface TimelineEvent {
  /** key của bước mà việc này thuộc về. */
  step: string;
  label: string;
  at: string;
  actor?: string;
  note?: string | null;
  tone?: "default" | "danger" | "success";
}

const DOT = {
  default: "bg-[#21409A]",
  danger: "bg-rose-500",
  success: "bg-emerald-500",
};

/**
 * Lịch sử theo bước (kiểu theo dõi đơn hàng): mỗi bước là một nút, các việc đã xảy ra trong bước mọc thành nhánh bên dưới.
 * Việc mới nhất được làm nổi. current = steps.length: tất cả đã xong.
 */
export function StepTimeline({ steps, current, error, events, title = "Lịch sử hồ sơ", className }: {
  steps: ProgressStep[];
  current: number;
  error?: boolean;
  events: TimelineEvent[];
  title?: string;
  className?: string;
}) {
  const sorted = [...events].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const latest = sorted[sorted.length - 1];

  return (
    <section className={cn("rounded-xl border border-slate-200 bg-white p-5", className)}>
      <h3 className="mb-4 flex items-center gap-2 text-base font-semibold text-primary">
        <History className="h-5 w-5 text-[#21409A]" aria-hidden />
        {title}
      </h3>
      <ol>
        {steps.map((s, i) => {
          const done = i < current;
          const now = i === current;
          const mine = sorted.filter((e) => e.step === s.key);
          return (
            <li key={s.key} className="relative pb-5 pl-10 last:pb-0">
              {i < steps.length - 1 && (
                <span aria-hidden className={cn("absolute left-[13px] top-7 bottom-0 w-0.5", done ? "bg-emerald-500" : "bg-slate-200")} />
              )}
              <span
                className={cn(
                  "absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold",
                  done && "bg-emerald-600 text-white",
                  now && !error && "bg-white text-[#21409A] ring-2 ring-[#21409A]",
                  now && error && "bg-white text-rose-600 ring-2 ring-rose-500",
                  !done && !now && "bg-white text-slate-400 ring-1 ring-slate-300",
                )}
              >
                {done ? <Check className="h-4 w-4" aria-label="Đã xong" /> : i + 1}
              </span>
              <p className={cn("pt-0.5 text-sm", done || now ? "font-semibold text-slate-900" : "text-slate-400")}>{s.label}</p>
              {now && !error && <p className="text-sm text-[#21409A]">{s.waiting ?? "Đang thực hiện"}</p>}

              {mine.length > 0 && (
                <ul className="mt-2 space-y-3 border-l border-dashed border-slate-300 pl-4">
                  {mine.map((e, k) => {
                    const isLatest = e === latest;
                    return (
                      <li key={k} className="relative">
                        <span aria-hidden className={cn("absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white", isLatest ? DOT[e.tone ?? "default"] : "bg-slate-300")} />
                        <p className={cn("text-sm", isLatest ? "font-medium text-slate-900" : "text-slate-700")}>{e.label}</p>
                        <p className="text-sm text-slate-500">
                          {format(new Date(e.at), "HH:mm dd/MM/yyyy")}{e.actor ? `, ${e.actor}` : ""}
                        </p>
                        {e.note && <p className="mt-1 break-words rounded-md bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700">{e.note}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
