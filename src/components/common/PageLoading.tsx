import { Skeleton } from "@/components/ui/skeleton";

/** Khung chờ tải dữ liệu dùng chung (skeleton shadcn) — người dùng thấy bố cục sắp hiện, không phải máy bị treo. */
export function PageLoading({ text = "Đang tải dữ liệu..." }: { text?: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3 py-4">
      <span className="sr-only">{text}</span>
      <Skeleton className="h-6 w-56" />
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}
