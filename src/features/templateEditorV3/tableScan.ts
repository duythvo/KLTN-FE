import type { V3ColumnSpec, V3TableAnalysis, V3TableCell } from "./api";
import { FIELD_NAME, uniqueName } from "@/lib/variableNames";
/** parked: các ô chọn nằm ngoài khoảng hiện tại, rowOffset = dòng tuyệt đối trong bảng, khôi phục khi khoảng lại bao gồm chúng. */
export interface TableEdit {
  key: string;
  templateRow?: number;
  templateRowCount?: number;
  columns: V3ColumnSpec[];
  parked?: V3ColumnSpec[];
}
/** Cấu hình quét của từng bảng (theo chỉ số bảng). */
export type TableEdits = Record<number, TableEdit>;

/** Lỗi của khoảng dòng mẫu đang chọn khi quét bảng (undefined nếu hợp lệ). */
export function tableRangeError(table: V3TableAnalysis, edit: TableEdit): string | undefined {
  const start = edit.templateRow ?? table.templateRow ?? table.headerRows,
    count = edit.templateRowCount ?? 1;
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(count) ||
    start < 0 ||
    count < 1 ||
    count > 100 ||
    start + count > table.rowCount + (table.templateRow === null ? 1 : 0)
  )
    return "Phạm vi cụm nằm ngoài bảng hoặc vượt quá 100 hàng.";
  const cells = table.cells ?? [];
  if (cells.some((c) => c.row >= start && c.row < start + count && c.nested))
    return "Chưa hỗ trợ cụm có bảng lồng trong ô.";
  if (
    cells.some(
      (c) => c.row >= start && c.row < start + count && c.continuation && (c.originRow === null || c.originRow < start),
    )
  )
    return "Hàng bắt đầu cắt ngang ô gộp dọc.";
  if (
    cells.some((c) => !c.continuation && c.row >= start && c.row < start + count && c.row + c.rowSpan > start + count)
  )
    return "Cần chọn đủ cụm hàng để giữ ô gộp dọc.";
  if (
    table.scanned &&
    table.templateRow !== null &&
    (start > table.templateRow || start + count < table.templateRow + (table.templateRowCount ?? 1))
  )
    return "Cụm mới cần chứa toàn bộ cụm đã quét. Dùng lại Word gốc nếu muốn thu nhỏ cụm.";
}

/** Lỗi của cấu hình quét bảng (khoảng dòng, ô chọn, tên bảng). */
export function tableEditError(table: V3TableAnalysis, edit: TableEdit): string | undefined {
  const range = tableRangeError(table, edit);
  if (range) return range;
  if (!edit.columns.length) return "Chọn ít nhất một ô tạo biến.";
  if (!FIELD_NAME.test(edit.key) || edit.columns.some((c) => !FIELD_NAME.test(c.key)))
    return "Mã bảng hoặc biến không hợp lệ.";
  if (new Set(edit.columns.map((c) => c.key)).size !== edit.columns.length) return "Mã biến bị trùng.";
  const count = edit.templateRowCount ?? 1,
    start = edit.templateRow ?? table.templateRow ?? table.headerRows;
  const targets = new Set<string>();
  for (const column of edit.columns) {
    const offset = column.rowOffset ?? 0;
    if (!Number.isInteger(offset) || offset < 0 || offset >= count) return "Vị trí biến nằm ngoài cụm.";
    const coordinate = `${offset}.${column.gridStart}`;
    if (targets.has(coordinate)) return "Một ô chỉ có một biến.";
    targets.add(coordinate);
    if (
      table.cells?.length &&
      start < table.rowCount &&
      !table.cells.some(
        (c) => c.row === start + offset && c.gridStart === column.gridStart && !c.continuation && !c.nested,
      )
    )
      return "Chỉ đặt biến tại ô đầu của vùng gộp.";
  }
}

/** Cột biến cho một ô được chọn (tên không trùng với các cột đã có). */
export function cellColumn(cell: V3TableCell, start: number, columns: V3ColumnSpec[]): V3ColumnSpec {
  return {
    gridStart: cell.gridStart,
    rowOffset: cell.row - start,
    key: uniqueName(cell.variableKey ?? cell.key, new Set(columns.map((c) => c.key))),
    label: cell.label || `Ô hàng ${cell.row + 1}, cột ${cell.gridStart + 1}`,
  };
}

/** Đổi khoảng dòng mẫu mà vẫn giữ các ô đã chọn (tính theo dòng tuyệt đối). */
export function resizeTableEdit(table: V3TableAnalysis, edit: TableEdit, start: number, count: number): TableEdit {
  const previousStart = edit.templateRow ?? table.templateRow ?? table.headerRows;
  // mọi ô chọn tính theo dòng tuyệt đối, nên gõ một khoảng trung gian ("1" trước "12") không làm mất hay lệch biến nào
  const all = [
    ...edit.columns.map((c) => ({ ...c, rowOffset: previousStart + (c.rowOffset ?? 0) })),
    ...(edit.parked ?? []),
  ];
  const inside = (c: V3ColumnSpec) => (c.rowOffset ?? 0) >= start && (c.rowOffset ?? 0) < start + count;
  const columns: V3ColumnSpec[] = all.filter(inside).map((c) => ({ ...c, rowOffset: (c.rowOffset ?? 0) - start }));
  for (const cell of table.cells ?? []) {
    if (cell.row < start || cell.row >= start + count || cell.continuation || cell.nested || !cell.suggested) continue;
    const row = cell.row - start;
    if (previousStart <= cell.row && cell.row < previousStart + (edit.templateRowCount ?? 1)) continue;
    if (!columns.some((c) => (c.rowOffset ?? 0) === row && c.gridStart === cell.gridStart))
      columns.push(cellColumn(cell, start, [...columns, ...all]));
  }
  return { ...edit, templateRow: start, templateRowCount: count, columns, parked: all.filter((c) => !inside(c)) };
}
