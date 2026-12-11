import { cn } from "@/lib/utils";
import { Check,ChevronDown,Loader2,Search,X } from "lucide-react";
import React,{ useCallback,useEffect,useMemo,useRef,useState } from "react";
import { createPortal } from "react-dom";

export interface SearchableSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  disabled?: boolean;
}

export interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  clearable?: boolean;
  error?: boolean;
  isLoading?: boolean;
}

/**
 * Removes Vietnamese accents/diacritics for flexible fuzzy searching.
 */
function removeVietnameseTones(str: string): string {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

interface DropdownCoordinates {
  openUpwards: boolean;
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  /** Hộp thoại chứa ô chọn: danh sách được vẽ vào đó (toạ độ đã đổi theo nó). */
  host?: HTMLElement | null;
}

export function SearchableSelect({
  value,
  onChange,
  options = [],
  placeholder = "Chọn...",
  searchPlaceholder = "Tìm kiếm...",
  emptyMessage = "Không tìm thấy kết quả phù hợp",
  disabled = false,
  className,
  id,
  clearable = false,
  error = false,
  isLoading = false,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [coords, setCoords] = useState<DropdownCoordinates | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Guarantee array safety
  const safeOptions = useMemo(
    () => (Array.isArray(options) ? options : []),
    [options]
  );

  // Selected option details
  const selectedOption = useMemo(
    () => safeOptions.find((opt) => opt.value === value),
    [safeOptions, value]
  );

  // Filtered options based on search query (Vietnamese accents + case insensitive)
  const filteredOptions = useMemo(() => {
    const query = searchQuery.trim();
    if (!query) return safeOptions;
    const normQuery = removeVietnameseTones(query);
    return safeOptions.filter((opt) => {
      const normLabel = removeVietnameseTones(opt.label || "");
      const normSub = opt.sublabel ? removeVietnameseTones(opt.sublabel) : "";
      const normBadge = opt.badge ? removeVietnameseTones(opt.badge) : "";
      const normVal = removeVietnameseTones(opt.value || "");
      return (
        normLabel.includes(normQuery) ||
        normSub.includes(normQuery) ||
        normBadge.includes(normQuery) ||
        normVal.includes(normQuery)
      );
    });
  }, [safeOptions, searchQuery]);

  /** Hộp thoại đang chứa ô chọn (nếu có) — nơi vẽ danh sách thay cho document.body. */
  const portalHost = () => (containerRef.current?.closest('[role="dialog"]') as HTMLElement | null) ?? null;

  // Dynamic position calculation based on viewport boundaries (never clipped / covered)
  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();

    // If trigger button is completely outside the viewport, close dropdown cleanly
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setIsOpen(false);
      return;
    }

    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;

    // Smart flip threshold: if space below is under 250px and space above has more room, flip UPWARDS
    const openUpwards = spaceBelow < 250 && spaceAbove > spaceBelow;

    // Dynamically calculate available height so menu never spills outside screen
    const availableHeight = openUpwards
      ? Math.max(140, Math.min(320, spaceAbove - 16))
      : Math.max(140, Math.min(320, spaceBelow - 16));

    // Clamp horizontal placement within viewport margins
    const left = Math.max(8, Math.min(rect.left, viewportWidth - rect.width - 8));

    // Trong hộp thoại (Radix Dialog khoá focus + chặn click ra ngoài): vẽ danh sách vào chính hộp thoại.
    // Hộp thoại có transform nên "fixed" tính theo hộp thoại → đổi toạ độ màn hình sang toạ độ của nó.
    const host = portalHost();
    const box = host?.getBoundingClientRect();
    const dx = host && box ? box.left + host.clientLeft : 0;
    const dy = host && box ? box.top + host.clientTop : 0;
    const hostBottom = host && box ? box.top + host.clientTop + host.clientHeight : viewportHeight;

    setCoords({
      openUpwards,
      left: left - dx,
      width: rect.width,
      top: openUpwards ? undefined : rect.bottom + 4 - dy,
      bottom: openUpwards ? hostBottom - rect.top + 4 : undefined,
      maxHeight: availableHeight,
      host,
    });
  }, []);

  // Recalculate on open, scroll, or resize
  useEffect(() => {
    if (isOpen) {
      setSearchQuery("");
      setHighlightedIndex(-1);
      updatePosition();

      // Autofocus search input upon opening
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);

      window.addEventListener("scroll", updatePosition, true);
      window.addEventListener("resize", updatePosition);
      return () => {
        window.removeEventListener("scroll", updatePosition, true);
        window.removeEventListener("resize", updatePosition);
      };
    } else {
      setCoords(null);
    }
  }, [isOpen, updatePosition]);

  // Handle click outside (checks both trigger container and portal dropdown)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === "Enter" || e.key === "ArrowDown" || e.key === " ") {
        if (!disabled) {
          e.preventDefault();
          setIsOpen(true);
        }
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev < filteredOptions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredOptions.length - 1
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (
        highlightedIndex >= 0 &&
        highlightedIndex < filteredOptions.length &&
        !filteredOptions[highlightedIndex].disabled
      ) {
        handleSelect(filteredOptions[highlightedIndex].value);
      }
    }
  };

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
  };

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full", className)}
      onKeyDown={handleKeyDown}
    >
      {/* Trigger Button */}
      <button
        ref={buttonRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={cn(
          "w-full h-9 px-3 py-1.5 text-xs text-left bg-white border rounded-lg flex items-center justify-between transition-colors shadow-2xs select-none",
          disabled &&
            "bg-slate-100 text-slate-400 cursor-not-allowed border-slate-200",
          !disabled && "cursor-pointer hover:border-slate-300",
          error
            ? "border-red-400 focus:ring-2 focus:ring-red-200"
            : isOpen
            ? "border-[#21409A] ring-2 ring-[#21409A]/15"
            : "border-slate-200"
        )}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {isLoading ? (
            <div className="flex items-center gap-1.5 text-slate-400 text-xs">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#21409A]" />
              <span className="truncate">Đang tải...</span>
            </div>
          ) : selectedOption ? (
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <span className="font-medium text-slate-800 truncate">
                {selectedOption.label}
              </span>
              {selectedOption.badge && (
                <span className="inline-block px-1.5 py-0.5 rounded text-xs bg-slate-100 text-slate-600 font-normal shrink-0">
                  {selectedOption.badge}
                </span>
              )}
            </div>
          ) : (
            <span className="text-slate-400 truncate">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-1.5">
          {clearable && selectedOption && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              className="p-0.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              title="Xóa lựa chọn"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              "h-4 w-4 text-slate-400 transition-transform duration-200",
              isOpen && "transform rotate-180 text-[#21409A]"
            )}
          />
        </div>
      </button>

      {/* Dynamic Viewport-Aware Dropdown Menu via Portal (immune to clipping, auto-flips up/down) */}
      {isOpen &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: "fixed",
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
              ...(coords.bottom !== undefined
                ? { bottom: `${coords.bottom}px` }
                : {}),
              maxHeight: `${coords.maxHeight}px`,
              zIndex: 9999,
            }}
            className={cn(
              "rounded-lg border border-slate-200 bg-white shadow-xl flex flex-col overflow-hidden animate-in fade-in-0 duration-150",
              coords.openUpwards
                ? "slide-in-from-bottom-1 origin-bottom"
                : "slide-in-from-top-1 origin-top"
            )}
          >
            {/* Search Input Box */}
            <div className="p-2 border-b border-slate-100 bg-slate-50/70 shrink-0">
              <div className="relative flex items-center">
                <Search className="absolute left-2.5 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full h-8 pl-8 pr-7 text-xs bg-white rounded-md border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#21409A] focus:ring-1 focus:ring-[#21409A]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Option List */}
            <div
              ref={listRef}
              className="overflow-y-auto p-1 space-y-0.5"
              style={{ maxHeight: `${Math.max(80, coords.maxHeight - 50)}px` }}
            >
              {isLoading ? (
                <div className="px-3 py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-[#21409A]" />
                  <span>Đang tải dữ liệu...</span>
                </div>
              ) : filteredOptions.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-slate-400">
                  {emptyMessage}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <div
                      key={opt.value}
                      role="button"
                      tabIndex={0}
                      onClick={() => !opt.disabled && handleSelect(opt.value)}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={cn(
                        "px-2.5 py-2 text-xs rounded-md cursor-pointer flex items-center justify-between gap-2 transition-colors",
                        opt.disabled &&
                          "opacity-50 cursor-not-allowed pointer-events-none",
                        isSelected
                          ? "bg-blue-50 text-[#21409A] font-semibold"
                          : isHighlighted
                          ? "bg-slate-100 text-slate-900"
                          : "text-slate-700 hover:bg-slate-100"
                      )}
                    >
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate">{opt.label}</span>
                          {opt.badge && (
                            <span className="px-1.5 py-0.2 rounded text-xs bg-slate-100 text-slate-600 font-normal shrink-0">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.sublabel && (
                          <span className="text-xs text-slate-400 font-normal truncate mt-0.5">
                            {opt.sublabel}
                          </span>
                        )}
                      </div>
                      {isSelected && (
                        <Check className="h-4 w-4 text-[#21409A] shrink-0" />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>,
          coords.host ?? document.body
        )}
    </div>
  );
}
