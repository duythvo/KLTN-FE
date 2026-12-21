import { apiClient } from "@/lib/axios";
import type { PageResponse } from "@/services/innovation.types";
import { documentBlob } from "@/features/unitMinutes/api";

/** Một văn bản chờ / đã ký của đơn vị. */
export interface UnitSignatureRow {
  documentId: string;
  innovationId: string;
  innovationName: string;
  authorName?: string;
  departmentName?: string;
  roundId?: string;
  roundName?: string;
  status?: string;
  signerName?: string;
  signedAt?: string;
}
/** Một lần ký văn bản. */
export interface SignatureHistoryItem {
  documentId: string;
  documentName?: string;
  fieldName: string;
  signerName?: string;
  method: "PROFILE" | "DRAWN";
  signedAt: string;
}

/** Trưởng đơn vị (QTV khoa) ký xác nhận Mẫu 2 của sáng kiến Khoa đã duyệt. */
export const unitSignatureApi = {
  list: async (
    signed: boolean,
    roundId?: string,
    q?: string,
    page = 0,
    size = 10,
  ): Promise<PageResponse<UnitSignatureRow>> =>
    (
      await apiClient.get<{ result: PageResponse<UnitSignatureRow> }>("/api/unit-signatures", {
        params: { signed, roundId, q: q || undefined, page, size },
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
  /** signature: ảnh chữ ký (data URL) — chữ ký hồ sơ hoặc vẽ tay. */
  sign: async (documentIds: string[], signature: string) =>
    (await apiClient.post<{ result: { signed: number } }>("/api/unit-signatures/sign", { documentIds, signature })).data
      .result,
  history: async (innovationId: string) =>
    (await apiClient.get<{ result: SignatureHistoryItem[] }>(`/api/unit-signatures/innovation/${innovationId}`)).data
      .result ?? [],
  /** Mở PDF văn bản ở tab mới (cần header xác thực nên tải qua apiClient). */
  openPdf: async (documentId: string) => {
    const tab = window.open("", "_blank");
    try {
      const url = URL.createObjectURL(await documentBlob(documentId, "pdf"));
      if (tab) tab.location.href = url;
      else window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      tab?.close();
      throw error;
    }
  },
};
