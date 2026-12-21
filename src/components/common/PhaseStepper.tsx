import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Một bước của PhaseStepper. */
export interface PhaseStep {
  label: string;
  /** dòng phụ dưới tên (vd. ngày bắt đầu – kết thúc) */
  sub?: string;
  state: "done" | "current" | "upcoming";
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Thanh giai đoạn ngang (trang chủ): vòng số 01, 02…; bước đã qua tô đầy kèm dấu tích, bước đang diễn ra có nhịp tim (sóng lan),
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
            <li
              key={`${step.label}-${i}`}
              aria-current={current ? "step" : undefined}
              className="relative flex flex-col items-center px-1 text-center"
            >
              {i < n - 1 && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-[15px] left-[calc(50%+20px)] h-0.5 w-[calc(100%-40px)] rounded-full transition-colors",
                    reached ? "bg-[#21409A]" : "bg-slate-200",
                  )}
                />
              )}
              <span className="relative z-10 flex h-8 w-8 items-center justify-center">
                {/* nhịp tim: sóng lan ra quanh bước đang diễn ra (tắt khi người dùng chọn giảm chuyển động) */}
                {current && (
                  <>
                    <span
                      aria-hidden
                      className="absolute inset-0 rounded-full bg-[#21409A]/30 animate-ping [animation-duration:1.6s] motion-reduce:hidden"
                    />
                    <span
                      aria-hidden
                      className="absolute -inset-1 rounded-full bg-blue-100 animate-pulse motion-reduce:animate-none"
                    />
                  </>
                )}
                <span
                  className={cn(
                    "relative flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-all",
                    done && "bg-[#21409A] text-white",
                    current && "bg-[#21409A] text-white shadow-md shadow-blue-300/60",
                    !done && !current && "border border-slate-300 bg-white text-slate-500",
                  )}
                >
                  {done ? <Check className="h-4 w-4" aria-label="Đã qua" /> : pad(i + 1)}
                </span>
              </span>
              <span
                title={step.label}
                className={cn(
                  "mt-2 max-w-full truncate text-sm",
                  current ? "font-semibold text-slate-900" : done ? "font-medium text-slate-700" : "text-slate-600",
                )}
              >
                {step.label}
              </span>
              {step.sub && (
                <span
                  className={cn(
                    "mt-0.5 whitespace-nowrap text-xs tabular-nums",
                    current ? "font-medium text-[#21409A]" : "text-slate-500",
                  )}
                >
                  {step.sub}
                </span>
              )}
              {current && (
                <span className="mt-1 whitespace-nowrap rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#21409A]">
                  Đang diễn ra
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
