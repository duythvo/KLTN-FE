import type { ApiResponse } from "./auth.types";
import type { PageResponse } from "./innovation.types";

// ─── Enums ────────────────────────────────────────────────────────────────────

export type InnovationRoundStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "DRAFT"
  | "OPEN"
  | "COMPLETED"
  | "CANCELLED";

export type PhaseType = "SCORING" | "ANNOUNCEMENT" | "SUBMISSION";
export type ReviewCouncilLevel = "KHOA" | "TRUONG";

export interface InnovationOperationWindow {
  roundId: string;
  serverDate: string;
  submissionAllowed: boolean;
  khoaScoringAllowed: boolean;
  truongScoringAllowed: boolean;
}

// ─── Response shapes ──────────────────────────────────────────────────────────

export interface InnovationRoundResponse {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  acedamicYear?: string;
  academicYear?: string;
  phaseCount?: number;
  criteriaCount?: number;
  innovationRoundStatus: InnovationRoundStatus;
}

export interface InnovationDecisionResponse {
  innovation_decision_id: string;
  decisionNumber?: string;
  title?: string;
  issuedDate?: string;
  contentGuide?: string;
  scoringCriteria?: ScoringCriteriaResponse[];
}

export interface ScoringCriteriaResponse {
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
  name: string;
  maxScore: number;
  subCriteriaRequests?: { name: string; maxScore: number }[];
}

export interface InnovationDecisionRequest {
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
}

export interface InnovationRoundCreationRequest {
  name: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  academicYear?: string;
  acedamicYear?: string;
  innovationRoundStatus?: InnovationRoundStatus;
  innovationDecisionRequest?: InnovationDecisionRequest;
  innovationPhaseRequests?: InnovationPhaseRequest[];
}

// ─── Typed API response aliases ───────────────────────────────────────────────

export type ApiInnovationRoundResponse = ApiResponse<InnovationRoundResponse>;
export type ApiInnovationRoundPageResponse = ApiResponse<PageResponse<InnovationRoundResponse>>;
export type ApiInnovationRoundCreationResponse = ApiResponse<InnovationRoundCreationResponse>;
