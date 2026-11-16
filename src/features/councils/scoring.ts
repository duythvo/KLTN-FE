import type { CouncilCriterionScore, CouncilScoreResponse } from "@/services/council.types";

interface ScoreContent extends Record<string, unknown> {
  criteriaScores?: CouncilCriterionScore[];
  comment?: string;
  hasViolation?: boolean;
  violation?: string;
}

export function readScoreContent(content: CouncilScoreResponse["content"]): ScoreContent {
  let value: unknown = content;
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { return {}; }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  const criteriaScores: CouncilCriterionScore[] = [];
  if (Array.isArray(raw.criteriaScores)) for (const criterion of raw.criteriaScores) {
    if (!criterion || typeof criterion.id !== "string") continue;
    if (typeof criterion.selectedLevelId === "string") {
      criteriaScores.push({ id: criterion.id, selectedLevelId: criterion.selectedLevelId });
    } else if (Array.isArray(criterion.subCriteriaScores)) {
      criteriaScores.push({ id: criterion.id, subCriteriaScores: criterion.subCriteriaScores
        .filter((sub: { id?: unknown; score?: unknown } | null) => sub && typeof sub.id === "string" && Number.isInteger(sub.score)) });
    } else if (Number.isInteger(criterion.score)) {
      criteriaScores.push({ id: criterion.id, score: criterion.score });
    }
  }
  return {
    ...raw,
    criteriaScores: criteriaScores.length ? criteriaScores : undefined,
    comment: typeof raw.comment === "string" ? raw.comment : undefined,
    hasViolation: typeof raw.hasViolation === "boolean" ? raw.hasViolation : undefined,
    violation: typeof raw.violation === "string" ? raw.violation : undefined,
  };
}
