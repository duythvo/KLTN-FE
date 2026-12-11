import { AlertTriangle } from "lucide-react";
import { LEVEL_LABEL } from "./api";
import { useDuplicateCheck } from "./useDuplicateCheck";

/** Dải cảnh báo đầu trang chi tiết khi AI thấy Nghi trùng / Trùng cao; bấm để xem khối kết quả. */
export function DuplicateAlert({ innovationId, onOpen }: { innovationId: string; onOpen: () => void }) {
  const { data } = useDuplicateCheck(innovationId);
  if (!data?.enabled || data.status === "PENDING" || (data.level !== "SUSPECTED" && data.level !== "DUPLICATE")) return null;
  const high = data.level === "DUPLICATE";
  const count = data.result?.candidates.filter((c) => c.level === "SUSPECTED" || c.level === "DUPLICATE").length ?? 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex w-full items-start gap-3 rounded-md border p-3 text-left text-sm ${high ? "border-rose-200 bg-rose-50 text-rose-800" : "border-amber-200 bg-amber-50 text-amber-900"}`}
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        <b>AI: {LEVEL_LABEL[data.level]}</b> — sáng kiến này có thể trùng với {count} sáng kiến khác. Kết quả chỉ mang tính tham khảo.{" "}
        <span className="underline">Xem chi tiết</span>
      </span>
    </button>
  );
}
