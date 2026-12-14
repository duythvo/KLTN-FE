import { apiClient } from "@/lib/axios";

export interface UnitMinutes {
  id: string; templateId: string; roundId?: string; roundName?: string; departmentName?: string;
  innovationCount: number; generatedBy?: string; createdAt: string; fileName?: string;
}

/** Mẫu 3 — biên bản họp đơn vị: Khoa lập cho khoa mình, Phòng QLKH cho mọi khoa. */
export const unitMinutesApi = {
  /** id biểu mẫu Mẫu 3 của đợt (chưa có thì lấy từ thư viện vào đợt). */
  template: async (roundId: string) =>
    (await apiClient.post<{ result: string }>("/api/unit-minutes/template", null, { params: { roundId } })).data.result,
  list: async (roundId?: string) =>
    (await apiClient.get<{ result: UnitMinutes[] }>("/api/unit-minutes", { params: { roundId } })).data.result ?? [],
};

/** Tải file đã tạo (docx / pdf) về dạng Blob. */
export async function documentBlob(id: string, format: "docx" | "pdf") {
  const res = await apiClient.get<Blob>(`/api/documents/${id}/download`, { params: { format }, responseType: "blob" });
  return new Blob([res.data], { type: format === "pdf" ? "application/pdf" : res.data.type });
}
