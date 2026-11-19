import { apiClient } from "@/lib/axios";
import * as XLSX from "xlsx";

/** One row of the staff member's own emulation history (stored on the server, prefills the dossier). */
export type HistoryKind = "RATING" | "TITLE" | "AWARD";
export interface HistoryItem { id?: string; kind: HistoryKind; academicYear: string; content: string; decisionNumber?: string | null }

export const HISTORY_SECTIONS: { kind: HistoryKind; title: string; contentLabel: string; suggestions: string[] }[] = [
  { kind: "RATING", title: "Kết quả đánh giá, xếp loại qua các năm", contentLabel: "Mức xếp loại",
    suggestions: ["Hoàn thành xuất sắc nhiệm vụ", "Hoàn thành tốt nhiệm vụ", "Hoàn thành nhiệm vụ", "Không hoàn thành nhiệm vụ"] },
  { kind: "TITLE", title: "Danh hiệu thi đua qua các năm", contentLabel: "Danh hiệu",
    suggestions: ["Lao động tiên tiến", "Chiến sĩ thi đua cơ sở", "Chiến sĩ thi đua cấp Bộ", "Chiến sĩ thi đua toàn quốc"] },
  { kind: "AWARD", title: "Hình thức khen thưởng qua các năm", contentLabel: "Hình thức khen thưởng",
    suggestions: ["Giấy khen của Hiệu trưởng", "Bằng khen của Bộ trưởng", "Bằng khen của Thủ tướng Chính phủ"] },
];

type Api<T> = { result: T };
export const historyApi = {
  mine: async () => (await apiClient.get<Api<HistoryItem[]>>("/api/ees/v1/my-history")).data.result,
  create: async (item: HistoryItem) => (await apiClient.post<Api<HistoryItem>>("/api/ees/v1/my-history", item)).data.result,
  update: async (id: string, item: HistoryItem) => (await apiClient.put<Api<HistoryItem>>(`/api/ees/v1/my-history/${id}`, item)).data.result,
  remove: (id: string) => apiClient.delete(`/api/ees/v1/my-history/${id}`),
  importRows: async (rows: HistoryItem[]) => (await apiClient.post<Api<HistoryItem[]>>("/api/ees/v1/my-history/import", rows)).data.result,
};

/** History rows in the {year, content, decision} shape of the dossier's three CSTĐCS tables. */
export function toDossierTables(items: HistoryItem[]) {
  const pick = (kind: HistoryKind) => items.filter(i => i.kind === kind)
    .sort((a, b) => a.academicYear.localeCompare(b.academicYear))
    .map(i => ({ year: i.academicYear, content: i.content, decision: i.decisionNumber ?? "" }));
  return { ratingsHistory: pick("RATING"), titlesHistory: pick("TITLE"), awardsHistory: pick("AWARD") };
}

// ── Excel template / import ──────────────────────────────────────────────────
const KIND_LABEL: Record<HistoryKind, string> = { RATING: "Xếp loại", TITLE: "Danh hiệu", AWARD: "Khen thưởng" };
const HEADER = ["Loại (Xếp loại / Danh hiệu / Khen thưởng)", "Năm học (vd 2024-2025)", "Nội dung", "Số quyết định"];

export function downloadHistoryTemplate(current: HistoryItem[]) {
  const rows = current.length
    ? current.map(i => [KIND_LABEL[i.kind], i.academicYear, i.content, i.decisionNumber ?? ""])
    : [["Xếp loại", "2023-2024", "Hoàn thành tốt nhiệm vụ", "123/QĐ-ĐHCN"], ["Danh hiệu", "2023-2024", "Lao động tiên tiến", "456/QĐ-ĐHCN"],
       ["Khen thưởng", "2023-2024", "Giấy khen của Hiệu trưởng", "789/QĐ-ĐHCN"]];
  const sheet = XLSX.utils.aoa_to_sheet([HEADER, ...rows]);
  sheet["!cols"] = [{ wch: 36 }, { wch: 22 }, { wch: 40 }, { wch: 22 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "LichSuThiDua");
  XLSX.writeFile(book, "Lich_su_thi_dua.xlsx");
}

/** Reads the template back; throws with the line number when a row has an unknown type. */
export async function readHistoryFile(file: File): Promise<HistoryItem[]> {
  const book = XLSX.read(await file.arrayBuffer());
  const rows = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[book.SheetNames[0]], { header: 1, blankrows: false, raw: false });
  const byLabel = Object.fromEntries(Object.entries(KIND_LABEL).map(([k, v]) => [v.toLowerCase(), k as HistoryKind]));
  return rows.slice(1).filter(r => r.some(c => String(c ?? "").trim())).map((r, i) => {
    const label = String(r[0] ?? "").trim().toLowerCase();
    const kind = byLabel[label] ?? (["RATING", "TITLE", "AWARD"].includes(label.toUpperCase()) ? label.toUpperCase() as HistoryKind : undefined);
    if (!kind) throw new Error(`Dòng ${i + 2}: loại "${r[0] ?? ""}" không hợp lệ (Xếp loại / Danh hiệu / Khen thưởng).`);
    return { kind, academicYear: String(r[1] ?? "").trim(), content: String(r[2] ?? "").trim(), decisionNumber: String(r[3] ?? "").trim() || null };
  });
}
