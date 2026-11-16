import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface DataTableCardProps {
  /** Title text */
  title?: React.ReactNode;
  /** Semantic icon component for the title (20px) */
  titleIcon?: React.ComponentType<{ className?: string }>;
  /** Alias for titleIcon */
  icon?: React.ComponentType<{ className?: string }>;
  /** Total items count shown in the badge */
  badgeCount?: number;
  /** Alias for badgeCount */
  totalCount?: number;
  /** Action buttons on the right side of the card header (Refresh, Create, etc.) */
  headerActions?: React.ReactNode;
  /** Search and filter toolbar element (DataTableToolbar) */
  toolbar?: React.ReactNode;
  /** Main content (usually the DataTable component) */
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

/**
 * Standardized Card wrapper for tables matching the project's reference standard (Hình 1).
 */
export function DataTableCard({
  title,
  titleIcon,
  icon,
  badgeCount,
  totalCount,
  headerActions,
  toolbar,
  children,
  className,
  contentClassName,
}: DataTableCardProps) {
  const IconComponent = icon || titleIcon;
  const count = totalCount !== undefined ? totalCount : badgeCount;
  const hasHeader = Boolean(title || headerActions);

  return (
    <Card className={cn("border-slate-200 shadow-xs bg-white rounded-xl", className)}>
      {hasHeader && (
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-0 pb-4 border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
            {IconComponent && <IconComponent className="h-5 w-5 text-[#21409A] shrink-0" />}
            <span>{title}</span>
            {count !== undefined && (
              <span className="ml-1 rounded-full bg-[#21409A]/10 px-2.5 py-0.5 text-xs font-semibold text-[#21409A]">
                {count}
              </span>
            )}
          </CardTitle>

          {headerActions && (
            <div className="flex items-center gap-2 shrink-0">
              {headerActions}
            </div>
          )}
        </CardHeader>
      )}

      <CardContent className={cn("space-y-4 pt-4", contentClassName)}>
        {toolbar}
        {children}
      </CardContent>
    </Card>
  );
}

export default DataTableCard;
