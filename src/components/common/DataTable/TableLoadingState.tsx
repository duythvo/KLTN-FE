import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TableLoadingStateProps {
  message?: string;
  rowCount?: number;
  colCount?: number;
  variant?: "spinner" | "skeleton";
  className?: string;
}

export function TableLoadingState({
  message = "Đang tải dữ liệu...",
  variant = "spinner",
  className,
}: TableLoadingStateProps) {
  if (variant === "spinner") {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center py-12 px-4 text-center text-slate-500",
          className
        )}
      >
        <Loader2 className="h-6 w-6 animate-spin text-[#21409A] mb-2" />
        <span className="text-xs font-medium">{message}</span>
      </div>
    );
  }

  return (
    <div className={cn("p-4 space-y-3", className)}>
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="h-9 w-full bg-slate-100/80 rounded animate-pulse"
        />
      ))}
    </div>
  );
}
