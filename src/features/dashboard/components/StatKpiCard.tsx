import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "./AnimatedNumber";

/** Props của StatKpiCard. */
export interface StatKpiCardProps {
  title: string;
  value: number | string;
  unit?: string;
  subtitle?: string;
  trend?: {
    value: number;
    label: string;
    isPositive?: boolean;
  };
  icon: React.ComponentType<{ className?: string }>;
  colorTheme?: "blue" | "purple" | "emerald" | "amber" | "rose" | "cyan" | "slate";
  /** 0–1: vẽ thanh nhỏ thể hiện tỉ lệ của giá trị này trên tổng. */
  share?: number;
  /** Caption next to the share bar, e.g. "của hồ sơ đã nộp". */
  shareLabel?: string;
  /** Vị trí trong hàng thẻ, dùng để so le hiệu ứng xuất hiện. */
  index?: number;
  className?: string;
  compact?: boolean;
  /** Biến thẻ thành nút bật/tắt (vd. bộ lọc danh sách); `selected` đánh dấu thẻ đang chọn. */
  onClick?: () => void;
  selected?: boolean;
  /** Trạng thái cảnh báo (vd. vượt hạn mức): viền và nền đỏ. */
  alert?: boolean;
  /** Nội dung thêm dưới giá trị (thanh tiến độ, dòng trạng thái). */
  children?: React.ReactNode;
}

/** Màu phẳng IUH (đã kiểm tra phân biệt cho người mù màu); chữ luôn màu slate. */
export const KPI_COLORS = {
  blue: { accent: "#21409A", chip: "bg-blue-50 text-[#21409A] ring-blue-100" },
  purple: { accent: "#21409A", chip: "bg-blue-50 text-[#21409A] ring-blue-100" },
  emerald: { accent: "#059669", chip: "bg-emerald-50 text-emerald-700 ring-emerald-100" },
  amber: { accent: "#E0A100", chip: "bg-amber-50 text-amber-700 ring-amber-100" },
  cyan: { accent: "#0284C7", chip: "bg-sky-50 text-sky-700 ring-sky-100" },
  rose: { accent: "#DC2626", chip: "bg-red-50 text-red-700 ring-red-100" },
  slate: { accent: "#64748B", chip: "bg-slate-100 text-slate-700 ring-slate-200" },
} as const;

/** Thẻ KPI: tiêu đề, giá trị, đơn vị, mô tả phụ; có thể làm nút lọc. */
export function StatKpiCard({
  title,
  value,
  unit,
  subtitle,
  trend,
  icon: Icon,
  colorTheme = "blue",
  share,
  shareLabel,
  index = 0,
  className,
  compact = false,
  onClick,
  selected = false,
  alert = false,
  children,
}: StatKpiCardProps) {
  const color = KPI_COLORS[colorTheme] ?? KPI_COLORS.blue;
  const reduced = useReducedMotion();
  const percent = share === undefined ? undefined : Math.round(Math.min(1, Math.max(0, share)) * 100);

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: index * 0.07, ease: [0.22, 1, 0.36, 1] }}
      className="h-full"
    >
      <Card
        className={cn(
          "relative h-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs transition-shadow duration-200 hover:shadow-sm",
          alert && "border-red-300 bg-red-50/60",
          onClick && "cursor-pointer",
          selected && "ring-2 ring-[#21409A]/30 border-[#21409A]",
          className,
        )}
      >
        {onClick && (
          <button
            type="button"
            onClick={onClick}
            aria-pressed={selected}
            aria-label={title}
            className="absolute inset-0 z-10 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21409A]/40"
          />
        )}
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 h-1"
          style={{ backgroundColor: alert ? KPI_COLORS.rose.accent : color.accent }}
        />
        <CardContent className={compact ? "p-4" : "p-5"}>
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-slate-600">{title}</p>
            <span
              className={cn(
                "flex shrink-0 items-center justify-center rounded-lg ring-1",
                compact ? "h-8 w-8" : "h-9 w-9",
                alert ? KPI_COLORS.rose.chip : color.chip,
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-2 flex items-baseline gap-1.5">
            {typeof value === "number" ? (
              <AnimatedNumber
                value={value}
                className={cn(
                  "font-bold tracking-tight tabular-nums",
                  alert ? "text-red-700" : "text-slate-900",
                  compact ? "text-2xl" : "text-3xl",
                )}
              />
            ) : (
              <span
                className={cn(
                  "font-bold tracking-tight tabular-nums",
                  alert ? "text-red-700" : "text-slate-900",
                  compact ? "text-2xl" : "text-3xl",
                )}
              >
                {value}
              </span>
            )}
            {unit && <span className="text-xs text-slate-500">{unit}</span>}
          </div>

          {percent !== undefined && (
            <div className="mt-3 space-y-1.5">
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: color.accent }}
                  initial={reduced ? false : { width: 0 }}
                  animate={{ width: `${percent}%` }}
                  transition={{ duration: 0.9, delay: 0.15 + index * 0.07, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <p className="text-xs text-slate-500">
                <span className="font-medium tabular-nums text-slate-700">{percent}%</span> {shareLabel}
              </p>
            </div>
          )}

          {(subtitle || trend) && (
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              {subtitle && <span className="truncate text-slate-500">{subtitle}</span>}
              {trend && (
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium",
                    trend.isPositive !== false
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-red-200 bg-red-50 text-red-700",
                  )}
                >
                  {trend.isPositive !== false ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {trend.value > 0 ? `+${trend.value}%` : `${trend.value}%`}
                </span>
              )}
            </div>
          )}
          {children && <div className="mt-2 text-sm">{children}</div>}
        </CardContent>
      </Card>
    </motion.div>
  );
}
