import type { InnovationResponse } from "@/services/innovation.types";
import { INNOVATION_STATUS_CONFIG } from "@/features/innovations/status";

const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "");

/** Xuất các thông tin chính của danh sách sáng kiến ra Excel (một dòng một sáng kiến). */
export async function exportInnovationsExcel(rows: InnovationResponse[], fileName: string) {
  const XLSX = await import("xlsx");
  const header = [
    "STT",
    "Tên sáng kiến",
    "Tác giả chính",
    "Đơn vị",
    "Đồng tác giả",
    "Số tác giả",
    "Đợt",
    "Năm học",
    "Loại",
    "Trạng thái",
    "Ngày tạo",
    "Số QĐ công bố",
    "Ngày QĐ công bố",
  ];
  const data = rows.map((r, i) => {
    const co = r.coInnovations ?? [];
    const round = r.innovationRoundResponse as { name?: string; academicYear?: string } | undefined;
    return [
      i + 1,
      r.innovationName,
      r.authorName ?? "",
      r.departmentName ?? "",
      co
        .map((c) =>
          c.coInnovatorDepartmentName
            ? `${c.coInnovatorFullName} (${c.coInnovatorDepartmentName})`
            : c.coInnovatorFullName,
        )
        .join("; "),
      1 + co.length,
      round?.name ?? "",
      round?.academicYear ?? "",
      r.isScore === false ? "Không chấm điểm" : "Có chấm điểm",
      INNOVATION_STATUS_CONFIG[r.status as keyof typeof INNOVATION_STATUS_CONFIG]?.label ?? r.status,
      day(r.createdAt),
      r.recognitionDecisionNumber ?? "",
      day(r.recognitionIssuedDate),
    ];
  });
  const sheet = XLSX.utils.aoa_to_sheet([header, ...data]);
  sheet["!cols"] = [6, 50, 24, 28, 40, 9, 30, 11, 16, 20, 12, 18, 16].map((wch) => ({ wch }));
  sheet["!autofilter"] = {
    ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: data.length, c: header.length - 1 } }),
  };
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Sang kien");
  XLSX.writeFile(book, fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`);
}
