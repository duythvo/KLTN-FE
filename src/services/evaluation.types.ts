export type PeriodStatus = "DRAFT" | "OPEN" | "CLOSED" | "ARCHIVED";

export type MonthlyRatingGrade = "A" | "B" | "C" | "D" | "KHONG_XEP_LOAI" | "NGHI_THAI_SAN" | "NGHI_OM";

export type PersonalEvaluationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "PARTY_REVIEWED"
  | "UNIT_REVIEWED"
  | "FINAL_APPROVED"
  | "RETURNED";

export type EvaluationFormType = "MAU_02_VIEN_CHUC" | "MAU_06_NGUOI_LAO_DONG";

export type AnnualEvaluationRating =
  | "HOAN_THANH_XUAT_SAC_NHIEM_VU"
  | "HOAN_THANH_TOT_NHIEM_VU"
  | "HOAN_THANH_NHIEM_VU"
  | "KHONG_HOAN_THANH_NHIEM_VU";

export interface PeriodResponseDto {
  id: string;
  academicYear: string;
  name: string;
  startDate: string;
  personalDeadline: string;
  unitDeadline: string;
  endDate: string;
  status: PeriodStatus;
  createdAt: string;
}

export interface CreatePeriodRequest {
  academicYear: string;
  name: string;
  startDate: string;
  personalDeadline: string;
  unitDeadline: string;
  endDate: string;
}

export interface RowErrorDto {
  rowNumber: number;
  personalId: string;
  reason: string;
}

export interface MonthlyRatingImportResultDto {
  totalRows: number;
  successCount: number;
  errorCount: number;
  errors: RowErrorDto[];
}

export interface MonthlyRatingResponseDto {
  id: string;
  userId: string;
  personalId: string;
  fullName: string;
  periodId: string;
  month: number;
  year: number;
  rating: MonthlyRatingGrade;
  note?: string;
}

export interface EligibilityResultDto {
  awardTitle: string;
  eligible: boolean;
  failedReasons: string[];
  metrics: Record<string, unknown>;
}

export interface PersonalEvaluationSnapshotDto {
  userId: string;
  annualRating: string;
  monthlyRatings: MonthlyRatingGrade[];
  maxDisciplineSeverity?: string;
  isFacultyMember: boolean;
  teachingQuotaMet: boolean;
  nckhQuotaMet: boolean;
  hasApprovedInnovation: boolean;
  workingMonths: number;
}

export interface PersonalEligibilitySummaryDto {
  userId: string;
  personalId: string;
  fullName: string;
  periodId: string;
  snapshot: PersonalEvaluationSnapshotDto;
  ldttResult: EligibilityResultDto;
  cstdcsResult: EligibilityResultDto;
  highestEligibleTitle?: string;
}

// ─── Phase 2: Personal Evaluation (Module 1) DTOs ──────────────────────────────

export interface PersonalEvaluationRequestDto {
  periodId: string;
  formType: EvaluationFormType;
  selfRating: AnnualEvaluationRating;
  registeredTitles?: string[];
  strengths?: string;
  weaknesses?: string;
  remedies?: string;
  criteriaScoresJson?: string;
  isProxy?: boolean;
  proxyTargetUserId?: string;
  proxySignatureScanUrl?: string;
}

export interface PartyCellReviewResponseDto {
  id: string;
  evaluationId: string;
  partyCellId: string;
  reviewerId: string;
  reviewerName?: string;
  politicalMoralAssessment: string;
  leadershipAssessment: string;
  suggestedRating: AnnualEvaluationRating;
  reviewedAt: string;
}

export interface PartyCellReviewRequestDto {
  evaluationId: string;
  politicalMoralAssessment: string;
  leadershipAssessment: string;
  suggestedRating: AnnualEvaluationRating;
}

export interface PersonalEvaluationResponseDto {
  id: string;
  periodId: string;
  academicYear?: string;
  periodName?: string;
  userId: string;
  personalId: string;
  fullName: string;
  departmentName?: string;
  formType: EvaluationFormType;
  status: PersonalEvaluationStatus;
  selfRating: AnnualEvaluationRating;
  registeredTitles: string[];
  strengths?: string;
  weaknesses?: string;
  remedies?: string;
  criteriaScoresJson?: string;
  isProxy?: boolean;
  proxyUserId?: string;
  proxyUserName?: string;
  proxySignatureScanUrl?: string;
  isManager?: boolean;
  isPartyMember?: boolean;
  partyCellId?: string;
  returnReason?: string;
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
  partyCellReview?: PartyCellReviewResponseDto;
}
