import { format, parseISO } from "date-fns";
import { daysLabel, daysUntil, deadlineTone } from "@/lib/deadline";
import { cn } from "@/lib/utils";

/** Ngày quan trọng (hạn chót, khung giai đoạn) được tô màu để dễ thấy. */
export function DeadlineBadge({ date, label, end, showDays = true, className }: {
  date: string;
  /** Chữ đứng trước ngày, vd "Hạn nộp". */
  label?: string;
  /** Có thì hiện khoảng "date – end", đếm ngày theo end. */
  end?: string | null;
  showDays?: boolean;
  className?: string;
}) {
  const due = end ?? date;
  const days = daysUntil(due);
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-1.5 rounded-md border px-2 py-0.5 text-sm font-medium tabular-nums", deadlineTone(days), className)}>
      {label && <span className="font-normal">{label}</span>}
      <span>{format(parseISO(date), "dd/MM/yyyy")}{end ? ` – ${format(parseISO(end), "dd/MM/yyyy")}` : ""}</span>
      {showDays && <span className="text-xs font-normal">· {daysLabel(days)}</span>}
    </span>
  );
}
