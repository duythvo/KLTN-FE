import { useState } from "react";
import type { ColumnDef } from "@/components/common/DataTable";
import type { InnovationResponse } from "@/services/innovation.types";

/** Chế độ chọn sáng kiến: xuất Excel hoặc lập biên bản. */
export type SelectionMode = "excel" | "minutes";

/**
 * Chọn nhiều sáng kiến trên danh sách (giữ khi đổi trang). Ô chọn chỉ hiện khi đang ở chế độ chọn
 * (bấm "Xuất Excel" hoặc "Biên bản họp (Mẫu 3)").
 */
export function useInnovationSelection() {
  const [mode, setMode] = useState<SelectionMode | null>(null);
  const [picked, setPicked] = useState<Map<string, InnovationResponse>>(new Map());
  const toggle = (row: InnovationResponse) =>
    setPicked((m) => {
      const n = new Map(m);
      if (n.has(row.id)) n.delete(row.id);
      else n.set(row.id, row);
      return n;
    });
  const setMany = (rows: InnovationResponse[], on: boolean) =>
    setPicked((m) => {
      const n = new Map(m);
      rows.forEach((r) => (on ? n.set(r.id, r) : n.delete(r.id)));
      return n;
    });
  const clear = () => setPicked(new Map());
  const start = (next: SelectionMode) => {
    setMode(next);
    clear();
  };
  const stop = () => {
    setMode(null);
    clear();
  };
  const column = (pageRows: InnovationResponse[]): ColumnDef<InnovationResponse> => {
    const all = pageRows.length > 0 && pageRows.every((r) => picked.has(r.id));
    return {
      header: (
        <input
          type="checkbox"
          aria-label="Chọn cả trang"
          className="h-4 w-4 accent-[#21409A]"
          checked={all}
          onChange={() => setMany(pageRows, !all)}
        />
      ),
      width: "w-10",
      align: "center",
      cell: (row) => (
        <input
          type="checkbox"
          aria-label={`Chọn ${row.innovationName}`}
          className="h-4 w-4 accent-[#21409A]"
          checked={picked.has(row.id)}
          onChange={() => toggle(row)}
          onClick={(e) => e.stopPropagation()}
        />
      ),
    };
  };
  /** Cột của bảng: thêm cột ô chọn ở đầu khi đang chọn. */
  const columns = (pageRows: InnovationResponse[], base: ColumnDef<InnovationResponse>[]) =>
    mode ? [column(pageRows), ...base] : base;
  /** Đang chọn: bấm dòng thì chọn / bỏ chọn thay vì mở chi tiết. */
  const rowClick = (open: (row: InnovationResponse) => void) => (row: InnovationResponse) =>
    mode ? toggle(row) : open(row);
  return { mode, picked: [...picked.values()], count: picked.size, columns, rowClick, setMany, clear, start, stop };
}
