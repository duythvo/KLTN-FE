import { apiClient } from "@/lib/axios";

/**
 * Lịch sử thi đua của cán bộ (lưu trên server, điền sẵn 3 bảng lịch sử của Báo cáo thành tích CSTĐCS — mẫu số 6).
 * Dòng tự khai được lưu ngay ở trạng thái PENDING; lãnh đạo đơn vị xác thực (VERIFIED) hoặc từ chối (REJECTED).
 */
export type HistoryKind = "RATING" | "TITLE" | "AWARD";
export type HistoryStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type HistorySource = "SELF_DECLARED" | "TCHC_IMPORT" | "SYSTEM";
export interface HistoryItem {
  id?: string;
  kind: HistoryKind;
  academicYear: string;
  /** Mã chuẩn do server gán khi nội dung trùng nhãn chuẩn; OTHER = nội dung tự do. */
  code?: string | null;
  content: string;
  decisionNumber?: string | null;
  /** yyyy-MM-dd */
  decisionDate?: string | null;
  issuingAuthority?: string | null;
  // chỉ đọc
  source?: HistorySource;
  status?: HistoryStatus;
  reviewNote?: string | null;
}

export const HISTORY_STATUS_LABEL: Record<HistoryStatus, string> = {
  PENDING: "Chờ đơn vị xác thực",
  VERIFIED: "Đã xác thực",
  REJECTED: "Bị từ chối",
};

/** Gợi ý trùng đúng nhãn chuẩn của server (AchievementCode) để dòng được gán mã chuẩn. */
export const HISTORY_SECTIONS: { kind: HistoryKind; title: string; contentLabel: string; suggestions: string[] }[] = [
  { kind: "RATING", title: "Kết quả đánh giá, xếp loại qua các năm", contentLabel: "Mức xếp loại",
    suggestions: ["Hoàn thành xuất sắc nhiệm vụ", "Hoàn thành tốt nhiệm vụ", "Hoàn thành nhiệm vụ", "Không hoàn thành nhiệm vụ"] },
  { kind: "TITLE", title: "Danh hiệu thi đua qua các năm", contentLabel: "Danh hiệu",
    suggestions: ["Lao động tiên tiến", "Chiến sĩ thi đua cơ sở", "Chiến sĩ thi đua Bộ Công Thương", "Chiến sĩ thi đua toàn quốc"] },
  { kind: "AWARD", title: "Hình thức khen thưởng qua các năm", contentLabel: "Hình thức khen thưởng",
    suggestions: ["Giấy khen của Hiệu trưởng", "Bằng khen của Bộ trưởng Bộ Công Thương", "Bằng khen của Thủ tướng Chính phủ",
      "Huân chương Lao động", "Kỷ niệm chương"] },
];

type Api<T> = { result: T };
export const historyApi = {
  mine: async () => (await apiClient.get<Api<HistoryItem[]>>("/api/ees/v1/my-history")).data.result,
  create: async (item: HistoryItem) => (await apiClient.post<Api<HistoryItem>>("/api/ees/v1/my-history", item)).data.result,
  update: async (id: string, item: HistoryItem) => (await apiClient.put<Api<HistoryItem>>(`/api/ees/v1/my-history/${id}`, item)).data.result,
  remove: (id: string) => apiClient.delete(`/api/ees/v1/my-history/${id}`),
  importRows: async (rows: HistoryItem[]) => (await apiClient.post<Api<HistoryItem[]>>("/api/ees/v1/my-history/import", rows)).data.result,
};

/** Dòng lịch sử kèm thông tin chủ sở hữu (danh sách duyệt của lãnh đạo đơn vị). */
export interface ReviewHistoryItem extends HistoryItem { userId?: string; ownerName?: string | null }

