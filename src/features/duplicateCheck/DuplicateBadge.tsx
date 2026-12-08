import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { LEVEL_LABEL, type DuplicateLevel } from "./api";

const STYLE: Record<DuplicateLevel, string> = {
  NONE: "border-slate-200 bg-slate-50 text-slate-600",
  SAME_TOPIC: "border-sky-200 bg-sky-50 text-sky-700",
  SUSPECTED: "border-amber-200 bg-amber-50 text-amber-800",
  DUPLICATE: "border-rose-200 bg-rose-50 text-rose-700",
};

/** Nhãn mức trùng; `hideLow`: ẩn Không trùng / Cùng chủ đề (dùng trong danh sách cho gọn). */
export function DuplicateBadge({ level, hideLow, className }: { level?: DuplicateLevel | null; hideLow?: boolean; className?: string }) {
  if (!level || (hideLow && (level === "NONE" || level === "SAME_TOPIC"))) return null;
  return (
    <Badge variant="outline" className={cn("whitespace-nowrap text-xs", STYLE[level], className)} title="AI kiểm tra trùng — chỉ mang tính tham khảo">
      AI: {LEVEL_LABEL[level]}
    </Badge>
  );
}
