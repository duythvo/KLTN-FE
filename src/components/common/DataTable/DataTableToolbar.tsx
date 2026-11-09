import React from "react";
import { Search, X, RefreshCw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DataTableToolbarProps {
  /** Text search input */
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  onSearchSubmit?: () => void;

  /** Custom filter components (Selects, Date pickers, etc.) */
  filters?: React.ReactNode;

  /** Action buttons on the right side (Export, Create, etc.) */
  actions?: React.ReactNode;

  /** Filter reset control */
  isFiltered?: boolean;
  onResetFilters?: () => void;

  /** Refresh button */
  onRefresh?: () => void;
  isRefreshing?: boolean;

  className?: string;
}

export function DataTableToolbar({
  searchPlaceholder = "Tìm kiếm...",
  searchValue,
  onSearchChange,
  onSearchSubmit,
  filters,
  actions,
  isFiltered,
  onResetFilters,
  onRefresh,
  isRefreshing,
  className,
}: DataTableToolbarProps) {
  const showSearch = typeof onSearchChange === "function";

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && onSearchSubmit) {
      e.preventDefault();
      onSearchSubmit();
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 bg-white",
        className
      )}
    >
      {/* ── Left side: Search & Custom Filters ── */}
      <div className="flex flex-1 flex-wrap items-center gap-2.5">
        {showSearch && (
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            <Input
              type="text"
              placeholder={searchPlaceholder}
              value={searchValue || ""}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={handleKeyDown}
              className="h-9 pl-8 pr-7 text-xs bg-slate-50/50 border-slate-200 focus:bg-white"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                title="Xóa tìm kiếm"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}

        {filters}

        {isFiltered && onResetFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onResetFilters}
            className="h-9 text-xs text-slate-500 hover:text-slate-900 gap-1 px-2.5"
          >
            <X className="h-3.5 w-3.5" />
            Đặt lại
          </Button>
        )}

        {onRefresh && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="h-9 text-xs text-slate-600 gap-1.5 px-2.5"
            title="Làm mới dữ liệu"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin text-[#21409A]")}
            />
            <span className="hidden sm:inline">Làm mới</span>
          </Button>
        )}
      </div>

      {/* ── Right side: Action buttons ── */}
      {actions && (
        <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
          {actions}
        </div>
      )}
    </div>
  );
}
