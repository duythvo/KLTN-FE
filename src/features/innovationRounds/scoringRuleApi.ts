import { apiClient } from "@/lib/axios";
import type { InnovationDecisionRequest, ScoringCriteriaResponse } from "@/services/innovationRound.types";
export interface ScoringRuleSet {
  id: string; title: string; decisionNumber: string; issuedDate?: string; contentGuide?: string;
  passingScore: number; defaultRule: boolean; archived: boolean; used: boolean; scoringCriteria: ScoringCriteriaResponse[];
}
export const scoringRuleApi = {
  list: (includeArchived = false) => apiClient.get<{result: ScoringRuleSet[]}>("/api/scoring-rule-sets", {params:{includeArchived}}),
  save: (body: InnovationDecisionRequest, id?: string) => id ? apiClient.put(`/api/scoring-rule-sets/${id}`, body) : apiClient.post("/api/scoring-rule-sets", body),
  makeDefault: (id: string) => apiClient.patch(`/api/scoring-rule-sets/${id}/default`),
  archive: (id: string) => apiClient.patch(`/api/scoring-rule-sets/${id}/archive`),
};
export function ruleRequest(rule: ScoringRuleSet): InnovationDecisionRequest {
  return { title:rule.title,decisionNumber:rule.decisionNumber,issuedDate:rule.issuedDate?.slice(0,10),contentGuide:rule.contentGuide,
    passingScore:rule.passingScore,scoringCriteriaRequests:rule.scoringCriteria.map(c => ({name:c.name,maxScore:c.maxScore,scoringMode:c.scoringMode ?? "SUM",
      subCriteriaRequests:(c.subCriteria ?? []).map(s => ({name:s.name,maxScore:s.maxScore}))})) };
}
