import { apiClient } from "@/lib/axios";
import type {
  PeriodResponseDto,
  CreatePeriodRequest,
  PeriodStatus,
  MonthlyRatingImportResultDto,
  MonthlyRatingResponseDto,
  PersonalEligibilitySummaryDto,
  PersonalEvaluationRequestDto,
  PersonalEvaluationResponseDto,
  PartyCellReviewRequestDto,
  PartyCellReviewResponseDto,
} from "@/services/evaluation.types";

export interface ApiResponse<T> {
  code: number;
  message?: string;
  result: T;
}

export const evaluationApi = {
  // Evaluation Periods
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
};
