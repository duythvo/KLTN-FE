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
  colorTheme?: "blue" | "purple" | "emerald" | "amber" | "rose" | "cyan" | "slate";
  className?: string;
  compact?: boolean;
}

const THEME_ACCENTS: Record<string, { iconBg: string; iconColor: string }> = {
  blue: {
    iconBg: "bg-blue-50 border border-blue-100/80",
    iconColor: "text-[#21409A]",
  },
  emerald: {
    iconBg: "bg-emerald-50 border border-emerald-100/80",
    iconColor: "text-emerald-700",
  },
  amber: {
    iconBg: "bg-amber-50 border border-amber-100/80",
    iconColor: "text-amber-700",
  },
  purple: {
    iconBg: "bg-slate-100 border border-slate-200/80",
    iconColor: "text-[#21409A]",
  },
  slate: {
    iconBg: "bg-slate-100 border border-slate-200/80",
    iconColor: "text-slate-700",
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
  const accent = THEME_ACCENTS[colorTheme] || THEME_ACCENTS.blue;

  return (
    <Card
      className={cn(
        "rounded-xl border border-slate-200/90 bg-white shadow-2xs transition-all duration-200 hover:border-slate-300 hover:shadow-xs",
        className
      )}
    >
      <CardContent className={compact ? "p-4" : "p-5"}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-slate-600">
            {title}
          </p>
          <div
            className={cn(
              "flex shrink-0 items-center justify-center rounded-lg",
              compact ? "h-8 w-8" : "h-9 w-9",
              accent.iconBg,
              accent.iconColor
            )}
          >
            <Icon className={compact ? "h-4 w-4" : "h-4.5 w-4.5"} />
          </div>
        </div>

        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </span>
          {unit && <span className="text-xs text-slate-500 font-normal">{unit}</span>}
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-xs">
          {subtitle && (
            <span className="text-slate-500 truncate text-[13px]">{subtitle}</span>
          )}
          {trend && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium border shrink-0",
                trend.isPositive !== false
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-rose-50 text-rose-700 border-rose-200"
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
      </CardContent>
    </Card>
  );
}
