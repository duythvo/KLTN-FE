import { apiClient } from "@/lib/axios";
import { documentBlob } from "@/features/unitMinutes/api";

export interface UnitSignatureRow {
  documentId: string; innovationId: string; innovationName: string; authorName?: string; departmentName?: string;
  roundId?: string; roundName?: string; status?: string; signerName?: string; signedAt?: string;
}
export interface SignatureHistoryItem {
  documentId: string; documentName?: string; fieldName: string; signerName?: string; method: "PROFILE" | "DRAWN"; signedAt: string;
}

/** Trưởng đơn vị (QTV khoa) ký xác nhận Mẫu 2 của sáng kiến Khoa đã duyệt. */
export const unitSignatureApi = {
  list: async (signed: boolean, roundId?: string, q?: string) =>
    (await apiClient.get<{ result: UnitSignatureRow[] }>("/api/unit-signatures", { params: { signed, roundId, q: q || undefined } })).data.result ?? [],
  /** signature: ảnh chữ ký (data URL) — chữ ký hồ sơ hoặc vẽ tay. */
  sign: async (documentIds: string[], signature: string) =>
    (await apiClient.post<{ result: { signed: number } }>("/api/unit-signatures/sign", { documentIds, signature })).data.result,
  history: async (innovationId: string) =>
    (await apiClient.get<{ result: SignatureHistoryItem[] }>(`/api/unit-signatures/innovation/${innovationId}`)).data.result ?? [],
  /** Mở PDF văn bản ở tab mới (cần header xác thực nên tải qua apiClient). */
  openPdf: async (documentId: string) => {
    const tab = window.open("", "_blank");
    try {
      const url = URL.createObjectURL(await documentBlob(documentId, "pdf"));
      if (tab) tab.location.href = url; else window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) { tab?.close(); throw error; }
  },
};
