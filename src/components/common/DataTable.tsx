import React from "react";
import { FileText, AlertCircle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination, type PaginationProps } from "@/components/common/Pagination";
import { cn } from "@/lib/utils";
import { HelpHint } from "@/components/common/HelpHint";

export interface ColumnDef<T> {
  /** Column header label or custom render node */
  header: React.ReactNode;
  /** Property key of the row object */
  accessorKey?: keyof T;
  /** Custom cell renderer */
  cell?: (item: T, index: number) => React.ReactNode;
  /** Additional class names for each cell in this column */
  className?: string;
  /** Additional class names for the header cell */
  headerClassName?: string;
  /** Text alignment */
  align?: "left" | "center" | "right";
  /** Optional width constraint (e.g. "w-14", "min-w-[200px]") */
  width?: string;
  /** Hide the column — e.g. when a filter pins its value, so every row would repeat it (UI_RULES §10) */
  hidden?: boolean;
  /** Short explanation shown in a "?" popover next to the header (UI_RULES §11) */
  help?: React.ReactNode;
}

export interface DataTableProps<T> {
  /** Columns definition */
  columns?: ColumnDef<T>[];
  /** Data array */
  data?: T[];
  /** Loading indicator */
  isLoading?: boolean;
  /** Error indicator */
  isError?: boolean;
  /** Custom error message */
  errorMessage?: string;
  /** Main message when data is empty */
  emptyMessage?: string;
  /** Optional secondary description when data is empty */
  emptyDescription?: string;
  /** Optional icon for empty state */
  emptyIcon?: React.ComponentType<{ className?: string }>;
  /** Optional CTA node for empty state (e.g. Create button) */
  emptyAction?: React.ReactNode;
  /** Row click callback */
  onRowClick?: (item: T, index: number) => void;
  /** Function to extract unique key for each row */
  rowKey?: (item: T, index: number) => string | number;
  /** Alias for rowKey */
  keyExtractor?: (item: T, index: number) => string | number;
  /** Pagination configuration matching PaginationProps */
  pagination?: PaginationProps;
  /** Custom table body or extra content if not using columns mapping */
  children?: React.ReactNode;
  className?: string;
  mobileCards?: boolean;
}

/**
 * Standardized DataTable component with integrated shadcn/ui Table and bottom Pagination.
 */
export function DataTable<T>({
  columns: allColumns = [],
  data = [],
  isLoading = false,
  isError = false,
  errorMessage = "Không thể tải dữ liệu. Vui lòng thử lại sau.",
  emptyMessage = "Chưa có dữ liệu nào phù hợp",
  emptyDescription,
  emptyIcon: EmptyIcon = FileText,
  emptyAction,
  onRowClick,
  rowKey,
  keyExtractor,
  pagination,
  children,
  className,
  mobileCards = false,
}: DataTableProps<T>) {
  const columns = allColumns.filter((col) => !col.hidden);
  const getRowKey = keyExtractor || rowKey || ((item: any, idx: number) => item?.id ?? idx);
  const colSpan = Math.max(columns.length, 1);

  return (
    <div className={cn("space-y-4", className)}>
      {/* Table Frame with border and rounded corners */}
      {mobileCards && !isLoading && !isError && data.length > 0 && (
        <div className="space-y-3 md:hidden">
          {data.map((item, index) => (
            <article key={getRowKey(item, index)} className="rounded-lg border border-slate-200 bg-white p-4">
              <dl className="space-y-3">
                {columns.map((col, i) => (
                  <div key={i} className="min-w-0">
                    <dt className="mb-1 text-sm text-slate-500">{col.header}</dt>
                    <dd className="break-words text-sm">
                      {col.cell ? col.cell(item, index) : col.accessorKey ? String(item[col.accessorKey] ?? "—") : null}
                    </dd>
                  </div>
                ))}
              </dl>
              {onRowClick && (
                <button
                  type="button"
                  className="mt-4 text-sm font-medium text-[#21409A]"
                  onClick={() => onRowClick(item, index)}
                >
                  Xem chi tiết
                </button>
              )}
            </article>
          ))}
        </div>
      )}
      <div
        className={cn(
          "overflow-x-auto rounded-lg border border-slate-200 bg-white",
          mobileCards && !isLoading && !isError && data.length > 0 && "hidden md:block",
        )}
      >
        <Table>
          {columns.length > 0 && (
            <TableHeader className={cn(mobileCards && data.length === 0 && "max-md:hidden")}>
              <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-200">
                {columns.map((col, cIdx) => {
                  const alignClass =
                    col.align === "center" ? "text-center" : col.align === "right" ? "text-right" : "text-left";

                  return (
                    <TableHead
                      key={cIdx}
                      className={cn(
                        "py-3 text-sm font-semibold text-slate-700",
                        col.width,
                        alignClass,
                        col.headerClassName,
                      )}
                    >
                      {col.help ? (
                        <span className="inline-flex items-center gap-1">
                          {col.header}
                          <HelpHint>{col.help}</HelpHint>
                        </span>
                      ) : (
                        col.header
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
          )}

          <TableBody>
            {/* Loading state skeleton */}
            {isLoading ? (
              Array.from({ length: 5 }).map((_, rIdx) => (
                <TableRow key={rIdx}>
                  <TableCell colSpan={colSpan} className="py-4 text-center">
                    <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              /* Error state */
              <TableRow>
                <TableCell colSpan={colSpan} className="py-10 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-rose-600">
                    <AlertCircle className="h-8 w-8 text-rose-500" />
                    <p className="text-sm font-medium">{errorMessage}</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : data.length === 0 && !children ? (
              /* Empty state */
              <TableRow>
                <TableCell colSpan={colSpan} className="py-12 text-center">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <EmptyIcon className="h-10 w-10 text-slate-300" />
                    <p className="text-sm font-medium text-slate-600">{emptyMessage}</p>
                    {emptyDescription && <p className="text-xs text-slate-400 max-w-sm">{emptyDescription}</p>}
                    {emptyAction && <div className="mt-2">{emptyAction}</div>}
                  </div>
                </TableCell>
              </TableRow>
            ) : children ? (
              children
            ) : (
              /* Data rows */
              data.map((item, rIdx) => {
                const k = getRowKey(item, rIdx);
                const isClickable = Boolean(onRowClick);

                return (
                  <TableRow
                    key={k}
                    onClick={(event) => {
                      if (!(event.target as HTMLElement).closest("button,a,input,select,textarea"))
                        onRowClick?.(item, rIdx);
                    }}
                    className={cn(
                      "transition-colors border-b border-slate-100",
                      isClickable && "cursor-pointer hover:bg-slate-50/70",
                    )}
                  >
                    {columns.map((col, cIdx) => {
                      const alignClass =
                        col.align === "center" ? "text-center" : col.align === "right" ? "text-right" : "text-left";

                      const content = col.cell
                        ? col.cell(item, rIdx)
                        : col.accessorKey
                          ? String((item as any)[col.accessorKey] ?? "—")
                          : null;

                      return (
                        <TableCell
                          key={cIdx}
                          className={cn("py-3 text-xs sm:text-sm text-slate-700", alignClass, col.className)}
                        >
                          {content}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Standardized Pagination below the table */}
      {pagination && pagination.totalElements > 0 && (
        <Pagination {...pagination} disabled={isLoading || pagination.disabled} />
      )}
    </div>
  );
}

export default DataTable;
