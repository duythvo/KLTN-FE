import { format } from "date-fns";
import { Check, History } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProgressStep } from "./ProgressSteps";

/** Một sự kiện trên StepTimeline. */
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

/** Việc cũ: chấm nhạt nhưng vẫn giữ màu kết quả (thông qua / không thông qua). */
const TONE_DOT = {
  default: "bg-slate-300",
  danger: "bg-rose-300",
  success: "bg-emerald-300",
};

/**
 * Lịch sử theo bước (kiểu theo dõi đơn hàng): mỗi bước là một nút, các việc đã xảy ra trong bước mọc thành nhánh bên dưới.
 * Việc mới nhất được làm nổi. current = steps.length: tất cả đã xong.
 */
export function StepTimeline({
  steps,
  current,
  error,
  events,
  title = "Lịch sử hồ sơ",
  className,
}: {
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
                <span
                  aria-hidden
                  className={cn("absolute left-[13px] top-7 bottom-0 w-0.5", done ? "bg-emerald-500" : "bg-slate-200")}
                />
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
              <p className={cn("pt-0.5 text-sm", done || now ? "font-semibold text-slate-900" : "text-slate-400")}>
                {s.label}
              </p>
              {now && !error && <p className="text-sm text-[#21409A]">{s.waiting ?? "Đang thực hiện"}</p>}

              {mine.length > 0 && (
                <ul className="mt-2 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200">
                  {mine.map((e, k) => {
                    const isLatest = e === latest;
                    return (
                      <li key={k} className={cn("flex gap-2.5 px-3 py-2", isLatest && "bg-blue-50/60")}>
                        <span
                          aria-hidden
                          className={cn(
                            "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                            isLatest ? DOT[e.tone ?? "default"] : TONE_DOT[e.tone ?? "default"],
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                            <p
                              className={cn(
                                "text-sm",
                                isLatest ? "font-semibold text-slate-900" : "font-medium text-slate-800",
                              )}
                            >
                              {e.label}
                            </p>
                            <time dateTime={e.at} className="shrink-0 text-xs tabular-nums text-slate-500">
                              {format(new Date(e.at), "HH:mm dd/MM/yyyy")}
                            </time>
                          </div>
                          {e.actor && <p className="text-sm text-slate-600">{e.actor}</p>}
                          {e.note && (
                            <p className="mt-1 break-words rounded-md bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700">
                              {e.note}
                            </p>
                          )}
                        </div>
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
