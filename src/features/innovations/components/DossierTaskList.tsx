import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

/** Một việc trong danh sách hồ sơ cần hoàn thành. */
export interface DossierTask {
  key: string;
  label: string;
  done: boolean;
  /** required: chặn nộp hồ sơ; recommended: nên làm; optional: tùy chọn. */
  level: "required" | "recommended" | "optional";
  /** Neo tới phần tương ứng trên trang. */
  href: string;
}

const LEVEL_TAG = {
  required: { label: "Bắt buộc", variant: "destructive" },
  recommended: { label: "Nên làm", variant: "secondary" },
  optional: { label: "Tùy chọn", variant: "outline" },
} as const;

/** Việc cần làm theo thứ tự, cùng kiểu với stepper: số thứ tự / dấu tích, việc kế tiếp được làm nổi. */
export function DossierTaskList({
  tasks,
  onSelect,
}: {
  tasks: DossierTask[];
  /** Thay cho nhảy neo mặc định, ví dụ khi phải mở đúng tab trước. */
  onSelect?: (task: DossierTask) => void;
}) {
  // việc tùy chọn chỉ tính khi đã làm: mỗi dấu tích đều được đếm, không làm thì không kéo tiến độ xuống
  const counted = tasks.filter((t) => t.level !== "optional" || t.done);
  const doneCount = counted.filter((t) => t.done).length;
  const nextKey = tasks.find((t) => !t.done && t.level !== "optional")?.key;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold text-primary">Việc cần làm</h3>
        <span className="text-sm tabular-nums text-slate-500">
          {doneCount}/{counted.length} xong
        </span>
      </div>
      <Progress value={doneCount} max={counted.length} className="mt-3 [&>div]:bg-emerald-500" />

      <ol className="mt-4">
        {tasks.map((t, i) => {
          const next = t.key === nextKey;
          return (
            <li key={t.key} className="relative pb-4 last:pb-0">
              {i < tasks.length - 1 && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute left-[13px] top-8 bottom-0 w-0.5",
                    t.done ? "bg-emerald-500" : "bg-slate-200",
                  )}
                />
              )}
              <a
                href={t.href}
                onClick={
                  onSelect
                    ? (e) => {
                        e.preventDefault();
                        onSelect(t);
                      }
                    : undefined
                }
                aria-current={next ? "step" : undefined}
                className={cn(
                  "group -mx-2 flex gap-3 rounded-lg px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-[#21409A]/40",
                  next ? "bg-blue-50/70" : "hover:bg-slate-50",
                )}
              >
                <span
                  className={cn(
                    "relative z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                    t.done && "bg-emerald-600 text-white",
                    !t.done && next && "bg-white text-[#21409A] ring-2 ring-[#21409A]",
                    !t.done && !next && "bg-white text-slate-400 ring-1 ring-slate-300",
                  )}
                >
                  {t.done ? <Check className="h-4 w-4" aria-label="Đã xong" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block text-sm",
                      t.done ? "text-slate-500 line-through decoration-slate-300" : "font-medium text-slate-900",
                    )}
                  >
                    {t.label}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {t.done ? (
                      <Badge className="text-sm" variant="success">
                        Đã xong
                      </Badge>
                    ) : (
                      <>
                        {next && (
                          <Badge className="text-sm" variant="secondary">
                            Làm tiếp theo
                          </Badge>
                        )}
                        <Badge className="text-sm" variant={LEVEL_TAG[t.level].variant}>
                          {LEVEL_TAG[t.level].label}
                        </Badge>
                      </>
                    )}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
