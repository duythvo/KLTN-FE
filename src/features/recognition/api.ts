import { apiClient } from "@/lib/axios";

export interface PendingRecognition {
  innovationId: string; innovationName: string; authorName?: string; departmentName?: string; roundId: string; roundName: string;
}
export interface RecognitionDecision {
  id: string; roundId: string; roundName: string; decisionNumber: string; issuedDate: string; fileName: string;
  createdBy?: string; createdAt: string;
  innovations: { innovationId: string; innovationName: string; authorName?: string; departmentName?: string }[];
}
export interface PublishRequest { roundId: string; decisionNumber: string; issuedDate: string; innovationIds: string[]; file: File }

/** Quyết định công bố: QLKH chọn sáng kiến Trường đã duyệt, nhập số quyết định + ngày ký + PDF thì mới công nhận. */
export const recognitionApi = {
  pending: async (roundId?: string, q?: string) =>
    (await apiClient.get<{ result: PendingRecognition[] }>("/api/recognition-decisions/pending", { params: { roundId, q: q || undefined } })).data.result ?? [],
  list: async (roundId?: string, q?: string) =>
    (await apiClient.get<{ result: RecognitionDecision[] }>("/api/recognition-decisions", { params: { roundId, q: q || undefined } })).data.result ?? [],
  publish: async (req: PublishRequest) => {
    const body = new FormData();
    body.append("roundId", req.roundId);
    body.append("decisionNumber", req.decisionNumber);
    body.append("issuedDate", req.issuedDate);
    req.innovationIds.forEach((id) => body.append("innovationIds", id));
    body.append("file", req.file);
    return (await apiClient.post<{ result: RecognitionDecision }>("/api/recognition-decisions", body,
      { headers: { "Content-Type": "multipart/form-data" } })).data.result;
  },
  /** Mở PDF ở tab mới (cần header xác thực nên tải qua apiClient). */
  openFile: async (id: string) => {
    const tab = window.open("", "_blank");
    try {
      const res = await apiClient.get<Blob>(`/api/recognition-decisions/${id}/file`, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      if (tab) tab.location.href = url; else window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) { tab?.close(); throw error; }
  },
};
