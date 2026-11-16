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

const THEME_ACCENTS: Record<string, { surface: string; borderColor: string; iconBg: string; iconColor: string }> = {
  blue: {
    borderColor: "#21409A",
    surface: "border-blue-200 border-l-[#21409A] bg-blue-50/70",
    iconBg: "bg-white/90 border border-blue-200",
    iconColor: "text-[#21409A]",
  },
  emerald: {
    borderColor: "#27845e",
    surface: "border-emerald-200 border-l-emerald-600 bg-emerald-50/70",
    iconBg: "bg-white/90 border border-emerald-200",
    iconColor: "text-emerald-700",
  },
  amber: {
    borderColor: "#FDB924",
    surface: "border-amber-200 border-l-[#FDB924] bg-amber-50/80",
    iconBg: "bg-white/90 border border-amber-200",
    iconColor: "text-amber-800",
  },
  cyan: {
    borderColor: "#38a5cf",
    surface: "border-sky-200 border-l-sky-500 bg-sky-50/80",
    iconBg: "bg-white/90 border border-sky-200",
    iconColor: "text-sky-800",
  },
  rose: {
    borderColor: "#b64040",
    surface: "border-rose-200 border-l-rose-600 bg-rose-50/70",
    iconBg: "bg-white/90 border border-rose-200",
    iconColor: "text-rose-800",
  },
  purple: {
    borderColor: "#21409A",
    surface: "border-slate-200 border-l-[#21409A] bg-slate-50",
    iconBg: "bg-slate-100 border border-slate-200/80",
    iconColor: "text-[#21409A]",
  },
  slate: {
    borderColor: "#64748b",
    surface: "border-slate-200 border-l-slate-500 bg-slate-50",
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
      style={{ borderLeftColor: accent.borderColor }}
      className={cn(
        "rounded-xl border border-l-4 shadow-2xs transition-shadow duration-200 hover:shadow-sm",
        accent.surface,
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
          <span className={cn("text-2xl sm:text-3xl font-bold tracking-tight tabular-nums", accent.iconColor)}>
            {value}
          </span>
          {unit && <span className="text-xs text-slate-500 font-normal">{unit}</span>}
        </div>

        {(subtitle || trend) && <div className="mt-2 flex items-center justify-between gap-2 text-xs">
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
        </div>}
      </CardContent>
    </Card>
  );
}
