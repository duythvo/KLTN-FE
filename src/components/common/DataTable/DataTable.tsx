import React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pagination, type PaginationProps } from "@/components/common/Pagination";
import { TableLoadingState } from "./TableLoadingState";
import { TableEmptyState } from "./TableEmptyState";
import { cn } from "@/lib/utils";

export interface DataTableColumn<TData> {
  id?: string;
  header: React.ReactNode;
  cell?: (item: TData, index: number) => React.ReactNode;
  accessorKey?: keyof TData | string;
  align?: "left" | "center" | "right";
  className?: string;
  headerClassName?: string;
  width?: string | number;
}

export interface DataTablePaginationConfig
  extends Omit<PaginationProps, "className"> {
  /** Optional custom class for pagination container */
  className?: string;
}

export interface DataTableProps<TData> {
  /** Column definitions */
  columns: DataTableColumn<TData>[];

  /** Data array */
  data: TData[];

  /** Unique key extractor for row */
  keyExtractor?: (item: TData, index: number) => string | number;

  /** Loading state */
  isLoading?: boolean;
  loadingText?: string;
  loadingVariant?: "spinner" | "skeleton";

  /** Empty state customization */
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: React.ComponentType<{ className?: string }>;
  emptyAction?: React.ReactNode;

  /** Click handler for rows */
  onRowClick?: (item: TData, index: number) => void;

  /** Dynamic row className */
  rowClassName?: (item: TData, index: number) => string;

  /** Toolbar (Filter/Search/Actions) placed above the table */
  toolbar?: React.ReactNode;

  /** Pagination configuration */
  pagination?: DataTablePaginationConfig;

  /** Container class */
  containerClassName?: string;

  /** Table class */
  className?: string;
}

export function DataTable<TData>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  loadingText = "Đang tải dữ liệu...",
  loadingVariant = "skeleton",
  emptyTitle = "Không có dữ liệu",
  emptyDescription,
  emptyIcon,
  emptyAction,
  onRowClick,
  rowClassName,
  toolbar,
  pagination,
  containerClassName,
  className,
}: DataTableProps<TData>) {
  const colCount = columns.length;

  const renderCellValue = (column: DataTableColumn<TData>, item: TData, index: number) => {
    if (column.cell) {
      return column.cell(item, index);
    }
    if (column.accessorKey) {
      const val = (item as Record<string, unknown>)[column.accessorKey as string];
      if (val === null || val === undefined) return "—";
      return String(val);
    }
    return null;
  };

  return (
    <div
      className={cn(
        "rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden",
        containerClassName
      )}
    >
      {/* ── Toolbar / Filter Slot ── */}
      {toolbar}

      {/* ── Table Container ── */}
      <div className="overflow-x-auto">
        <Table className={cn("w-full text-sm", className)}>
          <TableHeader className="bg-slate-50/80 border-b border-slate-200">
            <TableRow className="hover:bg-transparent">
              {columns.map((col, idx) => {
                const alignClass =
                  col.align === "center"
                    ? "text-center"
                    : col.align === "right"
                    ? "text-right"
                    : "text-left";

                return (
                  <TableHead
                    key={col.id || idx}
                    style={col.width ? { width: col.width } : undefined}
                    className={cn(
                      "h-10 px-4 text-xs font-semibold text-slate-700 whitespace-nowrap",
                      alignClass,
                      col.headerClassName
                    )}
                  >
                    {col.header}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>

          <TableBody className="divide-y divide-slate-100">
            {isLoading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={colCount} className="p-0">
                  <TableLoadingState
                    message={loadingText}
                    variant={loadingVariant}
                    colCount={colCount}
                  />
                </TableCell>
              </TableRow>
            ) : data.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={colCount} className="p-0">
                  <TableEmptyState
                    icon={emptyIcon}
                    title={emptyTitle}
                    description={emptyDescription}
                    action={emptyAction}
                  />
                </TableCell>
              </TableRow>
            ) : (
              data.map((item, index) => {
                const key = keyExtractor
                  ? keyExtractor(item, index)
                  : (item as { id?: string | number }).id ?? index;

                const isClickable = typeof onRowClick === "function";

                return (
                  <TableRow
                    key={key}
                    onClick={() => onRowClick?.(item, index)}
                    className={cn(
                      "transition-colors hover:bg-slate-50/70",
                      isClickable && "cursor-pointer",
                      rowClassName?.(item, index)
                    )}
                  >
                    {columns.map((col, colIdx) => {
                      const alignClass =
                        col.align === "center"
                          ? "text-center"
                          : col.align === "right"
                          ? "text-right"
                          : "text-left";

                      return (
                        <TableCell
                          key={col.id || colIdx}
                          className={cn(
                            "py-3 px-4 text-[13px] text-slate-800 align-middle",
                            alignClass,
                            col.className
                          )}
                        >
                          {renderCellValue(col, item, index)}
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

      {/* ── Pagination Footer ── */}
      {pagination && pagination.totalElements > 0 && (
        <div className="px-4 bg-white border-t border-slate-100">
          <Pagination {...pagination} />
        </div>
      )}
    </div>
  );
}
