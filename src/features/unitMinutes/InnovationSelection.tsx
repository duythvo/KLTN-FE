import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FileSpreadsheet, FileText, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { InnovationResponse } from "@/services/innovation.types";
import { getErrorMessage } from "@/lib/utils";
import { exportInnovationsExcel } from "./exportExcel";
import type { useInnovationSelection } from "./useInnovationSelection";

/**
 * Thanh thao tác trên danh sách: chọn tất cả kết quả lọc, lập biên bản họp đơn vị (Mẫu 3) từ các sáng kiến đã chọn,
 * xuất Excel (đã chọn, hoặc toàn bộ kết quả lọc khi chưa chọn bài nào).
 */
export function InnovationSelectionBar({ selection, total, fetchAll, fileName, departmentName }: {
  selection: ReturnType<typeof useInnovationSelection>; total: number;
  /** toàn bộ sáng kiến khớp bộ lọc hiện tại (mọi trang) */
  fetchAll: () => Promise<InnovationResponse[]>;
  fileName: string; departmentName?: string;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState<"all" | "excel" | null>(null);
  const { picked, count } = selection;
  const run = async (kind: "all" | "excel", job: () => Promise<void>) => {
    setBusy(kind);
    try { await job(); } catch (e) { toast.error(getErrorMessage(e, "Không thực hiện được")); } finally { setBusy(null); }
  };
  const selectAll = () => run("all", async () => selection.setMany(await fetchAll(), true));
  const excel = () => run("excel", async () => {
    const rows = count ? picked : await fetchAll();
    if (!rows.length) { toast.info("Không có sáng kiến để xuất"); return; }
    await exportInnovationsExcel(rows, fileName);
  });
  const minutes = () => {
    const rounds = new Set(picked.map((r) => r.innovationRoundResponse?.id).filter(Boolean));
    if (rounds.size !== 1) { toast.error("Biên bản họp lập cho sáng kiến cùng một đợt. Hãy lọc theo đợt rồi chọn lại."); return; }
    const round = picked[0].innovationRoundResponse as { id: string; academicYear?: string };
    const units = new Set(picked.map((r) => r.departmentName).filter(Boolean));
    navigate("/innovations/unit-minutes/new", { state: {
      roundId: round.id, academicYear: round.academicYear, innovationIds: picked.map((r) => r.id),
      departmentName: units.size === 1 ? [...units][0] : departmentName,
    } });
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {count > 0 && <>
        <span className="font-medium text-[#21409A]">Đã chọn {count}</span>
        {count < total && <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" disabled={!!busy} onClick={() => void selectAll()}>
          {busy === "all" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}Chọn tất cả {total}
        </Button>}
        <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 text-xs" onClick={selection.clear}><X className="h-3.5 w-3.5" />Bỏ chọn</Button>
        <Button type="button" size="sm" className="h-8 gap-1.5 text-xs" onClick={minutes}><FileText className="h-3.5 w-3.5" />Biên bản họp (Mẫu 3)</Button>
      </>}
      <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs" disabled={!!busy || (!count && !total)} onClick={() => void excel()}
        title={count ? "Xuất các sáng kiến đã chọn" : "Xuất toàn bộ kết quả lọc"}>
        {busy === "excel" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}Xuất Excel
      </Button>
    </div>
  );
}
