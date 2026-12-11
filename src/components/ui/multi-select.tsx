import { useMemo, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface MultiSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  /** Mờ, không chọn được; lý do hiện ở sublabel. */
  disabled?: boolean;
}

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

/**
 * Chọn nhiều có tìm kiếm (không dấu): danh sách dài nằm trong ô thả xuống thay vì kéo dài trang.
 * Mục disabled hiện mờ kèm lý do (vd đã ngồi hội đồng khác). "Chọn tất cả" chỉ áp dụng cho kết quả đang lọc.
 */
export function MultiSelect({ value, onChange, options, placeholder = "Chọn…", searchPlaceholder = "Tìm…", label, className }: {
  value: Set<string>;
  onChange: (next: Set<string>) => void;
  options: MultiSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  label?: string;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => query ? options.filter((o) => plain(`${o.label} ${o.sublabel ?? ""}`).includes(plain(query))) : options, [options, query]);
  const selectable = shown.filter((o) => !o.disabled);
  const allShownPicked = selectable.length > 0 && selectable.every((o) => value.has(o.value));
  const toggle = (id: string) => { const next = new Set(value); if (next.has(id)) next.delete(id); else next.add(id); onChange(next); };
  const pickShown = () => {
    const next = new Set(value);
    selectable.forEach((o) => (allShownPicked ? next.delete(o.value) : next.add(o.value)));
    onChange(next);
  };

  return (
    <DropdownMenu modal={false} onOpenChange={(open) => { if (!open) setQuery(""); }}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" aria-label={label} className={cn("h-9 w-full justify-between bg-white font-normal", className)}>
          <span className={cn("truncate", value.size === 0 && "text-slate-400")}>{value.size ? `Đã chọn ${value.size} người` : placeholder}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-72 p-0">
        <div className="flex items-center gap-2 border-b border-slate-100 p-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
            {/* chặn phím để menu không "nhảy" theo chữ gõ (typeahead) */}
            <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.stopPropagation()}
              placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="h-9 pl-8" />
          </div>
          <Button type="button" variant="ghost" size="sm" className="h-9 shrink-0 px-2 text-xs" onClick={pickShown} disabled={!selectable.length}>
            {allShownPicked ? "Bỏ chọn" : "Chọn tất cả"}
          </Button>
        </div>
        <div className="max-h-72 overflow-y-auto p-1">
          {shown.length === 0 ? <p className="px-3 py-6 text-center text-sm text-slate-500">Không tìm thấy</p> : shown.map((o) => (
            <DropdownMenuCheckboxItem key={o.value} checked={value.has(o.value)} disabled={o.disabled}
              onSelect={(e) => { e.preventDefault(); toggle(o.value); }}
              className={cn("items-start gap-2 py-1.5", o.disabled && "opacity-50")}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{o.label}</span>
                {o.sublabel && <span className="block truncate text-xs text-slate-500">{o.sublabel}</span>}
              </span>
              {o.badge && <span className="shrink-0 rounded border border-amber-200 bg-amber-50 px-1.5 text-[11px] text-amber-700">{o.badge}</span>}
            </DropdownMenuCheckboxItem>
          ))}
        </div>
        {value.size > 0 && (
          <p className="flex items-center gap-1 border-t border-slate-100 px-3 py-2 text-xs text-slate-600">
            <Check className="h-3.5 w-3.5 text-emerald-600" />Đã chọn {value.size}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Bản nằm sẵn trong trang (không bật lên): ô tìm + "Chọn tất cả" + danh sách có ô tích, tự cuộn và giãn hết chỗ trống
 * của khung chứa. Dùng khi trang có chỗ (vd bước chọn giảng viên khi thành lập hội đồng).
 */
export function MultiSelectList({ value, onChange, options, searchPlaceholder = "Tìm…", label, className }: {
  value: Set<string>;
  onChange: (next: Set<string>) => void;
  options: MultiSelectOption[];
  searchPlaceholder?: string;
  label?: string;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => query ? options.filter((o) => plain(`${o.label} ${o.sublabel ?? ""}`).includes(plain(query))) : options, [options, query]);
  const selectable = shown.filter((o) => !o.disabled);
  const allShownPicked = selectable.length > 0 && selectable.every((o) => value.has(o.value));
  const toggle = (id: string) => { const next = new Set(value); if (next.has(id)) next.delete(id); else next.add(id); onChange(next); };
  const pickShown = () => {
    const next = new Set(value);
    selectable.forEach((o) => (allShownPicked ? next.delete(o.value) : next.add(o.value)));
    onChange(next);
  };

  return (
    <div role="group" aria-label={label} className={cn("flex min-h-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white", className)}>
      <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 p-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="h-9 pl-8" />
        </div>
        <Button type="button" variant="ghost" size="sm" className="h-9 shrink-0 px-2 text-xs" onClick={pickShown} disabled={!selectable.length}>
          {allShownPicked ? "Bỏ chọn" : "Chọn tất cả"}
        </Button>
      </div>
      <ul className="min-h-24 flex-1 overflow-y-auto p-1">
        {shown.length === 0 ? <li className="px-3 py-6 text-center text-sm text-slate-500">Không tìm thấy</li> : shown.map((o) => {
          const on = value.has(o.value);
          return (
            <li key={o.value}>
              <label className={cn("flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-slate-50", on && "bg-blue-50/60", o.disabled && "cursor-not-allowed opacity-50 hover:bg-transparent")}>
                <input type="checkbox" checked={on} disabled={o.disabled} onChange={() => toggle(o.value)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#21409A] disabled:cursor-not-allowed" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{o.label}</span>
                  {o.sublabel && <span className="block truncate text-xs text-slate-500">{o.sublabel}</span>}
                </span>
                {o.badge && <span className="shrink-0 rounded border border-amber-200 bg-amber-50 px-1.5 text-[11px] text-amber-700">{o.badge}</span>}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
