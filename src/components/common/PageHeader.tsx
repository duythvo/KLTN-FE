import React from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  title: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Standardized PageHeader component matching IUH UI Guidelines.
 * - Breadcrumb menu on top ("thanh menu nhỏ trên đầu")
 * - Title h1 with standardized font & size (text-2xl font-bold tracking-tight text-slate-900)
 * - Clean title layout without decorative icons in front
 * - Optional badge beside title and actions on the right
 */
export function PageHeader({
  breadcrumbs,
  title,
  badge,
  actions,
  className,
  children,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-end md:justify-between",
        className
      )}
    >
      <div className="min-w-0 flex-1">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav
            aria-label="Breadcrumb"
            className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[13px] text-slate-500"
          >
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <div key={idx} className="flex min-w-0 items-center gap-1.5">
                  {idx > 0 && (
                    <ChevronRight className="h-3 w-3 text-slate-400 shrink-0" />
                  )}
                  {isLast ? (
                    <span aria-current="page" className="break-words font-medium text-[#21409A]">
                      {crumb.label}
                    </span>
                  ) : crumb.href ? (
                    <Link
                      to={crumb.href}
                      className="hover:text-[#21409A] transition-colors"
                    >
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
          <h1 className="min-w-0 break-words text-2xl font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          {badge}
        </div>
      </div>

      {actions && (
        <div className="flex max-w-full flex-wrap items-center gap-2 md:justify-end [&>div]:max-w-full [&>div]:flex-wrap">
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

export default PageHeader;
