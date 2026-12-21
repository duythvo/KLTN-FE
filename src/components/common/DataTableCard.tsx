import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { HelpHint } from "./HelpHint";

/** Props của DataTableCard. */
export interface DataTableCardProps {
  /** Chữ tiêu đề */
  title?: React.ReactNode;
  /** Icon ngữ nghĩa cho tiêu đề (20px) */
  titleIcon?: React.ComponentType<{ className?: string }>;
  /** Tên khác của titleIcon */
  icon?: React.ComponentType<{ className?: string }>;
  /** Tổng số mục hiện trong badge — chỉ cho danh sách KHÔNG có phân trang (phân trang đã in tổng) */
  badgeCount?: number;
  /** Tên khác của badgeCount */
  totalCount?: number;
  /** Các nút hành động bên phải tiêu đề thẻ (Làm mới, Tạo, v.v.) */
  headerActions?: React.ReactNode;
  /** Hướng dẫn trong ô "?" cạnh tiêu đề */
  help?: React.ReactNode;
  /** Thanh tìm kiếm và bộ lọc (DataTableToolbar) */
  toolbar?: React.ReactNode;
  /** Nội dung chính (thường là DataTable) */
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
  help,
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
        <CardHeader
          className={cn(
            "flex flex-col sm:flex-row sm:items-center space-y-0 pb-4 border-b border-slate-100",
            title ? "sm:justify-between" : "sm:justify-end",
          )}
        >
          {title && (
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              {IconComponent && <IconComponent className="h-5 w-5 text-[#21409A] shrink-0" />}
              <span>{title}</span>
              {help && <HelpHint>{help}</HelpHint>}
              {count !== undefined && (
                <span className="ml-1 rounded-full bg-[#21409A]/10 px-2.5 py-0.5 text-xs font-semibold text-[#21409A]">
                  {count}
                </span>
              )}
            </CardTitle>
          )}

          {headerActions && <div className="flex items-center gap-2 shrink-0">{headerActions}</div>}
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
