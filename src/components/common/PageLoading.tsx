import { Loader2 } from "lucide-react";

/** Vòng xoay chờ tải dữ liệu dùng chung — người dùng biết hệ thống đang xử lý, không phải máy bị treo. */
export function PageLoading({ text = "Đang tải dữ liệu..." }: { text?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-[#21409A]" aria-hidden />
      {text}
    </div>
  );
}
