import { apiClient } from "@/lib/axios";
import type { InnovationDecisionRequest, ScoringCriteriaResponse } from "@/services/innovationRound.types";
import type { PageResponse } from "@/services/innovation.types";
/** Một bộ quy tắc chấm trong thư viện. */
export interface ScoringRuleSet {
  id: string;
  title: string;
  decisionNumber: string;
  issuedDate?: string;
  contentGuide?: string;
  passingScore: number;
  defaultRule: boolean;
  archived: boolean;
  used: boolean;
  scoringCriteria: ScoringCriteriaResponse[];
  decisionFileName?: string;
  deviationThreshold?: number;
  criterionDeviationPct?: number;
}
/** API thư viện bộ quy tắc chấm. */
export const scoringRuleApi = {
  /** Thư viện có lọc + phân trang ở server. status: ACTIVE / DEFAULT / ARCHIVED; bỏ trống = tất cả. */
  search: (params: { keyword?: string; status?: string; page: number; size: number }) =>
    apiClient.get<{ result: PageResponse<ScoringRuleSet> }>("/api/scoring-rule-sets/search", { params }),
  list: (includeArchived = false) =>
    apiClient.get<{ result: ScoringRuleSet[] }>("/api/scoring-rule-sets", { params: { includeArchived } }),
  save: (body: InnovationDecisionRequest, id?: string) =>
    id
      ? apiClient.put<{ result: ScoringRuleSet }>(`/api/scoring-rule-sets/${id}`, body)
      : apiClient.post<{ result: ScoringRuleSet }>("/api/scoring-rule-sets", body),
  makeDefault: (id: string) => apiClient.patch(`/api/scoring-rule-sets/${id}/default`),
  archive: (id: string) => apiClient.patch(`/api/scoring-rule-sets/${id}/archive`),
};
/** File PDF quyết định — dùng cho cả mục thư viện lẫn quyết định đã sao chép vào đợt. */
export const decisionFileApi = {
  upload: (decisionId: string, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return apiClient.post(`/api/innovation-decisions/${decisionId}/file`, body, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  remove: (decisionId: string) => apiClient.delete(`/api/innovation-decisions/${decisionId}/file`),
  /** Mở PDF ở tab mới (request cần header xác thực nên đi qua apiClient). */
  open: async (decisionId: string) => {
    const tab = window.open("", "_blank");
    try {
      const res = await apiClient.get<Blob>(`/api/innovation-decisions/${decisionId}/file`, { responseType: "blob" });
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
/** Dung lượng tối đa của file PDF quyết định. */
export const PDF_MAX_BYTES = 10 * 1024 * 1024;
/** Lỗi của file PDF quyết định (sai đuôi / quá lớn), hoặc null nếu hợp lệ. */
export function pdfProblem(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf")) return "Chỉ nhận file .pdf.";
  if (file.size > PDF_MAX_BYTES) return "File PDF tối đa 10 MB.";
  return null;
}
/** Chuyển bộ quy tắc thư viện thành yêu cầu cấu hình cho đợt. */
export function ruleRequest(rule: ScoringRuleSet): InnovationDecisionRequest {
  return {
    title: rule.title,
    decisionNumber: rule.decisionNumber,
    issuedDate: rule.issuedDate?.slice(0, 10),
    contentGuide: rule.contentGuide,
    passingScore: rule.passingScore,
    deviationThreshold: rule.deviationThreshold,
    criterionDeviationPct: rule.criterionDeviationPct,
    scoringCriteriaRequests: rule.scoringCriteria.map((c) => ({
      name: c.name,
      maxScore: c.maxScore,
      scoringMode: c.scoringMode ?? "SUM",
      subCriteriaRequests: (c.subCriteria ?? []).map((s) => ({ name: s.name, maxScore: s.maxScore })),
    })),
  };
}
