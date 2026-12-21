import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Các bước của wizard theo chiều ngang: bước đã xong màu xanh lá có dấu tick, bước hiện tại màu xanh dương, chỉ có
 * đường nối giữa các vòng tròn. `canGoTo` quyết định bước nào bấm được (mặc định: các bước đã tới).
 */
export function StepperBar({
  steps,
  current,
  onStep,
  canGoTo,
}: {
  steps: string[];
  /** tính từ 1 */
  current: number;
  onStep?: (step: number) => void;
  canGoTo?: (step: number) => boolean;
}) {
  const n = steps.length;
  const allowed = (step: number) => (canGoTo ? canGoTo(step) : step <= current);
  return (
    <div className="relative pt-1 pb-1">
      {steps.slice(1).map((_, i) => {
        const seg = i + 1;
        return (
          <div
            key={seg}
            className="pointer-events-none absolute top-4 h-0.5 -translate-y-1/2"
            style={{ left: `calc(${(seg - 0.5) * (100 / n)}% + 20px)`, width: `calc(${100 / n}% - 40px)` }}
          >
            <div
              className={cn(
                "h-full w-full transition-colors duration-300",
                current > seg ? "bg-[#21409A]" : "bg-slate-200",
              )}
            />
          </div>
        );
      })}
      <ol className="relative z-10 grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {steps.map((label, i) => {
          const step = i + 1;
          const active = current === step;
          const done = current > step;
          const clickable = !!onStep && allowed(step) && !active;
          return (
            <li key={label}>
              <button
                type="button"
                disabled={!clickable}
                onClick={() => onStep?.(step)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex w-full flex-col items-center text-center",
                  clickable ? "cursor-pointer" : "cursor-default",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold shadow-xs transition-all duration-200",
                    done && "bg-emerald-600 text-white ring-4 ring-emerald-50",
                    active && "scale-105 bg-[#21409A] text-white ring-4 ring-blue-100",
                    !done && !active && "border-2 border-slate-300 bg-white text-slate-500 ring-4 ring-white",
                  )}
                >
                  {done ? <CheckCircle2 className="h-4 w-4 text-white" aria-hidden /> : step}
                </span>
                <span
                  className={cn(
                    "mt-1.5 px-0.5 text-sm font-medium leading-snug",
                    active ? "text-[#21409A]" : done ? "text-emerald-700" : "text-slate-600",
                  )}
                >
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
