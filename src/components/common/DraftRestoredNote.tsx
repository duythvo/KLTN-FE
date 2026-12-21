import { History } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Báo đã khôi phục dữ liệu đang nhập dở (lưu ở trình duyệt) + nút bỏ để bắt đầu lại. */
export function DraftRestoredNote({ at, onDiscard }: { at: number; onDiscard: () => void }) {
  const time = new Date(at).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-slate-700"
    >
      <History className="h-4 w-4 shrink-0 text-[#21409A]" aria-hidden />
      <span>Đã khôi phục phần bạn đang nhập dở lúc {time}.</span>
      <Button type="button" variant="link" className="h-auto p-0 text-slate-600" onClick={onDiscard}>
        Bỏ, nhập lại từ đầu
      </Button>
    </div>
  );
}
