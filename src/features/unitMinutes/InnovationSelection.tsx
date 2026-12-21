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
 * Thao tác trên danh sách sáng kiến. Bình thường chỉ có hai nút; bấm một nút để vào chế độ chọn (hiện ô chọn),
 * chọn bài (hoặc "Chọn tất cả" kết quả lọc) rồi xác nhận. Xuất Excel có thêm "Xuất tất cả" không cần chọn.
 */
export function InnovationSelectionBar({
  selection,
  total,
  fetchAll,
  fileName,
  departmentName,
}: {
  selection: ReturnType<typeof useInnovationSelection>;
  total: number;
  /** toàn bộ sáng kiến khớp bộ lọc hiện tại (mọi trang) */
  fetchAll: () => Promise<InnovationResponse[]>;
  fileName: string;
  departmentName?: string;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState<"all" | "excel" | null>(null);
  const { mode, picked, count } = selection;
  const run = async (kind: "all" | "excel", job: () => Promise<void>) => {
    setBusy(kind);
    try {
      await job();
    } catch (e) {
      toast.error(getErrorMessage(e, "Không thực hiện được"));
    } finally {
      setBusy(null);
    }
  };
  const excel = (rowsOf: () => Promise<InnovationResponse[]>) =>
    run("excel", async () => {
      const rows = await rowsOf();
      if (!rows.length) {
        toast.info("Không có sáng kiến để xuất");
        return;
      }
      await exportInnovationsExcel(rows, fileName);
      selection.stop();
    });
  const minutes = () => {
    const rounds = new Set(picked.map((r) => r.innovationRoundResponse?.id).filter(Boolean));
    if (rounds.size !== 1) {
      toast.error("Biên bản họp lập cho sáng kiến cùng một đợt. Hãy lọc theo đợt rồi chọn lại.");
      return;
    }
    const round = picked[0].innovationRoundResponse as { id: string; academicYear?: string };
    const units = new Set(picked.map((r) => r.departmentName).filter(Boolean));
    navigate("/innovations/unit-minutes/new", {
      state: {
        roundId: round.id,
        academicYear: round.academicYear,
        innovationIds: picked.map((r) => r.id),
        departmentName: units.size === 1 ? [...units][0] : departmentName,
      },
    });
  };

  if (!mode)
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="soft"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          disabled={!total}
          onClick={() => selection.start("minutes")}
        >
          <FileText className="h-3.5 w-3.5" />
          Biên bản họp (Mẫu 3)
        </Button>
        <Button
          type="button"
          variant="soft"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          disabled={!total}
          onClick={() => selection.start("excel")}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Xuất Excel
        </Button>
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-2 py-1 text-sm">
      <span className="px-1 font-medium text-[#21409A]">
        {count
          ? `Đã chọn ${count}`
          : mode === "minutes"
            ? "Chọn sáng kiến đưa vào biên bản"
            : "Chọn sáng kiến cần xuất"}
      </span>
      {count < total && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 text-xs"
          disabled={!!busy}
          onClick={() => void run("all", async () => selection.setMany(await fetchAll(), true))}
        >
          {busy === "all" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}Chọn tất cả {total}
        </Button>
      )}
      {mode === "minutes" ? (
        <Button type="button" size="sm" className="h-7 gap-1.5 text-xs" disabled={!count} onClick={minutes}>
          <FileText className="h-3.5 w-3.5" />
          Lập biên bản{count ? ` (${count})` : ""}
        </Button>
      ) : (
        <>
          <Button
            type="button"
            size="sm"
            className="h-7 gap-1.5 text-xs"
            disabled={!count || !!busy}
            onClick={() => void excel(async () => picked)}
          >
            {busy === "excel" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-3.5 w-3.5" />
            )}
            Xuất{count ? ` (${count})` : ""}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            disabled={!!busy}
            onClick={() => void excel(fetchAll)}
          >
            Xuất tất cả {total}
          </Button>
        </>
      )}
      <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={selection.stop}>
        <X className="h-3.5 w-3.5" />
        Hủy
      </Button>
    </div>
  );
}
