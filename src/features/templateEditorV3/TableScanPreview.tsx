import type { V3TableAnalysis } from "./api";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { cellColumn, type TableEdit } from "./tableScan";

/** Xem trước bảng khi quét: chọn ô nào thành biến. */
export function TableScanPreview({
  table,
  edit,
  onChange,
}: {
  table: V3TableAnalysis;
  edit: TableEdit;
  onChange: (patch: Partial<TableEdit>) => void;
}) {
  const start = edit.templateRow ?? table.templateRow ?? table.headerRows,
    end = start + (edit.templateRowCount ?? 1);
  const cells =
    table.templateRow === null
      ? [
          ...(table.cells ?? []),
          ...table.columns.map((column) => ({
            row: table.rowCount,
            gridStart: column.gridStart,
            gridSpan: column.gridSpan,
            rowSpan: 1,
            continuation: false,
            originRow: null,
            text: "",
            label: column.label,
            key: column.key,
            variableKey: null,
            suggested: true,
            nested: false,
          })),
        ]
      : (table.cells ?? []);
  const rows = table.rowCount + (table.templateRow === null ? 1 : 0);
  return (
    <div className="max-h-96 overflow-auto rounded border border-slate-200" data-table-scan-preview>
      <Table
        containerClassName="overflow-visible"
        className="border-collapse text-sm"
        style={{ minWidth: Math.max(320, table.gridColumns * 150) }}
        aria-label={`Xem trước bảng ${table.index + 1}`}
      >
        <TableBody>
          {Array.from({ length: rows }, (_, row) => (
            <TableRow key={row} className="hover:bg-transparent">
              <TableCell className="w-10 border bg-slate-50 p-2 align-top text-slate-500">{row + 1}</TableCell>
              {cells
                .filter((cell) => cell.row === row && !cell.continuation)
                .map((cell) => {
                  const offset = row - start,
                    selected = edit.columns.find(
                      (c) => (c.rowOffset ?? 0) === offset && c.gridStart === cell.gridStart,
                    );
                  const active = row >= start && row < end;
                  const patch = (next: Partial<NonNullable<typeof selected>>) =>
                    onChange({ columns: edit.columns.map((c) => (c === selected ? { ...c, ...next } : c)) });
                  return (
                    <TableCell
                      key={cell.gridStart}
                      rowSpan={cell.rowSpan}
                      colSpan={cell.gridSpan}
                      className={`border p-2 align-top ${active ? (selected ? "bg-blue-50" : "bg-white") : "bg-slate-50 text-slate-500"}`}
                    >
                      <p className="mb-2 whitespace-pre-wrap break-words">{cell.text || cell.label || "Ô trống"}</p>
                      {active && (
                        <select
                          className="w-full rounded border border-slate-300 bg-white p-1.5 text-sm"
                          aria-label={`Cách điền ô hàng ${row + 1} cột ${cell.gridStart + 1}`}
                          disabled={cell.nested}
                          value={selected ? "variable" : "static"}
                          onChange={(e) =>
                            onChange({
                              columns:
                                e.target.value === "static"
                                  ? edit.columns.filter((c) => c !== selected)
                                  : [...edit.columns, cellColumn(cell, start, edit.columns)],
                            })
                          }
                        >
                          <option value="static">Giữ nguyên</option>
                          <option value="variable">Tạo biến</option>
                        </select>
                      )}
                      {active && selected && (
                        <div className="mt-2 space-y-2">
                          <label className="block text-sm">
                            Nhãn
                            <input
                              aria-label={`Nhãn biến ô hàng ${row + 1} cột ${cell.gridStart + 1}`}
                              className="mt-1 w-full rounded border border-slate-300 bg-white p-1.5"
                              value={selected.label}
                              onChange={(e) => patch({ label: e.target.value })}
                            />
                          </label>
                          <label className="block text-sm">
                            Mã biến
                            <input
                              aria-label={`Mã biến ô hàng ${row + 1} cột ${cell.gridStart + 1}`}
                              className="mt-1 w-full rounded border border-slate-300 bg-white p-1.5 font-mono"
                              value={selected.key}
                              onChange={(e) => patch({ key: e.target.value.trim() })}
                            />
                          </label>
                        </div>
                      )}
                    </TableCell>
                  );
                })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
