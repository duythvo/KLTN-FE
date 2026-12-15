import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PhaseStep {
  label: string;
  /** dòng phụ dưới tên (vd. ngày bắt đầu – kết thúc) */
  sub?: string;
  state: "done" | "current" | "upcoming";
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Thanh giai đoạn ngang (trang chủ): vòng số 01, 02…; bước đã qua tô đầy kèm dấu tích, bước đang diễn ra viền xanh có quầng,
 * đường nối tô xanh tới bước hiện tại. Màn hình hẹp thì cuộn ngang, không xuống dòng.
 */
export function PhaseStepper({ steps, className }: { steps: PhaseStep[]; className?: string }) {
  const n = steps.length;
  if (n === 0) return null;
  return (
    <div className={cn("overflow-x-auto pb-1", className)}>
      <ol className="relative grid min-w-[560px]" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {steps.map((step, i) => {
          const done = step.state === "done";
          const current = step.state === "current";
          // đoạn nối từ bước này sang bước sau: xanh khi bước sau đã tới (đã qua hoặc đang diễn ra)
          const reached = i < n - 1 && steps[i + 1].state !== "upcoming";
          return (
            <li key={`${step.label}-${i}`} aria-current={current ? "step" : undefined} className="relative flex flex-col items-center px-1 text-center">
              {i < n - 1 && (
                <span aria-hidden className={cn("absolute top-[15px] left-[calc(50%+20px)] h-0.5 w-[calc(100%-40px)] rounded-full transition-colors",
                  reached ? "bg-[#21409A]" : "bg-slate-200")} />
              )}
              <span className={cn("relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-all",
                done && "bg-[#21409A] text-white",
                current && "border-2 border-[#21409A] bg-white text-[#21409A] ring-4 ring-blue-100",
                !done && !current && "border border-slate-300 bg-white text-slate-500")}>
                {done ? <Check className="h-4 w-4" aria-label="Đã qua" /> : pad(i + 1)}
              </span>
              <span className={cn("mt-2 text-sm leading-snug", current ? "font-semibold text-slate-900" : done ? "font-medium text-slate-700" : "text-slate-600")}>
                {step.label}
              </span>
              {step.sub && (
                <span className={cn("mt-0.5 text-xs tabular-nums", current ? "font-medium text-[#21409A]" : "text-slate-500")}>{step.sub}</span>
              )}
              {current && <span className="mt-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#21409A]">Đang diễn ra</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
