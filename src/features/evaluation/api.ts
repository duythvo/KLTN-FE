import { apiClient } from "@/lib/axios";
import type {
  PeriodResponseDto,
  CreatePeriodRequest,
  EndStageEarlyRequestDto,
  UpdatePeriodRequestDto,
  PeriodStatus,
  MonthlyRatingImportResultDto,
  MonthlyRatingResponseDto,
  PersonalEligibilitySummaryDto,
  PersonalEvaluationRequestDto,
  PersonalEvaluationResponseDto,
  PartyCellReviewRequestDto,
  PartyCellReviewResponseDto,
  UnitEvaluationRequestDto,
  UnitEvaluationResponseDto,
  UnitPrecheckSummaryDto,
  EmulationDossierRequestDto,
  EmulationDossierResponseDto,
  AnnualEvaluationRating,
  CouncilAppraisalSummaryDto,
  CouncilReviewRequestDto,
  CouncilReviewResponseDto,
  PaperBallotResultDto,
  EmulationDecisionRequestDto,
  EmulationDecisionResponseDto,
  VoteSessionResponseDto,
  CreateVoteSessionRequest,
  SubmitBallotRequest,
  VotingResultsSummaryDto,
  ServicePeriodDto,
  HistoricalAwardDto,
  SeniorityCalculationResultDto,
  AdvancedAwardCheckResultDto,
  PersonalCvDto,
} from "@/services/evaluation.types";

export interface ApiResponse<T> {
  code: number;
  message?: string;
  result: T;
}

