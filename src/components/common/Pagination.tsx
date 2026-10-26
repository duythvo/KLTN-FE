import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface PaginationProps {
  /** 0-indexed current page */
  page: number;
  /** Number of items per page */
  pageSize: number;
  /** Total items count across all pages */
  totalElements: number;
  /** Total number of pages */
  totalPages: number;
  /** Callback when page is changed (0-indexed) */
  onPageChange: (newPage: number) => void;
  /** Callback when page size is changed */
  onPageSizeChange?: (newPageSize: number) => void;
  /** Page size options in dropdown */
  pageSizeOptions?: number[];
  /** Disable navigation controls (e.g. while fetching) */
  disabled?: boolean;
  /** Additional custom class names */
  className?: string;
}

export function Pagination({
  page,
  pageSize,
  totalElements,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 15, 20, 50],
  disabled = false,
  className = "",
}: PaginationProps) {
  if (totalElements === 0) {
    return null;
  }

  const from = page * pageSize + 1;
  const to = Math.min((page + 1) * pageSize, totalElements);

  // Generate page numbers with ellipsis
  const getPageNumbers = () => {
    const pages: (number | "ellipsis")[] = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages + 2) {
      for (let i = 0; i < totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(0);

      const start = Math.max(1, page - 1);
      const end = Math.min(totalPages - 2, page + 1);

      if (start > 1) {
        pages.push("ellipsis");
      }

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (end < totalPages - 2) {
        pages.push("ellipsis");
      }

      pages.push(totalPages - 1);
    }

    return pages;
  };

  const pageNumbers = getPageNumbers();

  return (
    <div
      className={`flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between border-t border-gray-100 ${className}`}
    >
      {/* ── Left: Summary info & Page size selector ── */}
      <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
        <div>
          Hiển thị{" "}
          <span className="font-semibold text-gray-900">
            {from} - {to}
          </span>{" "}
          trên{" "}
          <span className="font-semibold text-gray-900">{totalElements}</span>{" "}
          kết quả
        </div>

        {onPageSizeChange && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">Số dòng:</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => {
                onPageSizeChange(Number(val));
                onPageChange(0);
              }}
              disabled={disabled}
            >
              <SelectTrigger className="h-8 w-[105px] text-xs">
                <SelectValue placeholder={`${pageSize} / trang`} />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((opt) => (
                  <SelectItem key={opt} value={String(opt)} className="text-xs">
                    {opt} / trang
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* ── Right: Navigation Buttons ── */}
      <div className="flex items-center gap-1.5 self-center sm:self-auto">
        {/* First Page button */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 text-gray-600 hover:text-gray-900"
          onClick={() => onPageChange(0)}
          disabled={page === 0 || disabled}
          title="Trang đầu"
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>

        {/* Previous Page button */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 text-gray-600 hover:text-gray-900"
          onClick={() => onPageChange(Math.max(0, page - 1))}
          disabled={page === 0 || disabled}
          title="Trang trước"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        {/* Page pill buttons */}
        <div className="hidden items-center gap-1 sm:flex">
          {pageNumbers.map((p, idx) => {
            if (p === "ellipsis") {
              return (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-2 text-sm text-gray-400 select-none"
                >
                  …
                </span>
              );
            }

            const isCurrent = p === page;

            return (
              <Button
                key={p}
                variant={isCurrent ? "default" : "outline"}
                size="sm"
                className={`h-8 min-w-[32px] px-2 text-xs font-medium transition-all ${
                  isCurrent
                    ? "bg-[#21409A] hover:bg-[#21409A]/90 text-white shadow-sm pointer-events-none"
                    : "text-gray-700 hover:bg-gray-100 hover:text-gray-900 border-gray-200"
                }`}
                onClick={() => onPageChange(p)}
                disabled={disabled}
              >
                {p + 1}
              </Button>
            );
          })}
        </div>

        {/* Current page indicator on small screens */}
        <span className="px-2 text-xs text-gray-600 sm:hidden">
          Trang {page + 1} / {totalPages}
        </span>

        {/* Next Page button */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 text-gray-600 hover:text-gray-900"
          onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
          disabled={page >= totalPages - 1 || disabled}
          title="Trang tiếp"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>

        {/* Last Page button */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 text-gray-600 hover:text-gray-900"
          onClick={() => onPageChange(totalPages - 1)}
          disabled={page >= totalPages - 1 || disabled}
          title="Trang cuối"
        >
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
