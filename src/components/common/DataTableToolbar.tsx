import React, { useState, useEffect } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DataTableToolbarProps {
  /** Keyword value for search input */
  searchValue?: string;
  /** Callback on search input change */
  onSearchChange?: (value: string) => void;
  /** Callback when search button clicked or Enter pressed */
  onSearch?: ((term: string) => void) | (() => void);
  /** Placeholder text for search input */
  searchPlaceholder?: string;
  searchId?: string;
  /** Callback to reset all filters */
  onReset?: () => void;
  /** Whether any filter is currently applied to show reset button */
  hasActiveFilters?: boolean;
  /** Additional filter dropdowns (Selects, Date pickers, etc.) */
  filters?: React.ReactNode;
  /** Optional action elements on the right of the toolbar */
  actions?: React.ReactNode;
  /** Children can also be passed for custom filter layout */
  children?: React.ReactNode;
  className?: string;
}

/**
 * Standardized Search & Filter toolbar matching the project's UI standard.
 */
export function DataTableToolbar({
  searchValue = "",
  onSearchChange,
  onSearch,
  searchPlaceholder = "Tìm kiếm...",
  searchId,
  onReset,
  hasActiveFilters = false,
  filters,
  actions,
  children,
  className,
}: DataTableToolbarProps) {
  const [internalValue, setInternalValue] = useState(searchValue);

  useEffect(() => {
    setInternalValue(searchValue);
  }, [searchValue]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
    setInternalValue(nextVal);
    onSearchChange?.(nextVal);
  };

  const handleTriggerSearch = () => {
    if (onSearch) {
      (onSearch as (term: string) => void)(internalValue.trim());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleTriggerSearch();
    }
  };

  const handleReset = () => {
    setInternalValue("");
    onReset?.();
  };

  const showSearchInput = onSearchChange !== undefined || onSearch !== undefined;

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2.5 lg:flex-row lg:items-center [&_[role=combobox]]:h-9 [&_[role=combobox]]:max-w-full [&_[role=combobox]]:text-sm",
        className,
      )}
    >
      {/* Search Input Box */}
      {showSearchInput && (
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <Input
            id={searchId}
            value={internalValue}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-9 border-slate-200 bg-white pl-9 text-sm"
          />
        </div>
      )}

      {/* Filter Selects / Custom Elements */}
      {filters}
      {children}

      {/* Action Buttons: Tìm & Đặt lại */}
      {onSearch && (
        <Button
          type="button"
          onClick={handleTriggerSearch}
          variant="outline"
          size="sm"
          className="h-9 shrink-0 gap-1.5 border-slate-200 text-sm text-slate-700 hover:bg-slate-50"
        >
          <Search className="size-4 text-slate-500" />
          Tìm
        </Button>
      )}

      {hasActiveFilters && onReset && (
        <Button
          type="button"
          onClick={handleReset}
          variant="ghost"
          size="sm"
          className="h-9 shrink-0 text-sm text-slate-600 hover:text-slate-900"
        >
          Đặt lại
        </Button>
      )}

      {actions}
    </div>
  );
}

export default DataTableToolbar;
