import { AlertTriangle, ChevronRight } from "lucide-react";
import { LEVEL_LABEL } from "./api";
import { useDuplicateCheck } from "./useDuplicateCheck";

/** Dải cảnh báo một dòng đầu trang khi AI thấy Nghi trùng / Trùng cao; bấm để xem khối kết quả. */
export function DuplicateAlert({ innovationId, onOpen }: { innovationId: string; onOpen: () => void }) {
  const { data } = useDuplicateCheck(innovationId);
  if (!data?.enabled || data.status === "PENDING" || (data.level !== "SUSPECTED" && data.level !== "DUPLICATE")) return null;
  const high = data.level === "DUPLICATE";
  const count = data.result?.candidates.filter((c) => c.level === "SUSPECTED" || c.level === "DUPLICATE").length ?? 0;
  return (
    <button type="button" onClick={onOpen} title="Kết quả AI chỉ mang tính tham khảo"
      className={`flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm ${high ? "border-rose-200 bg-rose-50 text-rose-800" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span className="flex-1"><b>AI: {LEVEL_LABEL[data.level]}</b> với {count} sáng kiến</span>
      <span className="flex items-center text-xs font-medium underline-offset-2 hover:underline">Xem<ChevronRight className="h-4 w-4" /></span>
    </button>
  );
}
