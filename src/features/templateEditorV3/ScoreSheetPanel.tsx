import { useMemo, useState } from "react";
import { Calculator, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FieldSchema } from "@/services/formTemplate.types";
import type { V3TableAnalysis } from "./api";
import { ColumnChip } from "./TableColumnsEditor";
import {
  KIND_LABEL,
  ROLE_LABEL,
  sheetColumns,
  sheetPlan,
  sheetRows,
  type CellSpec,
  type ColumnRole,
  type RowKind,
  type SheetColumn,
  type SheetRow,
} from "./scoreSheet";

const input = "w-full rounded border border-slate-300 bg-white p-1 text-xs";
const KIND_TONE: Record<RowKind, string> = {
  score: "border-l-sky-500",
  sum: "border-l-indigo-500 bg-indigo-50/50",
  pick: "border-l-amber-500 bg-amber-50/60",
  total: "border-l-emerald-600 bg-emerald-50/60",
  skip: "border-l-slate-200 opacity-60",
};

/**
 * "Bảng chấm điểm": 1) chọn bảng · 2) vai trò từng cột (tiêu chí, điểm tối đa, cột chấm điểm và ai chấm, ghi chú) ·
 * 3) kiểu từng dòng (chấm điểm, nhóm cộng, nhóm chọn 1 mức, tổng, bỏ qua) → tạo biến cho mọi ô cần điền.
 */
