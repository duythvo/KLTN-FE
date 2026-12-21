import { apiClient } from "@/lib/axios";
import type { PageResponse } from "@/services/innovation.types";

/** Một biên bản họp đơn vị (Mẫu 3). */
export interface UnitMinutes {
  id: string;
  templateId: string;
  roundId?: string;
  roundName?: string;
  departmentName?: string;
  innovationCount: number;
  generatedBy?: string;
  createdAt: string;
  fileName?: string;
}

/** Mẫu 3 — biên bản họp đơn vị: Khoa lập cho khoa mình, Phòng QLKH cho mọi khoa. */
export const unitMinutesApi = {
  /** id biểu mẫu Mẫu 3 của đợt (chưa có thì lấy từ thư viện vào đợt). */
  template: async (roundId: string) =>
    (await apiClient.post<{ result: string }>("/api/unit-minutes/template", null, { params: { roundId } })).data.result,
  list: async (roundId?: string, q?: string, page = 0, size = 10): Promise<PageResponse<UnitMinutes>> =>
    (
      await apiClient.get<{ result: PageResponse<UnitMinutes> }>("/api/unit-minutes", {
        params: { roundId, q: q || undefined, page, size },
      })
    ).data.result ?? {
      content: [],
      pageNumber: 0,
      pageSize: 10,
      totalElements: 0,
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    },
};

/** Tải file đã tạo (docx / pdf) về dạng Blob. */
export async function documentBlob(id: string, format: "docx" | "pdf") {
  const res = await apiClient.get<Blob>(`/api/documents/${id}/download`, { params: { format }, responseType: "blob" });
  return new Blob([res.data], { type: format === "pdf" ? "application/pdf" : res.data.type });
}
