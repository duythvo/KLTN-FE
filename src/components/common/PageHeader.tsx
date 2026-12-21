import React from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { HelpHint } from "./HelpHint";

/** Một mục breadcrumb. */
export interface BreadcrumbItem {
  label: string;
  href?: string;
}

/** Props của PageHeader. */
export interface PageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  title: string;
  badge?: React.ReactNode;
  /** Hướng dẫn trong ô "?" cạnh tiêu đề, thay cho một đoạn văn dưới tiêu đề */
  help?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Tiêu đề trang chuẩn theo hướng dẫn UI của IUH.
 * - Breadcrumb ở trên cùng ("thanh menu nhỏ trên đầu")
 * - Tiêu đề h1 font & cỡ chuẩn (text-2xl font-bold tracking-tight text-slate-900)
 * - Tiêu đề gọn, không icon trang trí phía trước
 * - Badge cạnh tiêu đề và các nút hành động bên phải (tùy chọn)
 */
export function PageHeader({ breadcrumbs, title, badge, help, actions, className, children }: PageHeaderProps) {
  return (
    <div
      className={cn(
        // xuống dòng thay vì ép: khối tiêu đề giữ độ rộng tự nhiên (basis auto), nên các nút rơi xuống dòng dưới khi
        // không đủ chỗ; tiêu đề chỉ xuống dòng khi riêng nó đã rộng hơn trang
        "flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-slate-200 pb-4",
        className,
      )}
    >
      <div className="min-w-0 max-w-full flex-auto">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <div key={idx} className="flex min-w-0 items-center gap-1.5">
                  {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-400 shrink-0" />}
                  {isLast ? (
                    <span aria-current="page" className="break-words font-medium text-slate-900">
                      {crumb.label}
                    </span>
                  ) : crumb.href ? (
                    <Link to={crumb.href} className="hover:text-[#21409A] transition-colors">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span>{crumb.label}</span>
                  )}
                </div>
              );
            })}
          </nav>
        )}
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="min-w-0 break-words text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {help && <HelpHint>{help}</HelpHint>}
          {badge}
        </div>
      </div>

      {actions && (
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 [&>div]:max-w-full [&>div]:flex-wrap">
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

export default PageHeader;
