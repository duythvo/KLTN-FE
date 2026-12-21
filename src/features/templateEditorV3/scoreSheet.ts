import type { FieldSchema } from "@/services/formTemplate.types";
import { uniqueName, variableKey } from "@/lib/variableNames";
import type { V3TableAnalysis, V3TableCell } from "./api";

/**
 * "Bảng chấm điểm": bảng cố định, mỗi tiêu chí một dòng. Mỗi cột có vai trò; cột điểm / ghi chú có một biến mỗi dòng.
 * Các dòng tạo thành cây theo số thứ tự (I → 1 → 1.1): dòng nhóm cộng các con lại, hoặc — khi điểm các con cộng lại vượt
 * điểm tối đa của nhóm (mức 60 / 50 / 30 / 0) — lấy đúng một mức được chọn. Dòng "Tổng" cộng các nhóm.
 */
export type ColumnRole = "keep" | "number" | "criterion" | "max" | "score" | "note";
/** Một cột của bảng chấm điểm và vai trò của nó. */
export interface SheetColumn {
  gridStart: number;
  header: string;
  role: ColumnRole;
  code: string;
  fillStep?: number;
}
/** Loại dòng của bảng chấm điểm. */
export type RowKind = "score" | "sum" | "pick" | "total" | "skip";
/** Một dòng của bảng chấm điểm. */
export interface SheetRow {
  row: number;
  number: string;
  label: string;
  max: number | null;
  level: number;
  kind: RowKind;
  code: string;
}
/** Một ô sẽ thành biến khi quét bảng chấm điểm. */
export interface CellSpec {
  row: number;
  gridStart: number;
  key: string;
  label: string;
}

/** Nhãn vai trò của cột trong bảng chấm điểm. */
export const ROLE_LABEL: Record<ColumnRole, string> = {
  keep: "Giữ nguyên",
  number: "Số thứ tự (TT)",
  criterion: "Nội dung tiêu chí",
  max: "Điểm tối đa",
  score: "Chấm điểm",
  note: "Ghi chú",
};
/** Nhãn loại dòng trong bảng chấm điểm. */
export const KIND_LABEL: Record<RowKind, string> = {
  score: "Chấm điểm",
  sum: "Nhóm – cộng các dòng con",
  pick: "Nhóm – chọn 1 mức",
  total: "Tổng",
  skip: "Bỏ qua",
};

