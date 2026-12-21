import { useState, type ReactNode } from "react";
import { ChevronDown, Table2 } from "lucide-react";
import type { FieldSchema } from "@/services/formTemplate.types";
import { presetOf } from "@/features/formTemplates/validationPresets";
import { TYPE_LABELS } from "./fields";

/** One colour per column (repeats after 6): the same number + colour marks the column in every list of the panel. */
const BORDER = [
  "border-l-sky-500",
  "border-l-violet-500",
  "border-l-amber-500",
  "border-l-emerald-500",
  "border-l-rose-500",
  "border-l-cyan-600",
];
const CHIP = ["bg-sky-500", "bg-violet-500", "bg-amber-500", "bg-emerald-500", "bg-rose-500", "bg-cyan-600"];
const columnBorder = (index: number) => BORDER[index % BORDER.length];

/** "1", "2"… in the colour of the column. */
export function ColumnChip({ index }: { index: number }) {
  return (
    <span
      className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${CHIP[index % CHIP.length]}`}
    >
      {index + 1}
    </span>
  );
}

const summary = (c: FieldSchema) =>
  [TYPE_LABELS[c.type], presetOf(c)?.label, c.required ? "bắt buộc" : null].filter(Boolean).join(" · ");

/**
 * Columns of a table the person filling the form types into: one folded row per column (number, name, type summary);
 * opening a row shows its name, code, required, type / check and hint.
 */
export function TableColumnsEditor({
  field,
  onChange,
  rules,
  placeholder,
}: {
  field: FieldSchema;
  onChange: (patch: Partial<FieldSchema>) => void;
  /** type / check controls of a column */
  rules: (column: FieldSchema, set: (patch: Partial<FieldSchema>) => void) => ReactNode;
  placeholder: (column: FieldSchema, set: (patch: Partial<FieldSchema>) => void) => ReactNode;
}) {
  const columns = field.columns ?? [];
  const [open, setOpen] = useState<Set<number>>(() => new Set(columns.length <= 2 ? columns.map((_, i) => i) : []));
  const toggle = (i: number) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  const all = open.size === columns.length;
  return (
    <section className="space-y-2 rounded-lg border border-cyan-200 bg-cyan-50/40 p-2 text-xs" data-table-columns>
      <header className="flex items-center gap-2">
        <Table2 className="size-4 text-cyan-800" />
        <p className="flex-1 font-semibold text-cyan-900">{columns.length} cột · người điền thêm được nhiều dòng</p>
        <button
          type="button"
          className="text-cyan-900 underline"
          onClick={() => setOpen(all ? new Set() : new Set(columns.map((_, i) => i)))}
        >
          {all ? "Thu gọn" : "Mở tất cả"}
        </button>
      </header>
      <ol className="space-y-1.5">
        {columns.map((c, i) => {
          const set = (patch: Partial<FieldSchema>) =>
            onChange({ columns: columns.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
          const expanded = open.has(i);
          return (
            <li
              key={c.name}
              className={`overflow-hidden rounded-md border border-l-4 border-slate-200 bg-white ${columnBorder(i)}`}
            >
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => toggle(i)}
                className="flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-slate-50"
              >
                <ColumnChip index={i} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-900">{c.label || c.name}</span>
                  <span className="block truncate text-[11px] text-slate-500">{summary(c)}</span>
                </span>
                <ChevronDown
                  className={`size-4 shrink-0 text-slate-400 transition-transform ${expanded ? "" : "-rotate-90"}`}
                />
              </button>
              {expanded && (
                <div className="space-y-2 border-t border-slate-100 px-2 pb-2 pt-1.5">
                  <label className="block font-medium text-slate-700">
                    Tên cột trên form
                    <input
                      aria-label={`Nhãn cột ${c.name}`}
                      className="mt-1 w-full rounded border border-slate-300 p-1 text-sm"
                      value={c.label}
                      onChange={(e) => set({ label: e.target.value })}
                    />
                  </label>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={!!c.required}
                        onChange={(e) => set({ required: e.target.checked })}
                      />
                      Bắt buộc
                    </label>
                    <span className="truncate font-mono text-[11px] text-slate-500" title="Mã cột trong Word">
                      [{c.name}]
                    </span>
                  </div>
                  {rules(c, set)}
                  {placeholder(c, set)}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
