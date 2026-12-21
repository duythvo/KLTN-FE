import { apiClient } from "@/lib/axios";
import type { PageResponse } from "@/services/innovation.types";

/** Sáng kiến chờ quyết định công nhận. */
export interface PendingRecognition {
  innovationId: string;
  innovationName: string;
  authorName?: string;
  departmentName?: string;
  roundId: string;
  roundName: string;
}
/** Một quyết định công nhận đã ban hành. */
export interface RecognitionDecision {
  id: string;
  roundId: string;
  roundName: string;
  decisionNumber: string;
  issuedDate: string;
  fileName: string;
  createdBy?: string;
  createdAt: string;
  innovations: { innovationId: string; innovationName: string; authorName?: string; departmentName?: string }[];
}
/** Yêu cầu ban hành quyết định công nhận. */
export interface PublishRequest {
  roundId: string;
  decisionNumber: string;
  issuedDate: string;
  innovationIds: string[];
  file: File;
}

/** Quyết định công bố: QLKH chọn sáng kiến Trường đã duyệt, nhập số quyết định + ngày ký + PDF thì mới công nhận. */
export const recognitionApi = {
  pending: async (roundId?: string, q?: string, page = 0, size = 10): Promise<PageResponse<PendingRecognition>> =>
    (
      await apiClient.get<{ result: PageResponse<PendingRecognition> }>("/api/recognition-decisions/pending", {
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
  list: async (roundId?: string, q?: string, page = 0, size = 10): Promise<PageResponse<RecognitionDecision>> =>
    (
      await apiClient.get<{ result: PageResponse<RecognitionDecision> }>("/api/recognition-decisions", {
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
  publish: async (req: PublishRequest) => {
    const body = new FormData();
    body.append("roundId", req.roundId);
    body.append("decisionNumber", req.decisionNumber);
    body.append("issuedDate", req.issuedDate);
    req.innovationIds.forEach((id) => body.append("innovationIds", id));
    body.append("file", req.file);
    return (
      await apiClient.post<{ result: RecognitionDecision }>("/api/recognition-decisions", body, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data.result;
  },
  /** Mở PDF ở tab mới (cần header xác thực nên tải qua apiClient). */
  openFile: async (id: string) => {
    const tab = window.open("", "_blank");
    try {
      const res = await apiClient.get<Blob>(`/api/recognition-decisions/${id}/file`, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      if (tab) tab.location.href = url;
      else window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      tab?.close();
      throw error;
    }
  },
};