/** Gợi ý cho lịch sử tập thể (trùng nhãn chuẩn của server cho đối tượng đơn vị). */
export const UNIT_HISTORY_SECTIONS: typeof HISTORY_SECTIONS = [
  { kind: "RATING", title: "Mức độ hoàn thành nhiệm vụ của đơn vị qua các năm", contentLabel: "Mức xếp loại",
    suggestions: ["Hoàn thành xuất sắc nhiệm vụ", "Hoàn thành tốt nhiệm vụ", "Hoàn thành nhiệm vụ", "Không hoàn thành nhiệm vụ"] },
  { kind: "TITLE", title: "Danh hiệu thi đua tập thể qua các năm", contentLabel: "Danh hiệu",
    suggestions: ["Tập thể Lao động tiên tiến", "Tập thể Lao động xuất sắc"] },
  { kind: "AWARD", title: "Hình thức khen thưởng tập thể qua các năm", contentLabel: "Hình thức khen thưởng",
    suggestions: ["Giấy khen của Hiệu trưởng", "Bằng khen của Bộ trưởng Bộ Công Thương", "Bằng khen của Thủ tướng Chính phủ", "Huân chương Lao động"] },
];

const REVIEW = "/api/ees/v1/achievement-history";
export const achievementApi = {
  /** Lịch sử cá nhân của cán bộ trong đơn vị theo trạng thái (lãnh đạo đơn vị; quản trị / TC-HC truyền departmentId). */
  forReview: async (status: HistoryStatus, departmentId?: string) =>
    (await apiClient.get<Api<ReviewHistoryItem[]>>(`${REVIEW}/review`, { params: { status, departmentId } })).data.result,
  verify: async (id: string) => (await apiClient.put<Api<HistoryItem>>(`${REVIEW}/${id}/verify`)).data.result,
  reject: async (id: string, note: string) => (await apiClient.put<Api<HistoryItem>>(`${REVIEW}/${id}/reject`, { note })).data.result,
  unitHistory: async (departmentId: string) =>
    (await apiClient.get<Api<HistoryItem[]>>(`${REVIEW}/units/${departmentId}`)).data.result,
  createUnit: async (departmentId: string, item: HistoryItem) =>
    (await apiClient.post<Api<HistoryItem>>(`${REVIEW}/units/${departmentId}`, item)).data.result,
  updateUnit: async (departmentId: string, id: string, item: HistoryItem) =>
    (await apiClient.put<Api<HistoryItem>>(`${REVIEW}/units/${departmentId}/${id}`, item)).data.result,
  removeUnit: (departmentId: string, id: string) => apiClient.delete(`${REVIEW}/units/${departmentId}/${id}`),
};

/** yyyy-MM-dd → dd/MM/yyyy */
export function formatDecisionDate(iso?: string | null) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

/** Cột "Số, ngày, tháng, năm của quyết định; cơ quan ban hành" của mẫu số 6. */
export function decisionText(i: HistoryItem) {
  const parts = [
    i.decisionNumber ? `Số ${i.decisionNumber}` : "",
    i.decisionDate ? `ngày ${formatDecisionDate(i.decisionDate)}` : "",
  ].filter(Boolean).join(", ");
  return [parts, i.issuingAuthority ?? ""].filter(Boolean).join(" của ");
}

/** Năm học liền trước: "2026-2027" → "2025-2026". */
export function previousAcademicYear(academicYear?: string | null) {
  const start = Number((academicYear ?? "").slice(0, 4));
  return Number.isFinite(start) && start > 0 ? `${start - 1}-${start}` : "";
}

/**
 * Bảng lịch sử của Mẫu 6 dạng {year, content, decision}: chỉ dòng đã được Phòng TC-HC xác thực (quyết định 2026-11-21).
 * Mục II.3 chỉ lấy xếp loại của 01 năm học liền trước năm đề nghị (ghi chú của mẫu số 6).
 */
export function toDossierTables(items: HistoryItem[], academicYear?: string | null) {
  const pick = (kind: HistoryKind) => items.filter(i => i.kind === kind && i.status === "VERIFIED")
    .sort((a, b) => a.academicYear.localeCompare(b.academicYear))
    .map(i => ({ year: i.academicYear, content: i.content, decision: decisionText(i) }));
  const prevYear = previousAcademicYear(academicYear);
  return {
    ratingsHistory: pick("RATING").filter(r => r.year === prevYear).slice(-1),
    titlesHistory: pick("TITLE"),
    awardsHistory: pick("AWARD"),
  };
}

