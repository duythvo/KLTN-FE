import { PageLoading } from "@/components/common/PageLoading";
import type { ReactNode } from "react";
import { CalendarRange, CheckCircle2, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

/** Trạng thái giai đoạn so với hôm nay. */
export type PhaseState = "COMPLETED" | "ACTIVE" | "UPCOMING";
/** Một giai đoạn hiển thị trên PhaseTimeline. */
export interface PhaseItem {
  key: string;
  /** Dòng ngắn trên tiêu đề (loại giai đoạn). */
  eyebrow?: string;
  title: string;
  /** Khoảng ngày hoặc hạn chót hiển thị bên phải. */
  dateText?: string;
  status: PhaseState;
}

const STATUS_LABEL: Record<PhaseState, string> = {
  COMPLETED: "Hoàn thành",
  ACTIVE: "Đang diễn ra",
  UPCOMING: "Sắp tới",
};

/**
 * Các giai đoạn của một quy trình: thanh tiến độ hết chiều ngang, rồi mỗi giai đoạn một thẻ xếp dọc
 * (đợt sáng kiến và kỳ đánh giá). Truyền onSelect để chọn được thẻ.
 */
export function PhaseTimeline({
  items,
  progress,
  title = "Giai đoạn",
  loading,
  emptyText = "Chưa có giai đoạn",
  emptyAction,
  actions,
  selectedKey,
  onSelect,
}: {
  items: PhaseItem[];
  progress: number;
  title?: string;
  loading?: boolean;
  emptyText?: string;
  emptyAction?: ReactNode;
  /** Thao tác ở đầu khung (vd. Chuyển giai đoạn). */
  actions?: ReactNode;
  selectedKey?: string;
  onSelect?: (key: string) => void;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="mb-4 space-y-2.5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="flex items-center gap-2 text-base font-semibold text-primary">
            <Layers className="h-4 w-4 text-[#21409A]" aria-hidden />
            {title}
          </h3>
          <div className="flex items-center gap-3">
            {actions}
            {items.length > 0 && <span className="text-sm font-semibold tabular-nums text-[#21409A]">{progress}%</span>}
          </div>
        </div>
        {items.length > 0 && (
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label="Tiến độ"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-[#21409A] transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
      </div>

      {loading ? (
        <PageLoading />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="text-sm font-medium text-slate-700">{emptyText}</p>
          {emptyAction}
        </div>
      ) : (
        <ol className="flex flex-col gap-2.5">
          {items.map((item, idx) => {
            const done = item.status === "COMPLETED";
            const active = item.status === "ACTIVE";
            const selected = selectedKey === item.key;
            const body = (
              <>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                      done
                        ? "bg-emerald-600 text-white"
                        : active
                          ? "bg-[#21409A] text-white"
                          : "bg-white text-slate-500 ring-1 ring-slate-300",
                    )}
                  >
                    {done ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : idx + 1}
                  </span>
                  <div className="min-w-0 space-y-0.5 text-left">
                    {item.eyebrow && (
                      <p className={cn("text-sm font-medium", active ? "text-[#21409A]" : "text-slate-500")}>
                        {item.eyebrow}
                      </p>
                    )}
                    <h4 className="text-sm font-semibold leading-snug text-primary">{item.title}</h4>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pl-11 sm:flex-nowrap sm:justify-end sm:pl-0">
                  {item.dateText && (
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm tabular-nums text-slate-600">
                      <CalendarRange className="h-4 w-4 text-slate-400" aria-hidden />
                      {item.dateText}
                    </span>
                  )}
                  <span
                    className={cn(
                      "shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-center text-xs font-medium sm:w-28",
                      done
                        ? "bg-emerald-100 text-emerald-800"
                        : active
                          ? "bg-[#21409A] text-white"
                          : "bg-slate-200/70 text-slate-600",
                    )}
                  >
                    {STATUS_LABEL[item.status]}
                  </span>
                </div>
              </>
            );
            const tone = cn(
              "flex min-h-[84px] w-full flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center",
              active
                ? "border-[#21409A] bg-blue-50/60 ring-1 ring-[#21409A]/20"
                : done
                  ? "border-emerald-200 bg-emerald-50/60"
                  : "border-slate-200 bg-slate-50/60",
              selected && "outline outline-2 outline-offset-2 outline-[#21409A]/40",
            );
            return (
              <li key={item.key}>
                {onSelect ? (
                  <button
                    type="button"
                    className={cn(tone, "transition-colors hover:border-[#21409A]/60")}
                    aria-pressed={selected}
                    onClick={() => onSelect(item.key)}
                  >
                    {body}
                  </button>
                ) : (
                  <div className={tone}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