export function ScoreSheetPanel({
  tables,
  maxStep,
  used,
  busy,
  onApply,
  onClose,
}: {
  tables: V3TableAnalysis[];
  maxStep: number;
  used: Set<string>;
  busy: boolean;
  onApply: (tableIndex: number, cells: CellSpec[], fields: FieldSchema[]) => void;
  onClose: () => void;
}) {
  const usable = tables.filter((t) => (t.cells?.length ?? 0) > 0 && t.rowCount > t.headerRows);
  const [index, setIndex] = useState<number | null>(usable.length === 1 ? usable[0].index : null);
  const table = usable.find((t) => t.index === index);
  const [columns, setColumns] = useState<SheetColumn[]>(() => (table ? sheetColumns(table) : []));
  const [rows, setRows] = useState<SheetRow[]>(() => (table ? sheetRows(table, columns) : []));
  const [required, setRequired] = useState(true);
  const choose = (i: number | null) => {
    setIndex(i);
    const t = usable.find((x) => x.index === i);
    const cols = t ? sheetColumns(t) : [];
    setColumns(cols);
    setRows(t ? sheetRows(t, cols) : []);
  };
  const setColumn = (i: number, patch: Partial<SheetColumn>) => {
    const next = columns.map((c, j) => (j === i ? { ...c, ...patch } : c));
    setColumns(next);
    // đổi cột TT / nội dung / điểm tối đa thì đọc lại các dòng
    if (patch.role && table && ["number", "criterion", "max"].some((r) => r === patch.role || r === columns[i].role))
      setRows(sheetRows(table, next));
  };
  const setRow = (i: number, patch: Partial<SheetRow>) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const plan = useMemo(() => sheetPlan(columns, rows, { required, used }), [columns, rows, required, used]);
  const scores = columns.filter((c) => c.role === "score").length;
  const counts = {
    input: plan.fields.filter((f) => !f.compute && f.type === "number").length,
    computed: plan.fields.filter((f) => f.compute).length,
    note: plan.fields.filter((f) => f.type === "text").length,
  };
  const steps = Math.max(3, maxStep);

  return (
    <section
      className="overflow-hidden rounded-xl border border-indigo-300 bg-white ring-1 ring-indigo-200"
      data-score-sheet
    >
      <header className="flex items-center gap-2 border-b border-indigo-100 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-900">
        <Calculator className="size-4" />
        <span className="flex-1">Bảng chấm điểm</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng chấm điểm"
          className="rounded p-1 hover:bg-white/70"
        >
          <X className="size-4" />
        </button>
      </header>
      <div className="space-y-3 p-3 text-xs">
        <label className="block font-medium text-slate-700">
          ① Bảng
          <select
            aria-label="Chọn bảng chấm điểm"
            className={`${input} mt-1 text-sm`}
            value={index ?? ""}
            onChange={(e) => choose(e.target.value === "" ? null : Number(e.target.value))}
          >
            <option value="">— Chọn bảng —</option>
            {usable.map((t) => (
              <option key={t.index} value={t.index}>
                Bảng {t.index + 1} · {t.rowCount} dòng ·{" "}
                {sheetColumns(t)
                  .map((c) => c.header)
                  .slice(0, 3)
                  .join(" | ")}
              </option>
            ))}
          </select>
        </label>
        {usable.length === 0 && <p className="text-slate-500">Không tìm thấy bảng có dòng dữ liệu.</p>}

        {table && (
          <>
            <fieldset className="space-y-1">
              <legend className="mb-1 font-medium text-slate-700">② Cột — vai trò và ai chấm</legend>
              {columns.map((c, i) => (
                <div key={c.gridStart} className="rounded-md border border-slate-200 p-1.5">
                  <div className="flex items-center gap-2">
                    <ColumnChip index={i} />
                    <span className="min-w-0 flex-1 truncate font-medium" title={c.header}>
                      {c.header}
                    </span>
                    <select
                      aria-label={`Vai trò cột ${c.header}`}
                      className={`${input} w-36`}
                      value={c.role}
                      onChange={(e) => setColumn(i, { role: e.target.value as ColumnRole })}
                    >
                      {Object.entries(ROLE_LABEL).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                  {(c.role === "score" || c.role === "note") && (
                    <div className="mt-1 flex items-center gap-2 pl-7">
                      <label className="flex items-center gap-1">
                        Mã
                        <input
                          aria-label={`Mã cột ${c.header}`}
                          className={`${input} w-16 font-mono`}
                          value={c.code}
                          onChange={(e) =>
                            setColumn(i, { code: e.target.value.replace(/[^A-Za-z0-9_]/g, "").slice(0, 12) || "c" })
                          }
                        />
                      </label>
                      <label className="flex min-w-0 flex-1 items-center gap-1">
                        Ai điền
                        <select
                          aria-label={`Ai điền cột ${c.header}`}
                          className={input}
                          value={c.fillStep ?? 0}
                          onChange={(e) => setColumn(i, { fillStep: Number(e.target.value) || undefined })}
                        >
                          <option value={0}>Người lập (khi điền / gửi)</option>
                          {Array.from({ length: steps }, (_, s) => (
                            <option key={s + 1} value={s + 1}>
                              Người ký ở bước {s + 1}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              ))}
              {scores === 0 && <p className="text-amber-700">Chọn ít nhất một cột “Chấm điểm”.</p>}
            </fieldset>

            <fieldset className="space-y-1">
              <legend className="mb-1 font-medium text-slate-700">③ Dòng — kiểu và điểm tối đa</legend>
              <ol className="space-y-1">
                {rows.map((r, i) => (
                  <li
                    key={r.row}
                    className={`flex items-center gap-1.5 rounded border border-l-4 border-slate-200 px-1.5 py-1 ${KIND_TONE[r.kind]}`}
                    style={{ marginLeft: Math.max(0, r.level) * 10 }}
                  >
                    <span className="w-10 shrink-0 truncate font-mono text-[11px] text-slate-500" title={r.number}>
                      {r.number || "—"}
                    </span>
                    <span className="min-w-0 flex-1 truncate" title={r.label}>
                      {r.label || <i className="text-slate-400">(trống)</i>}
                    </span>
                    <input
                      aria-label={`Điểm tối đa dòng ${r.row + 1}`}
                      type="number"
                      min={0}
                      className={`${input} w-12`}
                      value={r.max ?? ""}
                      disabled={r.kind === "total" || r.kind === "skip"}
                      onChange={(e) => setRow(i, { max: e.target.value === "" ? null : Number(e.target.value) })}
                    />
                    <select
                      aria-label={`Kiểu dòng ${r.row + 1}`}
                      className={`${input} w-28`}
                      value={r.kind}
                      onChange={(e) => setRow(i, { kind: e.target.value as RowKind })}
                    >
                      {Object.entries(KIND_LABEL).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ol>
              <p className="text-slate-500">
                Nhóm “chọn 1 mức”: người chấm chỉ điền một dòng con, đúng điểm của mức đó. Nhóm và tổng tự cộng, không
                ai nhập.
              </p>
            </fieldset>

            <label className="flex items-center gap-2">
              <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
              Bắt buộc chấm đủ mọi tiêu chí
            </label>
            <p className="rounded bg-slate-50 p-2 text-slate-700">
              Sẽ tạo <b>{counts.input}</b> ô chấm điểm (giới hạn theo điểm tối đa), <b>{counts.computed}</b> ô tự cộng
              {counts.note ? (
                <>
                  , <b>{counts.note}</b> ô ghi chú
                </>
              ) : null}
              . Các cột khác giữ nguyên.
            </p>
            <Button
              size="sm"
              className="w-full bg-indigo-700 text-white hover:bg-indigo-800"
              disabled={busy || scores === 0 || plan.cells.length === 0}
              onClick={() => onApply(table.index, plan.cells, plan.fields)}
            >
              Tạo biến cho bảng chấm điểm
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