// ── Excel template / import ──────────────────────────────────────────────────
const KIND_LABEL: Record<HistoryKind, string> = { RATING: "Xếp loại", TITLE: "Danh hiệu", AWARD: "Khen thưởng" };
const HEADER = ["Loại (Xếp loại / Danh hiệu / Khen thưởng)", "Năm học (vd 2024-2025)", "Nội dung", "Số quyết định",
  "Ngày quyết định (dd/mm/yyyy)", "Cơ quan ban hành"];

export async function downloadHistoryTemplate(current: HistoryItem[]) {
  const XLSX = await import("xlsx");
  const rows = current.length
    ? current.map(i => [KIND_LABEL[i.kind], i.academicYear, i.content, i.decisionNumber ?? "", formatDecisionDate(i.decisionDate), i.issuingAuthority ?? ""])
    : [["Xếp loại", "2023-2024", "Hoàn thành tốt nhiệm vụ", "123/QĐ-ĐHCN", "12/08/2024", "Trường Đại học Công nghiệp TP.HCM"],
       ["Danh hiệu", "2023-2024", "Lao động tiên tiến", "456/QĐ-ĐHCN", "23/08/2024", "Trường Đại học Công nghiệp TP.HCM"],
       ["Khen thưởng", "2023-2024", "Giấy khen của Hiệu trưởng", "789/QĐ-ĐHCN", "26/08/2024", "Trường Đại học Công nghiệp TP.HCM"]];
  const sheet = XLSX.utils.aoa_to_sheet([HEADER, ...rows]);
  sheet["!cols"] = [{ wch: 36 }, { wch: 22 }, { wch: 40 }, { wch: 22 }, { wch: 26 }, { wch: 36 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "LichSuThiDua");
  XLSX.writeFile(book, "Lich_su_thi_dua.xlsx");
}

/** dd/mm/yyyy hoặc yyyy-mm-dd → yyyy-mm-dd; rỗng → null; sai định dạng → throw. */
function parseDate(value: unknown, line: number): string | null {
  const s = String(value ?? "").trim();
  if (!s) return null;
  const vn = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (vn) return `${vn[3]}-${vn[2].padStart(2, "0")}-${vn[1].padStart(2, "0")}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  throw new Error(`Dòng ${line}: ngày quyết định "${s}" phải có dạng dd/mm/yyyy.`);
}

/** Đọc lại tệp mẫu; báo lỗi kèm số dòng khi loại hoặc ngày không hợp lệ. */
export async function readHistoryFile(file: File): Promise<HistoryItem[]> {
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer());
  const rows = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[book.SheetNames[0]], { header: 1, blankrows: false, raw: false });
  const byLabel = Object.fromEntries(Object.entries(KIND_LABEL).map(([k, v]) => [v.toLowerCase(), k as HistoryKind]));
  return rows.slice(1).filter(r => r.some(c => String(c ?? "").trim())).map((r, i) => {
    const label = String(r[0] ?? "").trim().toLowerCase();
    const kind = byLabel[label] ?? (["RATING", "TITLE", "AWARD"].includes(label.toUpperCase()) ? label.toUpperCase() as HistoryKind : undefined);
    if (!kind) throw new Error(`Dòng ${i + 2}: loại "${r[0] ?? ""}" không hợp lệ (Xếp loại / Danh hiệu / Khen thưởng).`);
    return {
      kind, academicYear: String(r[1] ?? "").trim(), content: String(r[2] ?? "").trim(),
      decisionNumber: String(r[3] ?? "").trim() || null,
      decisionDate: parseDate(r[4], i + 2),
      issuingAuthority: String(r[5] ?? "").trim() || null,
    };
  });
}
