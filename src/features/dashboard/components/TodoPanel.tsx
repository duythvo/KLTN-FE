import { ChevronRight, ListChecks } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeader } from "@/components/common/SectionHeader";

/** Một việc cần làm trên TodoPanel (số lượng + link). */
export interface TodoItem {
  label: string;
  /** undefined = đang tải */
  count?: number;
  to: string;
}

/**
 * Đầu mỗi tab dashboard: những việc đang chờ người dùng (mỗi việc một dòng, bấm để tới trang xử lý).
 * Việc có số 0 thì ẩn. Đợt / giai đoạn / hạn đã có ở CurrentRoundBanner phía trên nên không lặp lại ở đây.
 */
export function TodoPanel({ items }: { items: TodoItem[] }) {
  const pending = items.filter((i) => i.count === undefined || i.count > 0);
  if (pending.length === 0) return null;
  return (
    <Card className="border-slate-200 shadow-xs">
      <CardContent className="space-y-3 p-4">
        <SectionHeader icon={ListChecks} title="Việc cần làm" />
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {pending.map((item) => (
            <li key={item.label}>
              <Link
                to={item.to}
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-50"
              >
                <span className="flex-1">{item.label}</span>
                <span className="min-w-8 rounded-full bg-amber-50 px-2 py-0.5 text-center text-xs font-semibold tabular-nums text-amber-700">
                  {item.count ?? "…"}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
