import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Nút "Làm mới" dùng chung cho mọi bảng / bộ lọc — cùng kiểu, cùng icon, xoay khi đang tải. */
export function RefreshButton({
  onClick,
  refreshing,
  className,
}: {
  onClick: () => void;
  refreshing?: boolean;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onClick}
      disabled={refreshing}
      className={cn("h-9 gap-1.5 bg-white text-slate-600", className)}
    >
      <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin text-[#21409A]")} />
      Làm mới
    </Button>
  );
}
