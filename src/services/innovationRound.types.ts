import type { ApiResponse } from "./auth.types";
import type { PageResponse } from "./innovation.types";

// ─── Enums ────────────────────────────────────────────────────────────────────

export type InnovationRoundStatus =
  | "ACTIVE"
  | "DRAFT"
  | "COMPLETE"
  | "DISABLED";

export type PhaseType = "SCORING" | "ANNOUNCEMENT" | "SUBMISSION";
export type ReviewCouncilLevel = "KHOA" | "TRUONG";

export interface InnovationOperationWindow {
  roundId: string;
  serverDate: string;
  submissionAllowed: boolean;
  khoaScoringAllowed: boolean;
  truongScoringAllowed: boolean;
  publicationAllowed: boolean;
}

// ─── Response shapes ──────────────────────────────────────────────────────────

export interface InnovationRoundResponse {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  academicYear?: string;
  phaseCount?: number;
  criteriaCount?: number;
  innovationRoundStatus: InnovationRoundStatus;
}

export interface InnovationDecisionResponse {
  passingScore?: number;
  sourceDecisionId?: string;
  decisionFileName?: string;
  innovation_decision_id: string;
  decisionNumber?: string;
  title?: string;
  issuedDate?: string;
  contentGuide?: string;
  scoringCriteria?: ScoringCriteriaResponse[];
}

export interface ScoringCriteriaResponse {
  scoringMode?: "LEVEL" | "SUM";
  sortOrder?: number;
  id: string;
  name: string;
  maxScore: number;
  subCriteria?: SubCriteriaResponse[];
}

export interface SubCriteriaResponse {
  id: string;
  name: string;
  maxScore: number;
}

export interface InnovationPhaseResponse {
  id: string;
  name: string;
  phaseType?: PhaseType;
  startDate?: string;
  endDate?: string;
  reviewCouncilLevel?: ReviewCouncilLevel;
  description?: string;
  phaseOrder?: number;
  allowLateSubmission?: boolean;
  /** Nộp trễ đến hết ngày này (khi allowLateSubmission). */
  lateSubmissionUntil?: string;
  deadline?: boolean;
  isDeadline?: boolean;
}

export interface InnovationRoundCreationResponse {
  innovationRound: InnovationRoundResponse;
  innovationDecisionResponse?: InnovationDecisionResponse;
  innovationPhases?: InnovationPhaseResponse[];
}

// ─── Request shapes ───────────────────────────────────────────────────────────

export interface ScoringCriteriaRequest {
  scoringMode?: "LEVEL" | "SUM";
  name: string;
  maxScore: number;
  subCriteriaRequests?: { name: string; maxScore: number }[];
}

export interface InnovationDecisionRequest {
  passingScore?: number;
  /** Ngưỡng chấm lệch (điểm, thang 100): |tổng − trung vị phiếu người khác| ≥ ngưỡng thì cảnh báo. Mặc định 15. */
  deviationThreshold?: number;
  /** Ngưỡng lệch theo tiêu chí (% điểm tối đa của tiêu chí). Mặc định 40. */
  criterionDeviationPct?: number;
  sourceDecisionId?: string;
  decisionNumber?: string;
  yearDecision?: number;
  issuedDate?: string;
  title?: string;
  contentGuide?: string;
  scoringCriteriaRequests?: ScoringCriteriaRequest[];
}

export interface InnovationPhaseRequest {
  name: string;
  phaseTypeEnum: PhaseType;
  startDate?: string;
  endDate?: string;
  description?: string;
  reviewCouncilLevel?: ReviewCouncilLevel;
  phaseOrer?: number;
  isDeadline?: boolean;
  allowLateSubmission?: boolean;
  lateSubmissionUntil?: string;
}

export interface InnovationRoundCreationRequest {
  name: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  academicYear?: string;
  innovationRoundStatus?: InnovationRoundStatus;
  innovationDecisionRequest?: InnovationDecisionRequest;
  innovationPhaseRequests?: InnovationPhaseRequest[];
}

// ─── Typed API response aliases ───────────────────────────────────────────────

export type ApiInnovationRoundResponse = ApiResponse<InnovationRoundResponse>;
export type ApiInnovationRoundPageResponse = ApiResponse<PageResponse<InnovationRoundResponse>>;
export type ApiInnovationRoundCreationResponse = ApiResponse<InnovationRoundCreationResponse>;
