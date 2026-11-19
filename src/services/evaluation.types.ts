export type PeriodStatus = "DRAFT" | "OPEN" | "CLOSED" | "ARCHIVED";

export type MonthlyRatingGrade = "A" | "B" | "C" | "D" | "KHONG_XEP_LOAI" | "NGHI_THAI_SAN" | "NGHI_OM";

export type PersonalEvaluationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "PARTY_REVIEWED"
  | "UNIT_REVIEWED"
  | "FINAL_APPROVED"
  | "RETURNED";

export type EvaluationFormType =
  | "MAU_01_VIEN_CHUC"
  | "MAU_02_NGUOI_LAO_DONG"
  | "MAU_02_VIEN_CHUC"
  | "MAU_06_NGUOI_LAO_DONG";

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
  activeStage?: string;
  createdAt: string;
}

export interface EndStageEarlyRequestDto {
  stage?: string;
  action?: "END_STAGE" | "REOPEN_STAGE" | "FAST_FORWARD";
  targetStage?: string;
  note?: string;
}

export interface UpdatePeriodRequestDto {
  name?: string;
  startDate?: string;
  personalDeadline?: string;
  unitDeadline?: string;
  endDate?: string;
  status?: PeriodStatus;
  activeStage?: string;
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
  signatureUrl?: string;
  cstdcsReportJson?: string;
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
  dutyAssessment?: string;
  leadershipAssessment: string;
  weaknesses?: string;
  suggestedRating: AnnualEvaluationRating;
  signatureUrl?: string;
  reviewedAt: string;
}

export interface PartyCellReviewRequestDto {
  evaluationId: string;
  politicalMoralAssessment: string;
  dutyAssessment?: string;
  leadershipAssessment: string;
  weaknesses?: string;
  suggestedRating: AnnualEvaluationRating;
  signatureUrl?: string;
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
  signatureUrl?: string;
  signedAt?: string;
  cstdcsReportJson?: string;
  isProxy?: boolean;
  proxyUserId?: string;
  proxyUserName?: string;
  proxySignatureScanUrl?: string;
  isManager?: boolean;
  isPartyMember?: boolean;
  partyCellId?: string;
  returnReason?: string;
  /** Rating confirmed by the unit meeting (round 1 vote or re-rating). */
  unitRating?: AnnualEvaluationRating;
  unitRatingNote?: string;
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
  partyCellReview?: PartyCellReviewResponseDto;

  // Điều kiện bình xét thi đua & Kỷ luật
  workingMonths?: number;
  /** Months of the period with a monthly rating; 12 are required before declaring. */
  ratedMonths?: number;
  isUnderSixMonths?: boolean;
  hasActiveDiscipline?: boolean;
  activeDisciplineReason?: string;
  isEligibleForEmulation?: boolean;
  emulationIneligibleReason?: string;
  countMonthsA?: number;
  countMonthsB?: number;
  countMonthsC?: number;
  countMonthsD?: number;
}


// ─── Phase 3: Unit Evaluation & Emulation Dossier DTOs ────────────────────────

export type UnitEvaluationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "APPRAISED"
  | "APPROVED"
  | "RETURNED";

export type EmulationDossierStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "PENDING_COUNCIL_EXCEPTION"
  | "COUNCIL_APPROVED"
  | "RETURNED";

export type NominationType = "INDIVIDUAL" | "COLLECTIVE";

export interface UnitEvaluationRequestDto {
  periodId: string;
  departmentId: string;
  workReportSummary?: string;
  criteriaScoresJson?: string;
  totalSelfScore?: number;
  proposedRating: AnnualEvaluationRating;
  meetingMinutesSummary?: string;
  meetingDate?: string;
  attendeeCount?: number;
  totalStaffCount?: number;
  voteRatio?: number;
}

