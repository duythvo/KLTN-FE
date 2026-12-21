import { format } from "date-fns";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Một bước của ProgressSteps. */
export interface ProgressStep {
  key: string;
  label: string;
  /** Thời điểm hoàn thành (ISO), hiện dưới nhãn khi bước đã xong. */
  at?: string;
  /** Khi là bước hiện tại: đang chờ ai / cần làm gì (StepTimeline hiện thay cho "Đang thực hiện"). */
  waiting?: string;
}

/**
 * Tiến trình của một hồ sơ: bước xong có dấu tích, bước hiện tại viền xanh (viền đỏ khi `error`), bước sau màu xám.
 * current = steps.length: tất cả đã xong. onSelect: bấm vào bước để mở nội dung của bước đó (selected = bước đang xem).
 */
export function ProgressSteps({
  steps,
  current,
  error,
  className,
  onSelect,
  canSelect,
  selected,
}: {
  steps: ProgressStep[];
  current: number;
  error?: boolean;
  className?: string;
  onSelect?: (index: number) => void;
  canSelect?: (index: number) => boolean;
  selected?: number;
}) {
  return (
    <ol className={cn("flex", className)} aria-label="Tiến trình hồ sơ">
      {steps.map((s, i) => {
        const done = i < current;
        const now = i === current;
        const clickable = !!onSelect && (canSelect ? canSelect(i) : true);
        const Body = clickable ? "button" : "div";
        return (
          <li
            key={s.key}
            aria-current={now ? "step" : undefined}
            className="relative flex flex-1 flex-col items-center px-1 text-center"
          >
            {i > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-[18px] right-1/2 h-0.5 w-full -translate-y-1/2",
                  i <= current ? "bg-emerald-500" : "bg-slate-200",
                )}
              />
            )}
            <Body
              {...(clickable ? { type: "button" as const, onClick: () => onSelect!(i) } : {})}
              className={cn(
                "relative z-10 flex flex-col items-center rounded-lg px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-[#21409A]/40",
                clickable && "cursor-pointer hover:bg-slate-50",
                selected === i && "bg-blue-50 hover:bg-blue-50",
              )}
            >
              <span
                className={cn(
                  "relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold",
                  done && "bg-emerald-600 text-white",
                  now && !error && "bg-white text-[#21409A] ring-2 ring-[#21409A]",
                  now && error && "bg-white text-rose-600 ring-2 ring-rose-500",
                  !done && !now && "bg-white text-slate-400 ring-1 ring-slate-300",
                )}
              >
                {done ? <Check className="h-4 w-4" aria-label="Đã xong" /> : i + 1}
              </span>
              <span
                className={cn(
                  "mt-2 text-sm leading-tight",
                  done || now ? "font-medium text-slate-900" : "text-slate-500",
                )}
              >
                {s.label}
              </span>
              {done && s.at && <span className="mt-0.5 text-sm text-slate-500">{format(new Date(s.at), "dd/MM")}</span>}
            </Body>
          </li>
        );
      })}
    </ol>
  );
}
