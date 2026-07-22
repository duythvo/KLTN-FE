import { apiClient } from "@/lib/axios";
import type {
  ApiCouncilResponse,
  ApiCouncilPageResponse,
  ApiCouncilInnovationPageResponse,
  ApiCouncilResultListResponse,
  ApiCouncilScoreResponse,
  CouncilCreateRequest,
  CouncilUpdateRequest,
  CouncilMemberRequest,
  CouncilScoreRequest,
} from "@/services/council.types";

export const councilApi = {
  /** GET /api/councils — paginated, filtered */
  getAll: (params?: {
    level?: string;
    departmentId?: string;
    keyword?: string;
    active?: boolean;
    page?: number;
    size?: number;
  }) =>
    apiClient.get<ApiCouncilPageResponse>("/api/councils", { params }),

  /** GET /api/councils/{councilId} */
  getById: (id: string) =>
    apiClient.get<ApiCouncilResponse>(`/api/councils/${id}`),

  /** POST /api/councils/department — create department-level council */
  createDepartment: (body: CouncilCreateRequest) =>
    apiClient.post<ApiCouncilResponse>("/api/councils/department", body),

  /** POST /api/councils/university — create university-level council */
  createUniversity: (body: CouncilCreateRequest) =>
    apiClient.post<ApiCouncilResponse>("/api/councils/university", body),

  /** PUT /api/councils/{councilId} */
  update: (id: string, body: CouncilUpdateRequest) =>
    apiClient.put<ApiCouncilResponse>(`/api/councils/${id}`, body),

  /** POST /api/councils/{councilId}/members */
  addMember: (councilId: string, body: CouncilMemberRequest) =>
    apiClient.post<ApiCouncilResponse>(`/api/councils/${councilId}/members`, body),

  /** DELETE /api/councils/{councilId}/members/{userId} */
  removeMember: (councilId: string, userId: string) =>
    apiClient.delete<ApiCouncilResponse>(`/api/councils/${councilId}/members/${userId}`),

  /** GET /api/councils/{councilId}/innovations */
  getInnovations: (
    councilId: string,
    params?: { page?: number; size?: number; keyword?: string }
  ) =>
    apiClient.get<ApiCouncilInnovationPageResponse>(
      `/api/councils/${councilId}/innovations`,
      { params }
    ),

  /** GET /api/councils/{councilId}/results */
  getResults: (councilId: string) =>
    apiClient.get<ApiCouncilResultListResponse>(`/api/councils/${councilId}/results`),

  /** POST /api/councils/{councilId}/innovations/{innovationId}/scores */
  scoreInnovation: (
    councilId: string,
    innovationId: string,
    body: CouncilScoreRequest
  ) =>
    apiClient.post<ApiCouncilScoreResponse>(
      `/api/councils/${councilId}/innovations/${innovationId}/scores`,
      body
    ),
};
