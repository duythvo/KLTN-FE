import { apiClient } from "@/lib/axios";
import type {
  ApiInnovationResponse,
  ApiInnovationPageResponse,
  ApiInnovationStatisticsResponse,
  InnovationCreateRequest,
} from "@/services/innovation.types";
import type { ApiResponse } from "@/services/auth.types";
import type { InnovationRoundResponse } from "@/services/innovationRound.types";

export const innovationApi = {
  /** GET /api/innovations — paginated, filtered list (my innovations) */
  getMyInnovations: (params?: {
    page?: number;
    size?: number;
    status?: string;
    keyword?: string;
  }) =>
    apiClient.get<ApiInnovationPageResponse>("/api/innovations", { params }),

  /** GET /api/innovations/department — paginated, filtered list for faculty admin */
  getDepartmentInnovations: (params?: {
    page?: number;
    size?: number;
    roundId?: string;
    status?: string;
    keyword?: string;
  }) =>
    apiClient.get<ApiInnovationPageResponse>("/api/innovations/department", { params }),

  /** GET /api/innovations/all — paginated, filtered list for university admin */
  getAllInnovations: (params?: {
    page?: number;
    size?: number;
    departmentId?: string;
    roundId?: string;
    status?: string;
    keyword?: string;
  }) =>
    apiClient.get<ApiInnovationPageResponse>("/api/innovations/all", { params }),

  /** GET /api/innovations/{innovationId} */
  getById: (id: string) =>
    apiClient.get<ApiInnovationResponse>(`/api/innovations/${id}`),

  /** POST /api/innovations */
  create: (body: InnovationCreateRequest) =>
    apiClient.post<ApiInnovationResponse>("/api/innovations", body),

  /** PUT /api/innovations/{innovationId} */
  update: (id: string, body: InnovationCreateRequest) =>
    apiClient.put<ApiInnovationResponse>(`/api/innovations/${id}`, body),

  /** POST /api/innovations/{innovationId}/submit — change status DRAFT → SUBMITTED */
  submit: (id: string) =>
    apiClient.post<ApiInnovationResponse>(`/api/innovations/${id}/submit`),

  /** GET /api/innovations/statistics — returns Map<status, count> */
  getStatistics: () =>
    apiClient.get<ApiInnovationStatisticsResponse>("/api/innovations/statistics"),

  /** GET /api/innovations/check-active-round */
  checkActiveRound: () =>
    apiClient.get<ApiResponse<InnovationRoundResponse>>("/api/innovations/check-active-round"),

  /** DELETE /api/innovations/{innovationId} */
  delete: (id: string) =>
    apiClient.delete<ApiResponse<void>>(`/api/innovations/${id}`),
};
