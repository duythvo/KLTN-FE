import React from "react";
import { FileText, AlertCircle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination, type PaginationProps } from "@/components/common/Pagination";
import { cn } from "@/lib/utils";
import { HelpHint } from "@/components/common/HelpHint";

/** Định nghĩa một cột của DataTable. */
export interface ColumnDef<T> {
  /** Nhãn tiêu đề cột hoặc node tự vẽ */
  header: React.ReactNode;
  /** Khóa thuộc tính của đối tượng dòng */
  accessorKey?: keyof T;
  /** Hàm tự vẽ ô */
  cell?: (item: T, index: number) => React.ReactNode;
  /** Class thêm cho mỗi ô của cột */
  className?: string;
  /** Class thêm cho ô tiêu đề */
  headerClassName?: string;
  /** Căn lề chữ */
  align?: "left" | "center" | "right";
  /** Ràng buộc độ rộng (tùy chọn, vd. "w-14", "min-w-[200px]") */
  width?: string;
  /** Ẩn cột — vd. khi bộ lọc đã cố định giá trị, mọi dòng sẽ lặp lại giá trị đó (UI_RULES §10) */
  hidden?: boolean;
  /** Giải thích ngắn trong ô "?" cạnh tiêu đề cột (UI_RULES §11) */
  help?: React.ReactNode;
}

/** Props của DataTable. */
export interface DataTableProps<T> {
  /** Định nghĩa các cột */
  columns?: ColumnDef<T>[];
  /** Mảng dữ liệu */
  data?: T[];
  /** Đang tải */
  isLoading?: boolean;
  /** Có lỗi */
  isError?: boolean;
  /** Thông báo lỗi tùy chỉnh */
  errorMessage?: string;
  /** Thông báo chính khi không có dữ liệu */
  emptyMessage?: string;
  /** Mô tả phụ khi không có dữ liệu (tùy chọn) */
  emptyDescription?: string;
  /** Icon cho trạng thái rỗng (tùy chọn) */
  emptyIcon?: React.ComponentType<{ className?: string }>;
  /** Nút hành động cho trạng thái rỗng (tùy chọn, vd. nút Tạo) */
  emptyAction?: React.ReactNode;
  /** Callback khi bấm vào dòng */
  onRowClick?: (item: T, index: number) => void;
  /** Hàm lấy khóa duy nhất của mỗi dòng */
  rowKey?: (item: T, index: number) => string | number;
  /** Tên khác của rowKey */
  keyExtractor?: (item: T, index: number) => string | number;
  /** Cấu hình phân trang (giống PaginationProps) */
  pagination?: PaginationProps;
  /** Thân bảng tự vẽ hoặc nội dung thêm khi không dùng columns */
  children?: React.ReactNode;
  className?: string;
  mobileCards?: boolean;
}

/**
 * Bảng dữ liệu chuẩn: Table của shadcn/ui kèm phân trang ở dưới.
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
              /* Trạng thái lỗi */
              <TableRow>
                <TableCell colSpan={colSpan} className="py-10 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-rose-600">
                    <AlertCircle className="h-8 w-8 text-rose-500" />
                    <p className="text-sm font-medium">{errorMessage}</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : data.length === 0 && !children ? (
              /* Trạng thái rỗng */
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
              /* Các dòng dữ liệu */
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
