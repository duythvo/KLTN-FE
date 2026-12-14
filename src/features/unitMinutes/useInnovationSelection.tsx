import { useState } from "react";
import type { ColumnDef } from "@/components/common/DataTable";
import type { InnovationResponse } from "@/services/innovation.types";

/** Chọn nhiều sáng kiến trên danh sách (giữ khi đổi trang), dùng cho Mẫu 3 và xuất Excel. */
export function useInnovationSelection() {
  const [picked, setPicked] = useState<Map<string, InnovationResponse>>(new Map());
  const toggle = (row: InnovationResponse) => setPicked((m) => { const n = new Map(m); if (n.has(row.id)) n.delete(row.id); else n.set(row.id, row); return n; });
  const setMany = (rows: InnovationResponse[], on: boolean) => setPicked((m) => { const n = new Map(m); rows.forEach((r) => (on ? n.set(r.id, r) : n.delete(r.id))); return n; });
  const clear = () => setPicked(new Map());
  /** Cột ô chọn đặt đầu bảng: tiêu đề chọn / bỏ cả trang. */
  const column = (pageRows: InnovationResponse[]): ColumnDef<InnovationResponse> => {
    const all = pageRows.length > 0 && pageRows.every((r) => picked.has(r.id));
    return {
      header: <input type="checkbox" aria-label="Chọn cả trang" className="h-4 w-4 accent-[#21409A]" checked={all} onChange={() => setMany(pageRows, !all)} />,
      width: "w-10", align: "center",
      cell: (row) => <input type="checkbox" aria-label={`Chọn ${row.innovationName}`} className="h-4 w-4 accent-[#21409A]" checked={picked.has(row.id)}
        onChange={() => toggle(row)} onClick={(e) => e.stopPropagation()} />,
    };
  };
  return { picked: [...picked.values()], count: picked.size, column, setMany, clear };
}

