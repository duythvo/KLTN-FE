import type { ApiResponse } from "./auth.types";
import type { PageResponse } from "./innovation.types";

// ─── Enum ────────────────────────────────────────────────────────────────────────────────

/** Trạng thái đợt sáng kiến. */
export type InnovationRoundStatus = "ACTIVE" | "DRAFT" | "COMPLETE" | "DISABLED";

/** Loại giai đoạn. */
export type PhaseType = "SCORING" | "ANNOUNCEMENT" | "SUBMISSION";
/** Cấp hội đồng. */
export type ReviewCouncilLevel = "KHOA" | "TRUONG";

/** Hôm nay đợt mở thao tác nào. */
export interface InnovationOperationWindow {
  roundId: string;
  serverDate: string;
  submissionAllowed: boolean;
  khoaScoringAllowed: boolean;
  truongScoringAllowed: boolean;
  publicationAllowed: boolean;
}

// ─── Dạng response ───────────────────────────────────────────────────────────────────────

/** Thông tin đợt sáng kiến. */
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

/** Bộ quy tắc chấm của đợt. */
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

/** Một tiêu chí chấm. */
export interface ScoringCriteriaResponse {
  scoringMode?: "LEVEL" | "SUM";
  sortOrder?: number;
  id: string;
  name: string;
  maxScore: number;
  subCriteria?: SubCriteriaResponse[];
}

/** Một mục con / mức đánh giá. */
export interface SubCriteriaResponse {
  id: string;
  name: string;
  maxScore: number;
}

/** Một giai đoạn của đợt. */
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

/** Chi tiết đợt (kèm giai đoạn và bộ quy tắc). */
export interface InnovationRoundCreationResponse {
  innovationRound: InnovationRoundResponse;
  innovationDecisionResponse?: InnovationDecisionResponse;
  innovationPhases?: InnovationPhaseResponse[];
}

// ─── Dạng request ────────────────────────────────────────────────────────────────────────

/** Một tiêu chí khi cấu hình. */
export interface ScoringCriteriaRequest {
  scoringMode?: "LEVEL" | "SUM";
  name: string;
  maxScore: number;
  subCriteriaRequests?: { name: string; maxScore: number }[];
}

/** Cấu hình bộ quy tắc chấm. */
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

/** Một giai đoạn khi tạo / sửa đợt. */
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

/** Yêu cầu tạo / sửa đợt. */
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

// ─── Kiểu response API đặt sẵn ─────────────────────────────────────────────────────

/** Response một đợt. */
export type ApiInnovationRoundResponse = ApiResponse<InnovationRoundResponse>;
/** Response một trang đợt. */
export type ApiInnovationRoundPageResponse = ApiResponse<PageResponse<InnovationRoundResponse>>;
/** Response chi tiết đợt. */
export type ApiInnovationRoundCreationResponse = ApiResponse<InnovationRoundCreationResponse>;
