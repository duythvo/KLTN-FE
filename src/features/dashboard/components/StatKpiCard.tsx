import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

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
  colorTheme?: "blue" | "purple" | "emerald" | "amber" | "rose" | "cyan";
  className?: string;
  compact?: boolean;
}

const THEME_STYLES = {
  blue: {
    bgGrad: "from-white to-blue-50/40",
    border: "border-blue-100 hover:border-blue-300",
    iconBg: "bg-blue-100 text-[#21409A]",
    valueColor: "text-gray-900",
    badgeBg: "bg-blue-50 text-blue-700 border-blue-200",
  },
  purple: {
    bgGrad: "from-white to-purple-50/40",
    border: "border-purple-100 hover:border-purple-300",
    iconBg: "bg-purple-100 text-purple-700",
    valueColor: "text-gray-900",
    badgeBg: "bg-purple-50 text-purple-700 border-purple-200",
  },
  emerald: {
    bgGrad: "from-white to-emerald-50/40",
    border: "border-emerald-100 hover:border-emerald-300",
    iconBg: "bg-emerald-100 text-emerald-700",
    valueColor: "text-gray-900",
    badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  amber: {
    bgGrad: "from-white to-amber-50/40",
    border: "border-amber-100 hover:border-amber-300",
    iconBg: "bg-amber-100 text-amber-700",
    valueColor: "text-gray-900",
    badgeBg: "bg-amber-50 text-amber-700 border-amber-200",
  },
  rose: {
    bgGrad: "from-white to-rose-50/40",
    border: "border-rose-100 hover:border-rose-300",
    iconBg: "bg-rose-100 text-rose-700",
    valueColor: "text-gray-900",
    badgeBg: "bg-rose-50 text-rose-700 border-rose-200",
  },
  cyan: {
    bgGrad: "from-white to-cyan-50/40",
    border: "border-cyan-100 hover:border-cyan-300",
    iconBg: "bg-cyan-100 text-cyan-700",
    valueColor: "text-gray-900",
    badgeBg: "bg-cyan-50 text-cyan-700 border-cyan-200",
  },
};

export function StatKpiCard({
  title,
  value,
  unit,
  subtitle,
  trend,
  icon: Icon,
  colorTheme = "blue",
  className,
  compact = false,
}: StatKpiCardProps) {
  const style = THEME_STYLES[colorTheme] || THEME_STYLES.blue;

  return (
    <Card
      className={cn(
        "group relative overflow-hidden rounded-xl border bg-gradient-to-br shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md",
        style.bgGrad,
        style.border,
        className
      )}
    >
      <CardContent className={compact ? "p-3 sm:p-3.5" : "p-4 sm:p-5"}>
        <div className="flex items-center justify-between gap-2">
          <p className={cn("font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap", compact ? "text-[11px]" : "text-xs")}>
            {title}
          </p>
          <div
            className={cn(
              "flex shrink-0 items-center justify-center rounded-lg shadow-2xs transition-transform duration-300 group-hover:scale-110",
              compact ? "h-7.5 w-7.5" : "h-9 w-9",
              style.iconBg
            )}
          >
            <Icon className={compact ? "h-4 w-4" : "h-4.5 w-4.5"} />
          </div>
        </div>

        <div className={cn("flex items-baseline gap-1.5", compact ? "mt-1.5" : "mt-3")}>
          <span className={cn("font-bold tracking-tight", compact ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl", style.valueColor)}>
            {value}
          </span>
          {unit && <span className="text-[11px] text-gray-500 whitespace-nowrap">{unit}</span>}
        </div>

        <div className={cn("flex items-center justify-between gap-2 text-xs", compact ? "mt-1.5" : "mt-2.5")}>
          {subtitle && (
            <span className="text-gray-500 truncate text-[11px]">{subtitle}</span>
          )}
          {trend && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold border whitespace-nowrap shrink-0",
                trend.isPositive !== false
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-rose-50 text-rose-700 border-rose-200"
              )}
            >
              {trend.isPositive !== false ? (
                <TrendingUp className="h-2.5 w-2.5" />
              ) : (
                <TrendingDown className="h-2.5 w-2.5" />
              )}
              {trend.value > 0 ? `+${trend.value}%` : `${trend.value}%`}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