export interface UnitEvaluationResponseDto {
  id: string;
  periodId: string;
  academicYear?: string;
  periodName?: string;
  departmentId: string;
  departmentName: string;
  status: UnitEvaluationStatus;
  workReportSummary?: string;
  criteriaScoresJson?: string;
  totalSelfScore: number;
  proposedRating: AnnualEvaluationRating;
  maxDisciplineSeverity?: string;
  isRatingCapped: boolean;
  ratingCap?: AnnualEvaluationRating;
  capReason?: string;
  meetingMinutesSummary?: string;
  meetingDate?: string;
  attendeeCount?: number;
  totalStaffCount?: number;
  voteRatio?: number;
  appraisalScore?: number;
  appraisalRating?: AnnualEvaluationRating;
  appraisalComment?: string;
  version: number;
  submittedAt?: string;
  submittedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UnitPrecheckSummaryDto {
  departmentId: string;
  departmentName: string;
  periodId: string;
  totalStaff: number;
  submittedStaffCount: number;
  eligibleLdttCount: number;
  cstdcsQuota: number;
  maxDisciplineSeverity?: string;
  isRatingCapped: boolean;
  ratingCap?: AnnualEvaluationRating;
  capReason?: string;
  unitEligibleLdtt: boolean;
  unitEligibleLdxs: boolean;
  collectiveFailedReasons: string[];
}

export interface EmulationNominationDto {
  id?: string;
  userId?: string;
  userFullName?: string;
  personalId?: string;
  nominationType: NominationType;
  awardTitle: string;
  unitRating?: string;
  isRecommended: boolean;
  voteCount?: number;
  voteTotal?: number;
  votePercentage?: number;
  note?: string;
}

export interface EmulationDossierRequestDto {
  periodId: string;
  departmentId: string;
  proposalNumber?: string;
  proposalDate?: string;
  unitTitleProposed?: string;
  meetingMinutesNumber?: string;
  meetingDate?: string;
  attendeeCount?: number;
  absentCount?: number;
  nominations?: EmulationNominationDto[];
  hasExceptionExplanation?: boolean;
  exceptionExplanationText?: string;
  exceptionAttachmentUrl?: string;
  scannedCollectiveReportUrl?: string;
  scannedProposalUrl?: string;
  scannedIndividualMinutesUrl?: string;
  scannedQualityMinutesUrl?: string;
  scannedMinutesUrl?: string;
  scannedSummaryListUrl?: string;
  collectiveReportJson?: string;
}

export interface EmulationDossierResponseDto {
  id: string;
  periodId: string;
  academicYear?: string;
  periodName?: string;
  departmentId: string;
  departmentName: string;
  status: EmulationDossierStatus;
  proposalNumber?: string;
  proposalDate?: string;
  unitTitleProposed?: string;
  meetingMinutesNumber?: string;
  meetingDate?: string;
  attendeeCount?: number;
  absentCount?: number;
  totalEligibleLdtt: number;
  cstdcsQuota: number;
  cstdcsNominatedCount: number;
  isCeilingExceeded: boolean;
  hasExceptionExplanation: boolean;
  exceptionExplanationText?: string;
  exceptionAttachmentUrl?: string;
  scannedCollectiveReportUrl?: string;
  scannedProposalUrl?: string;
  scannedIndividualMinutesUrl?: string;
  scannedQualityMinutesUrl?: string;
  scannedMinutesUrl?: string;
  scannedSummaryListUrl?: string;
  collectiveReportJson?: string;
  councilNote?: string;
  nominations: EmulationNominationDto[];
  version: number;
  submittedAt?: string;
  submittedBy?: string;
  createdAt: string;
  updatedAt: string;
}


// ─── Phase 4: Council Appraisal & Decision Issuance DTOs ─────────────────────

export type CouncilReviewStatus =
  | "PENDING"
  | "APPROVED"
  | "RETURNED"
  | "REJECTED"
  | "EXCEPTION_ACCEPTED";

export type EmulationDecisionStatus = "ISSUED" | "ARCHIVED" | "AMENDED";

export interface CouncilReviewRequestDto {
  dossierId: string;
  reviewStatus: CouncilReviewStatus;
  comments?: string;
  isExceptionAccepted?: boolean;
  exceptionReason?: string;
}

export interface CouncilReviewResponseDto {
  id: string;
  dossierId: string;
  periodId: string;
  departmentId: string;
  reviewerId?: string;
  reviewerName?: string;
  reviewStatus: CouncilReviewStatus;
  comments?: string;
  isExceptionAccepted?: boolean;
  exceptionReason?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface PaperBallotResultDto {
  id?: string;
  periodId: string;
  nominationId?: string;
  userId?: string;
  departmentId?: string;
  departmentName?: string;
  nomineeName: string;
  awardTitle: string;
  totalVotes: number;
  agreeVotes: number;
  disagreeVotes: number;
  voteRatio?: number;
  isPassed?: boolean;
  ballotScanUrl?: string;
  meetingDate?: string;
  note?: string;
  createdAt?: string;
}

export interface DepartmentAppraisalItemDto {
  departmentId: string;
  departmentName: string;
  dossierId: string;
  status: EmulationDossierStatus;
  proposalNumber?: string;
  proposalDate?: string;
  meetingMinutesNumber?: string;
  meetingDate?: string;
  totalEligibleLdtt: number;
  cstdcsQuota: number;
  cstdcsNominatedCount: number;
  isCeilingExceeded: boolean;
  hasExceptionExplanation: boolean;
  exceptionExplanationText?: string;
  exceptionAttachmentUrl?: string;
  scannedProposalUrl?: string;
  scannedQualityMinutesUrl?: string;
  scannedMinutesUrl?: string;
  councilReview?: CouncilReviewResponseDto;
  nominations: EmulationNominationDto[];
}

export interface CouncilAppraisalSummaryDto {
  periodId: string;
  academicYear: string;
  periodName: string;
  totalDepartments: number;
  totalDossiersSubmitted: number;
  totalEligibleLdttAllSchool: number;
  schoolCstdcsCeiling: number;
  totalCstdcsNominatedAllSchool: number;
  isSchoolCeilingExceeded: boolean;
  departments: DepartmentAppraisalItemDto[];
}

export interface EmulationDecisionRequestDto {
  periodId: string;
  decisionNumber: string;
  signDate: string;
  signerName: string;
  signerTitle?: string;
  documentUrl?: string;
  summary?: string;
}

export interface EmulationDecisionResponseDto {
  id: string;
  periodId: string;
  academicYear: string;
  periodName: string;
  decisionNumber: string;
  signDate: string;
  signerName: string;
  signerTitle: string;
  documentUrl?: string;
  summary?: string;
  totalLdttCount: number;
  totalCstdcsCount: number;
  totalCollectiveCount: number;
  status: EmulationDecisionStatus;
  issuedAt: string;
  createdAt: string;
  awardedIndividuals: EmulationNominationDto[];
  awardedCollectives: EmulationNominationDto[];
}

// =============================================================================
// PHASE 6: ANONYMOUS ELECTRONIC VOTING TYPES (ADR-010)
// =============================================================================

export type VoteSessionStatus = "CREATED" | "OPENED" | "CLOSED" | "PUBLISHED";
export type VoteChoice = "AGREE" | "DISAGREE" | "ABSTAIN";

export interface VoteCandidateDto {
  id: string;
  nominationId?: string;
  nomineeId: string;
  nomineeName: string;
  departmentId?: string;
  departmentName?: string;
  awardTitle: string;
  isRecused: boolean;
  recusalReason?: string;
  agreeVotes?: number;
  disagreeVotes?: number;
  abstainVotes?: number;
  voteRatio?: number;
  isPassed?: boolean;
  orderIndex?: number;
  /** Unit meeting rounds: the evaluation voted on and (round 1) the self rating. */
  evaluationId?: string;
  rating?: AnnualEvaluationRating;
}

export interface VoteSessionResponseDto {
  id: string;
  periodId: string;
  title: string;
  academicYear: string;
  status: VoteSessionStatus;
  totalEligibleVoters: number;
  totalParticipatedVoters: number;
  passingRatio: number;
  createdBy?: string;
  createdAt: string;
  openedAt?: string;
  closedAt?: string;
  publishedAt?: string;
  note?: string;
  departmentId?: string;
  expiresAt?: string;
  /** Unit meeting round; absent for the school council vote. */
  kind?: "UNIT_RATING" | "UNIT_CSTDCS";
  hasVoted: boolean;
  votedAt?: string;
  candidates: VoteCandidateDto[];
}

export interface CreateVoteSessionRequest {
  periodId: string;
  title: string;
  academicYear?: string;
  passingRatio?: number;
  totalEligibleVoters?: number;
  note?: string;
  nominationIds?: string[];
}

export interface CandidateVoteItem {
  candidateId: string;
  voteChoice: VoteChoice;
}

export interface SubmitBallotRequest {
  votes: CandidateVoteItem[];
}

export interface VotingResultsSummaryDto {
  sessionId: string;
  periodId: string;
  sessionTitle: string;
  academicYear: string;
  status: VoteSessionStatus;
  totalEligibleVoters: number;
  totalParticipatedVoters: number;
  voterParticipationRate: number;
  passingRatioThreshold: number;
  closedAt?: string;
  totalCandidates: number;
  passedCandidatesCount: number;
  failedCandidatesCount: number;
  passedCandidates: VoteCandidateDto[];
  failedCandidates: VoteCandidateDto[];
}

// --- Phase 7: Advanced Awards & Seniority Evaluation ---
export type ServicePeriodType =
  | "WORKING"
  | "UNPAID_LEAVE"
  | "DISCIPLINARY_SUSPENSION"
  | "MATERNITY_LEAVE"
  | "STUDY_ABROAD";

export type AdvancedAwardType =
  | "LAO_DONG_TIEN_TIEN"
  | "CHIEN_SI_THI_DUA_CO_SO"
  | "HOAN_THANH_XUAT_SAC_NHIEM_VU"
  | "HOAN_THANH_TOT_NHIEM_VU"
  | "CHIEN_SI_THI_DUA_BO"
  | "CHIEN_SI_THI_DUA_TOAN_QUOC"
  | "BANG_KHEN_BO"
  | "BANG_KHEN_THU_TUONG"
  | "HUAN_CHUONG_LAO_DONG"
  | "KY_NIEM_CHUONG_CONG_THUONG"
  | "KY_NIEM_CHUONG_GIAO_DUC";

export interface ServicePeriodDto {
  id?: string;
  userId?: string;
  personalId?: string;
  organizationName: string;
  departmentName?: string;
  positionTitle?: string;
  startDate: string;
  endDate?: string;
  periodType: ServicePeriodType;
  isHazardous?: boolean;
  notes?: string;
}

export interface HistoricalAwardDto {
  id?: string;
  userId?: string;
  personalId?: string;
  academicYear: string;
  awardType: AdvancedAwardType;
  decisionNumber?: string;
  decisionDate?: string;
  awardedBy?: string;
  hasInitiative?: boolean;
  initiativeName?: string;
  initiativeLevel?: string;
  notes?: string;
}

export interface SeniorityCalculationResultDto {
  userId: string;
  personalId?: string;
  fullName: string;
  departmentName?: string;
  calculationDate: string;
  totalWorkingDays: number;
  totalDeductedDays: number;
  netServiceDays: number;
  years: number;
  months: number;
  days: number;
  roundedYears: number;
  isHazardousJob: boolean;
  hazardousJobNote?: string;
  eligibleKyNiemChuongCongThuong: boolean;
  requiredYearsCongThuong: number;
  noteKyNiemChuongCongThuong?: string;
  eligibleKyNiemChuongGiaoDuc: boolean;
  requiredYearsGiaoDuc: number;
  noteKyNiemChuongGiaoDuc?: string;
  activeIntervals?: string[];
  deductedIntervals?: string[];
}

export interface AdvancedAwardCheckResultDto {
  userId: string;
  personalId?: string;
  fullName: string;
  departmentName?: string;
  targetAcademicYear: string;
  eligibleCsttBoCongThuong: boolean;
  csttBoReason?: string;
  consecutiveCstdcsYears?: string[];
  hasMinistryLevelInitiative?: boolean;
  eligibleBangKhenBo: boolean;
  bangKhenBoReason?: string;
  consecutiveHtxsnvYears?: string[];
  eligibleBangKhenThuTuong: boolean;
  bangKhenThuTuongReason?: string;
  consecutiveGoodYearsCount?: number;
  cstdcsCountInPeriod?: number;
  eligibleCstdToanQuoc: boolean;
  cstdToanQuocReason?: string;
  seniorityResult?: SeniorityCalculationResultDto;
}

export type CvFormType = "VIEN_CHUC" | "NGUOI_LAO_DONG";

export interface PersonalCvDto {
  id?: string;
  evaluationId?: string;
  userId?: string;
  academicYear?: string;
  cvType: CvFormType;
  currentPosition?: string;
  currentAcademicRank?: string;
  currentDegree?: string;
  salaryGrade?: string;
  familyCircumstance?: string;
  healthStatus?: string;
  assetsAndIncome?: string;
  foreignRelations?: string;
  updatedAt?: string;
}