export const evaluationApi = {
  // Evaluation Periods
  /** Paged + filtered period list for the management table (newest first; CLOSED includes ARCHIVED). */
  searchPeriods: async (params: { keyword?: string; status?: string; page: number; size: number }): Promise<import("@/services/innovation.types").PageResponse<PeriodResponseDto>> => {
    const res = await apiClient.get<ApiResponse<import("@/services/innovation.types").PageResponse<PeriodResponseDto>>>("/api/ees/v1/periods/page", { params });
    return res.data.result;
  },

  getPeriods: async (): Promise<PeriodResponseDto[]> => {
    const res = await apiClient.get<ApiResponse<PeriodResponseDto[]>>("/api/ees/v1/periods");
    return res.data.result;
  },

  getActivePeriod: async (): Promise<PeriodResponseDto> => {
    const res = await apiClient.get<ApiResponse<PeriodResponseDto>>("/api/ees/v1/periods/active");
    return res.data.result;
  },

  createPeriod: async (data: CreatePeriodRequest): Promise<PeriodResponseDto> => {
    const res = await apiClient.post<ApiResponse<PeriodResponseDto>>("/api/ees/v1/periods", data);
    return res.data.result;
  },

  updatePeriodStatus: async (periodId: string, status: PeriodStatus): Promise<PeriodResponseDto> => {
    const res = await apiClient.patch<ApiResponse<PeriodResponseDto>>(
      `/api/ees/v1/periods/${periodId}/status?status=${status}`
    );
    return res.data.result;
  },

  endStageEarly: async (periodId: string, data?: EndStageEarlyRequestDto): Promise<PeriodResponseDto> => {
    const res = await apiClient.post<ApiResponse<PeriodResponseDto>>(
      `/api/ees/v1/periods/${periodId}/end-stage-early`,
      data || {}
    );
    return res.data.result;
  },

  updatePeriod: async (periodId: string, data: UpdatePeriodRequestDto): Promise<PeriodResponseDto> => {
    const res = await apiClient.put<ApiResponse<PeriodResponseDto>>(
      `/api/ees/v1/periods/${periodId}`,
      data
    );
    return res.data.result;
  },

  // Monthly Ratings
  importMonthlyRatings: async (file: File, periodId: string): Promise<MonthlyRatingImportResultDto> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("periodId", periodId);

    const res = await apiClient.post<ApiResponse<MonthlyRatingImportResultDto>>(
      "/api/ees/v1/monthly-ratings/import",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 120_000, // 120 seconds timeout for large excel import
      }
    );
    return res.data.result;
  },

  getMonthlyRatings: async (periodId: string, userId?: string): Promise<MonthlyRatingResponseDto[]> => {
    const params = new URLSearchParams();
    params.append("periodId", periodId);
    if (userId) {
      params.append("userId", userId);
    }
    const res = await apiClient.get<ApiResponse<MonthlyRatingResponseDto[]>>(
      `/api/ees/v1/monthly-ratings?${params.toString()}`
    );
    return res.data.result;
  },

  // Personal Eligibility Check
  getMyEligibility: async (periodId: string): Promise<PersonalEligibilitySummaryDto> => {
    const res = await apiClient.get<ApiResponse<PersonalEligibilitySummaryDto>>(
      `/api/ees/v1/evaluation/eligibility/me?periodId=${periodId}`
    );
    return res.data.result;
  },

  getUserEligibility: async (userId: string, periodId: string): Promise<PersonalEligibilitySummaryDto> => {
    const res = await apiClient.get<ApiResponse<PersonalEligibilitySummaryDto>>(
      `/api/ees/v1/evaluation/eligibility/user/${userId}?periodId=${periodId}`
    );
    return res.data.result;
  },

  // ─── Phase 2: Personal Evaluations (Module 1) ──────────────────────────────────

  getMyEvaluation: async (periodId: string): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.get<ApiResponse<PersonalEvaluationResponseDto>>(
      `/api/ees/v1/personal-evaluations/my-dossier?periodId=${periodId}`
    );
    return res.data.result;
  },

  saveDraft: async (data: PersonalEvaluationRequestDto): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<PersonalEvaluationResponseDto>>(
      "/api/ees/v1/personal-evaluations/draft",
      data
    );
    return res.data.result;
  },

  submitEvaluation: async (data: PersonalEvaluationRequestDto): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<PersonalEvaluationResponseDto>>(
      "/api/ees/v1/personal-evaluations/submit",
      data
    );
    return res.data.result;
  },

  getEvaluationById: async (id: string): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.get<ApiResponse<PersonalEvaluationResponseDto>>(
      `/api/ees/v1/personal-evaluations/${id}`
    );
    return res.data.result;
  },

  submitPartyCellReview: async (data: PartyCellReviewRequestDto): Promise<PartyCellReviewResponseDto> => {
    const res = await apiClient.post<ApiResponse<PartyCellReviewResponseDto>>(
      "/api/ees/v1/personal-evaluations/party-review",
      data
    );
    return res.data.result;
  },

  returnEvaluation: async (id: string, reason: string): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<PersonalEvaluationResponseDto>>(
      `/api/ees/v1/personal-evaluations/${id}/return?reason=${encodeURIComponent(reason)}`
    );
    return res.data.result;
  },

  getDepartmentEvaluations: async (
    departmentId: string,
    periodId: string
  ): Promise<PersonalEvaluationResponseDto[]> => {
    const res = await apiClient.get<ApiResponse<PersonalEvaluationResponseDto[]>>(
      `/api/ees/v1/personal-evaluations/department/${departmentId}?periodId=${periodId}`
    );
    return res.data.result;
  },

  getPartyCellEvaluations: async (
    partyCellId: string,
    periodId: string
  ): Promise<PersonalEvaluationResponseDto[]> => {
    const res = await apiClient.get<ApiResponse<PersonalEvaluationResponseDto[]>>(
      `/api/ees/v1/personal-evaluations/party-cell/${partyCellId}?periodId=${periodId}`
    );
    return res.data.result;
  },

  // ─── Phase 3: Unit Evaluation (Module 2) ──────────────────────────────────

  getUnitEvaluation: async (
    periodId: string,
    departmentId: string
  ): Promise<UnitEvaluationResponseDto> => {
    const res = await apiClient.get<ApiResponse<UnitEvaluationResponseDto>>(
      `/api/ees/v1/unit-evaluations?periodId=${periodId}&departmentId=${departmentId}`
    );
    return res.data.result;
  },

  saveUnitEvaluationDraft: async (
    data: UnitEvaluationRequestDto
  ): Promise<UnitEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<UnitEvaluationResponseDto>>(
      "/api/ees/v1/unit-evaluations/draft",
      data
    );
    return res.data.result;
  },

  submitUnitEvaluation: async (
    data: UnitEvaluationRequestDto
  ): Promise<UnitEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<UnitEvaluationResponseDto>>(
      "/api/ees/v1/unit-evaluations/submit",
      data
    );
    return res.data.result;
  },

  getUnitPrecheckSummary: async (
    periodId: string,
    departmentId: string
  ): Promise<UnitPrecheckSummaryDto> => {
    const res = await apiClient.get<ApiResponse<UnitPrecheckSummaryDto>>(
      `/api/ees/v1/unit-evaluations/precheck-summary?periodId=${periodId}&departmentId=${departmentId}`
    );
    return res.data.result;
  },

  appraiseUnitEvaluation: async (
    id: string,
    appraisalScore: number,
    appraisalRating: AnnualEvaluationRating,
    appraisalComment?: string
  ): Promise<UnitEvaluationResponseDto> => {
    const params = new URLSearchParams({
      appraisalScore: appraisalScore.toString(),
      appraisalRating,
      ...(appraisalComment ? { appraisalComment } : {}),
    });
    const res = await apiClient.post<ApiResponse<UnitEvaluationResponseDto>>(
      `/api/ees/v1/unit-evaluations/${id}/appraise?${params.toString()}`
    );
    return res.data.result;
  },

  returnUnitEvaluation: async (
    id: string,
    reason: string
  ): Promise<UnitEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<UnitEvaluationResponseDto>>(
      `/api/ees/v1/unit-evaluations/${id}/return?reason=${encodeURIComponent(reason)}`
    );
    return res.data.result;
  },

  // ─── Phase 3: Emulation Dossier (Module 3) ────────────────────────────────

  getEmulationDossier: async (
    periodId: string,
    departmentId: string
  ): Promise<EmulationDossierResponseDto> => {
    const res = await apiClient.get<ApiResponse<EmulationDossierResponseDto>>(
      `/api/ees/v1/emulation-dossiers?periodId=${periodId}&departmentId=${departmentId}`
    );
    return res.data.result;
  },

  saveEmulationDossierDraft: async (
    data: EmulationDossierRequestDto
  ): Promise<EmulationDossierResponseDto> => {
    const res = await apiClient.post<ApiResponse<EmulationDossierResponseDto>>(
      "/api/ees/v1/emulation-dossiers/draft",
      data
    );
    return res.data.result;
  },

  submitEmulationDossier: async (
    data: EmulationDossierRequestDto
  ): Promise<EmulationDossierResponseDto> => {
    const res = await apiClient.post<ApiResponse<EmulationDossierResponseDto>>(
      "/api/ees/v1/emulation-dossiers/submit",
      data
    );
    return res.data.result;
  },

  approveEmulationDossier: async (
    id: string,
    councilNote?: string
  ): Promise<EmulationDossierResponseDto> => {
    const params = councilNote ? `?councilNote=${encodeURIComponent(councilNote)}` : "";
    const res = await apiClient.post<ApiResponse<EmulationDossierResponseDto>>(
      `/api/ees/v1/emulation-dossiers/${id}/approve${params}`
    );
    return res.data.result;
  },

  returnEmulationDossier: async (
    id: string,
    reason: string
  ): Promise<EmulationDossierResponseDto> => {
    const res = await apiClient.post<ApiResponse<EmulationDossierResponseDto>>(
      `/api/ees/v1/emulation-dossiers/${id}/return?reason=${encodeURIComponent(reason)}`
    );
    return res.data.result;
  },

  // ─── Phase 4: Council Appraisal & Emulation Decision (Module 4) ────────────

  getCouncilAppraisalSummary: async (
    periodId: string
  ): Promise<CouncilAppraisalSummaryDto> => {
    const res = await apiClient.get<ApiResponse<CouncilAppraisalSummaryDto>>(
      `/api/ees/v1/council/appraisal-summary?periodId=${periodId}`
    );
    return res.data.result;
  },

  reviewCouncilDossier: async (
    data: CouncilReviewRequestDto
  ): Promise<CouncilReviewResponseDto> => {
    const res = await apiClient.post<ApiResponse<CouncilReviewResponseDto>>(
      "/api/ees/v1/council/review",
      data
    );
    return res.data.result;
  },

  recordPaperBallots: async (
    periodId: string,
    items: PaperBallotResultDto[]
  ): Promise<PaperBallotResultDto[]> => {
    const res = await apiClient.post<ApiResponse<PaperBallotResultDto[]>>(
      `/api/ees/v1/council/paper-ballot?periodId=${periodId}`,
      items
    );
    return res.data.result;
  },

  getPaperBallots: async (
    periodId: string
  ): Promise<PaperBallotResultDto[]> => {
    const res = await apiClient.get<ApiResponse<PaperBallotResultDto[]>>(
      `/api/ees/v1/council/paper-ballot?periodId=${periodId}`
    );
    return res.data.result;
  },

  issueEmulationDecision: async (
    data: EmulationDecisionRequestDto
  ): Promise<EmulationDecisionResponseDto> => {
    const res = await apiClient.post<ApiResponse<EmulationDecisionResponseDto>>(
      "/api/ees/v1/council/decision",
      data
    );
    return res.data.result;
  },

  getEmulationDecision: async (
    periodId: string
  ): Promise<EmulationDecisionResponseDto> => {
    const res = await apiClient.get<ApiResponse<EmulationDecisionResponseDto>>(
      `/api/ees/v1/council/decision?periodId=${periodId}`
    );
    return res.data.result;
  },

  // Anonymous Electronic Voting (Phase 6 - ADR-010)
  getVoteSessions: async (periodId?: string): Promise<VoteSessionResponseDto[]> => {
    const res = await apiClient.get<ApiResponse<VoteSessionResponseDto[]>>("/api/ees/v1/voting/sessions", {
      params: periodId ? { periodId } : undefined,
    });
    return res.data.result;
  },

  getVoteSessionDetail: async (sessionId: string): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.get<ApiResponse<VoteSessionResponseDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}`
    );
    return res.data.result;
  },

  createVoteSession: async (data: CreateVoteSessionRequest): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.post<ApiResponse<VoteSessionResponseDto>>(
      "/api/ees/v1/voting/sessions",
      data
    );
    return res.data.result;
  },

  openVoteSession: async (sessionId: string): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.post<ApiResponse<VoteSessionResponseDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}/open`
    );
    return res.data.result;
  },

  closeVoteSession: async (sessionId: string): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.post<ApiResponse<VoteSessionResponseDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}/close`
    );
    return res.data.result;
  },

  publishVoteResults: async (sessionId: string): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.post<ApiResponse<VoteSessionResponseDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}/publish`
    );
    return res.data.result;
  },

  submitBallot: async (sessionId: string, data: SubmitBallotRequest): Promise<string> => {
    const res = await apiClient.post<ApiResponse<string>>(
      `/api/ees/v1/voting/sessions/${sessionId}/vote`,
      data
    );
    return res.data.result;
  },

  getVoteResultsSummary: async (sessionId: string): Promise<VotingResultsSummaryDto> => {
    const res = await apiClient.get<ApiResponse<VotingResultsSummaryDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}/results`
    );
    return res.data.result;
  },

  simulateVoteSession: async (sessionId: string): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.post<ApiResponse<VoteSessionResponseDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}/simulate-votes`
    );
    return res.data.result;
  },

  // --- Phase 7: Seniority & Advanced Awards ---
  calculateSeniority: async (userId: string, calculationDate?: string): Promise<SeniorityCalculationResultDto> => {
    const params = calculationDate ? `?calculationDate=${calculationDate}` : "";
    const res = await apiClient.get<ApiResponse<SeniorityCalculationResultDto>>(
      `/api/ees/v1/seniority/${userId}${params}`
    );
    return res.data.result;
  },

  getServicePeriods: async (userId: string): Promise<ServicePeriodDto[]> => {
    const res = await apiClient.get<ApiResponse<ServicePeriodDto[]>>(
      `/api/ees/v1/seniority/${userId}/periods`
    );
    return res.data.result;
  },

  addServicePeriod: async (data: ServicePeriodDto): Promise<ServicePeriodDto> => {
    const res = await apiClient.post<ApiResponse<ServicePeriodDto>>(
      "/api/ees/v1/seniority/periods",
      data
    );
    return res.data.result;
  },

  deleteServicePeriod: async (id: string): Promise<string> => {
    const res = await apiClient.delete<ApiResponse<string>>(
      `/api/ees/v1/seniority/periods/${id}`
    );
    return res.data.result;
  },

  seedSeniority: async (userId: string): Promise<SeniorityCalculationResultDto> => {
    const res = await apiClient.post<ApiResponse<SeniorityCalculationResultDto>>(
      `/api/ees/v1/seniority/${userId}/seed`
    );
    return res.data.result;
  },

  checkAdvancedAwards: async (userId: string, academicYear?: string): Promise<AdvancedAwardCheckResultDto> => {
    const params = academicYear ? `?academicYear=${academicYear}` : "";
    const res = await apiClient.get<ApiResponse<AdvancedAwardCheckResultDto>>(
      `/api/ees/v1/advanced-awards/check/${userId}${params}`
    );
    return res.data.result;
  },

  getAllEligibleAdvancedCandidates: async (academicYear?: string): Promise<AdvancedAwardCheckResultDto[]> => {
    const params = academicYear ? `?academicYear=${academicYear}` : "";
    const res = await apiClient.get<ApiResponse<AdvancedAwardCheckResultDto[]>>(
      `/api/ees/v1/advanced-awards/candidates${params}`
    );
    return res.data.result;
  },

  getHistoricalAwards: async (userId: string): Promise<HistoricalAwardDto[]> => {
    const res = await apiClient.get<ApiResponse<HistoricalAwardDto[]>>(
      `/api/ees/v1/advanced-awards/${userId}/history`
    );
    return res.data.result;
  },

  addHistoricalAward: async (data: HistoricalAwardDto): Promise<HistoricalAwardDto> => {
    const res = await apiClient.post<ApiResponse<HistoricalAwardDto>>(
      "/api/ees/v1/advanced-awards/history",
      data
    );
    return res.data.result;
  },

  deleteHistoricalAward: async (id: string): Promise<string> => {
    const res = await apiClient.delete<ApiResponse<string>>(
      `/api/ees/v1/advanced-awards/history/${id}`
    );
    return res.data.result;
  },

  seedHistoricalAwards: async (userId: string, academicYear?: string): Promise<AdvancedAwardCheckResultDto> => {
    const params = academicYear ? `?academicYear=${academicYear}` : "";
    const res = await apiClient.post<ApiResponse<AdvancedAwardCheckResultDto>>(
      `/api/ees/v1/advanced-awards/${userId}/seed${params}`
    );
    return res.data.result;
  },

  // Personal CV Supplementary
  getPersonalCv: async (academicYear?: string): Promise<PersonalCvDto> => {
    const params = academicYear ? `?academicYear=${academicYear}` : "";
    const res = await apiClient.get<ApiResponse<PersonalCvDto>>(
      `/api/ees/v1/personal-cv${params}`
    );
    return res.data.result;
  },

  savePersonalCv: async (data: PersonalCvDto): Promise<PersonalCvDto> => {
    const res = await apiClient.post<ApiResponse<PersonalCvDto>>(
      "/api/ees/v1/personal-cv",
      data
    );
    return res.data.result;
  },

  // Dev & Testing Utilities
  seedDepartmentEvaluations: async (departmentCode?: string, periodId?: string): Promise<string> => {
    const params = new URLSearchParams();
    if (departmentCode) params.append("departmentCode", departmentCode);
    if (periodId) params.append("periodId", periodId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiClient.post<ApiResponse<string>>(`/api/ees/v1/dev/seed-department-evaluations${qs}`);
    return res.data.result;
  },

  seedPartyReviews: async (partyCellCode?: string, periodId?: string): Promise<string> => {
    const params = new URLSearchParams();
    if (partyCellCode) params.append("partyCellCode", partyCellCode);
    if (periodId) params.append("periodId", periodId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiClient.post<ApiResponse<string>>(`/api/ees/v1/dev/seed-party-reviews${qs}`);
    return res.data.result;
  },

  seedUnitVoting: async (departmentCode?: string, periodId?: string): Promise<string> => {
    const params = new URLSearchParams();
    if (departmentCode) params.append("departmentCode", departmentCode);
    if (periodId) params.append("periodId", periodId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiClient.post<ApiResponse<string>>(`/api/ees/v1/dev/seed-unit-voting${qs}`);
    return res.data.result;
  },

  resetMyEvaluationDraft: async (personalId?: string, periodId?: string): Promise<string> => {
    const params = new URLSearchParams();
    if (personalId) params.append("personalId", personalId);
    if (periodId) params.append("periodId", periodId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiClient.post<ApiResponse<string>>(`/api/ees/v1/dev/reset-my-evaluation${qs}`);
    return res.data.result;
  },

  getDepartmentSeedSummary: async (departmentCode?: string, periodId?: string): Promise<Record<string, unknown>> => {
    const params = new URLSearchParams();
    if (departmentCode) params.append("departmentCode", departmentCode);
    if (periodId) params.append("periodId", periodId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiClient.get<ApiResponse<Record<string, unknown>>>(`/api/ees/v1/dev/department-summary${qs}`);
    return res.data.result;
  },
};