const clean = (s?: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
const cellAt = (t: V3TableAnalysis, row: number, gridStart: number): V3TableCell | undefined =>
  (t.cells ?? []).find((c) => c.row === row && c.gridStart <= gridStart && gridStart < c.gridStart + c.gridSpan);
/** Chữ của một ô; ô tiếp nối gộp dọc hiện chữ của ô bắt đầu gộp. */
const textAt = (t: V3TableAnalysis, row: number, gridStart: number) =>
  clean(cellAt(t, row, gridStart)?.label || cellAt(t, row, gridStart)?.text);
/** "Tiêu chí II" / "II." → "ii"; the last word of a total's label ("Tổng … Tiêu chí II") names the group it adds up. */
const groupId = (s: string) =>
  clean(s)
    .replace(/^tiêu chí\s+/i, "")
    .replace(/\.$/, "")
    .toLowerCase();
const lastWord = (s: string) => clean(s).split(" ").pop()!.toLowerCase();
const parseMax = (s: string) => {
  const m = /(\d+(?:[.,]\d+)?)/.exec(s);
  return m ? Number(m[1].replace(",", ".")) : null;
};

/** Các cột của bảng chấm điểm (đoán vai trò từ tiêu đề). */
export function sheetColumns(t: V3TableAnalysis): SheetColumn[] {
  const starts = [
    ...new Set((t.cells ?? []).filter((c) => c.row >= t.headerRows && !c.continuation).map((c) => c.gridStart)),
  ].sort((a, b) => a - b);
  return starts.map((g) => {
    const header =
      [...new Set(Array.from({ length: t.headerRows }, (_, r) => textAt(t, r, g)).filter(Boolean))].join(" / ") ||
      `Cột ${starts.indexOf(g) + 1}`;
    const k = variableKey(header, 12);
    const role: ColumnRole =
      /^(s?tt|so_thu_tu)$/.test(k) || /^tt_/.test(k)
        ? "number"
        : /toi_da|diem_chuan/.test(k)
          ? "max"
          : /ghi_chu/.test(k)
            ? "note"
            : /noi_dung|tieu_chi|ten/.test(k)
              ? "criterion"
              : /danh_gia|cham|diem|tu_danh_gia/.test(k)
                ? "score"
                : "keep";
    return { gridStart: g, header, role, code: shortCode(header) };
  });
}

/** Short variable prefix of a column: "Đơn vị đánh giá" → "dv", "Ban Giám hiệu phụ trách đánh giá" → "bgh". */
function shortCode(header: string) {
  const words = variableKey(header, 8)
    .split("_")
    .filter((w) => w && !["danh", "gia", "phu", "trach", "diem", "cua"].includes(w));
  const code = words
    .map((w) => w[0])
    .join("")
    .slice(0, 4);
  return code || "c";
}

/** Level of a criterion number: "Tiêu chí I" / "I" → 0, "1" → 1, "1.1" → 2. */
function levelOf(num: string) {
  if (/^(tiêu chí\s+)?[ivxlc]+\.?$/i.test(num)) return 0;
  if (/^\d+\.?$/.test(num)) return 1;
  if (/^\d+(\.\d+)+\.?$/.test(num)) return num.replace(/\.$/, "").split(".").length;
  return -1;
}

/** Các dòng của bảng chấm điểm kèm số thứ tự, tiêu chí, điểm tối đa và loại dòng. */
export function sheetRows(t: V3TableAnalysis, columns: SheetColumn[]): SheetRow[] {
  const num = columns.find((c) => c.role === "number"),
    crit = columns.find((c) => c.role === "criterion"),
    max = columns.find((c) => c.role === "max");
  const rows: SheetRow[] = [];
  for (let r = t.headerRows; r < t.rowCount; r++) {
    const n = num ? textAt(t, r, num.gridStart) : "";
    const label = crit ? textAt(t, r, crit.gridStart) : "";
    const total = /tổng/i.test(n) || /^tổng/i.test(label);
    rows.push({
      row: r,
      number: n,
      label,
      max: max ? parseMax(textAt(t, r, max.gridStart)) : null,
      level: total ? -2 : levelOf(n),
      kind: "score",
      code: "",
    });
  }
  // loại dòng: dòng có dòng sâu hơn ngay dưới là nhóm; điểm các con vượt điểm nhóm → chọn một mức
  rows.forEach((row, i) => {
    if (row.level === -2) {
      row.kind = "total";
      return;
    }
    const children = childrenOf(rows, i);
    if (children.length) {
      const sum = children.reduce((s, c) => s + (c.max ?? 0), 0);
      row.kind = row.max != null && sum > row.max + 1e-6 ? "pick" : "sum";
    } else row.kind = row.max != null ? "score" : "skip";
  });
  // mã lấy từ số thứ tự: I → i, I.1 → i_1, II.1.2 → ii_1_2; dòng tổng: tong, tong_i…
  const taken = new Set<string>();
  const path: string[] = [];
  rows.forEach((row) => {
    let base: string;
    if (row.kind === "total")
      base = "tong" + (row.label && /^[ivx]+$/i.test(lastWord(row.label)) ? "_" + lastWord(row.label) : "");
    else if (row.level >= 0) {
      path.length = row.level;
      path[row.level] =
        row.level === 0
          ? row.number
              .replace(/^tiêu chí\s+/i, "")
              .replace(/\.$/, "")
              .toLowerCase()
          : row.number.replace(/\.$/, "").split(".").pop()!;
      base = path.filter(Boolean).join("_");
    } else base = `dong_${row.row + 1}`;
    row.code = uniqueName(variableKey(base) || `dong_${row.row + 1}`, taken);
    taken.add(row.code);
  });
  return rows;
}

/** Các dòng ngay dưới dòng i (sâu hơn một cấp, tới dòng cùng cấp hoặc cấp cao hơn). */
export function childrenOf(rows: SheetRow[], i: number): SheetRow[] {
  const level = rows[i].level;
  if (level < 0) return [];
  const out: SheetRow[] = [];
  for (let j = i + 1; j < rows.length && rows[j].level > level; j++) if (rows[j].level === level + 1) out.push(rows[j]);
  return out;
}

/** Các ô cần biến thành biến và trường của chúng, cho mọi cột điểm / ghi chú. */
export function sheetPlan(columns: SheetColumn[], rows: SheetRow[], opts: { required: boolean; used: Set<string> }) {
  const cells: CellSpec[] = [];
  const fields: FieldSchema[] = [];
  const taken = new Set(opts.used);
  const name = (base: string) => {
    const n = uniqueName(variableKey(base) || "o", taken);
    taken.add(n);
    return n;
  };
  const short = (row: SheetRow) => clean(`${row.number} ${row.label}`).slice(0, 80);
  for (const col of columns.filter((c) => c.role === "score" || c.role === "note")) {
    const names = new Map<number, string>(); // chỉ số dòng → tên trường trong cột này
    rows.forEach((row) => {
      if (row.kind !== "skip" && !(col.role === "note" && row.kind === "total"))
        names.set(row.row, name(`${col.code}_${row.code}`));
    });
    const pickChildren = new Set<number>();
    rows.forEach((row, i) => {
      if (row.kind === "pick") childrenOf(rows, i).forEach((c) => pickChildren.add(c.row));
    });
    rows.forEach((row, i) => {
      const key = names.get(row.row);
      if (!key) return;
      const label = `${short(row)} – ${col.header}`;
      cells.push({ row: row.row, gridStart: col.gridStart, key, label });
      if (col.role === "note") {
        fields.push({
          name: key,
          label,
          type: "text",
          confidence: 1,
          ...(col.fillStep ? { fillStep: col.fillStep } : {}),
        });
        return;
      }
      const of = (list: SheetRow[]) => list.map((r) => names.get(r.row)).filter((n): n is string => !!n);
      if (row.kind === "sum" || row.kind === "pick") {
        fields.push({
          name: key,
          label,
          type: "number",
          confidence: 1,
          compute: { op: row.kind, of: of(childrenOf(rows, i)) },
        });
      } else if (row.kind === "total") {
        // "Tổng … Tiêu chí I" → nhóm I; "Tổng điểm" → mọi nhóm cấp ngoài cùng
        const target = rows.find((g) => g.level === 0 && !!row.label && groupId(g.number) === lastWord(row.label));
        const groups = target ? [target] : rows.filter((g) => g.level === 0);
        const sources = of(groups.length ? groups : rows.filter((g) => g.kind === "score"));
        fields.push({
          name: key,
          label,
          type: "number",
          confidence: 1,
          compute: { op: "sum", of: sources.length ? sources : [] },
        });
      } else {
        const level = pickChildren.has(row.row); // a level of a "chọn 1 mức" group: exactly its points
        fields.push({
          name: key,
          label,
          type: "number",
          confidence: 1,
          preset: "score",
          min: level ? (row.max ?? 0) : 0,
          ...(row.max != null ? { max: row.max } : {}),
          required: opts.required && !level,
          ...(col.fillStep ? { fillStep: col.fillStep } : {}),
        });
      }
    });
  }
  // trường tự tính không có nguồn nào sẽ bị từ chối: bỏ nó và ô của nó
  const empty = new Set(fields.filter((f) => f.compute && !f.compute.of.length).map((f) => f.name));
  return { cells: cells.filter((c) => !empty.has(c.key)), fields: fields.filter((f) => !empty.has(f.name)) };
}
