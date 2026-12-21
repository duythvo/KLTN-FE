import { apiClient } from "@/lib/axios";
import type {
  ApiInnovationRoundPageResponse,
  ApiInnovationRoundCreationResponse,
  InnovationRoundCreationRequest,
  InnovationOperationWindow,
} from "@/services/innovationRound.types";
import type { ApiResponse } from "@/services/auth.types";

/** API đợt sáng kiến. */
export const innovationRoundApi = {
  getOperationWindow: (id: string) =>
    apiClient.get<ApiResponse<InnovationOperationWindow>>(`/api/innovation-rounds/${id}/operation-window`),
  /** GET /api/innovation-rounds — có phân trang, có lọc */
  getAll: (params?: {
    keyword?: string;
    status?: string;
    year?: string;
    active?: boolean;
    page?: number;
    size?: number;
  }) => apiClient.get<ApiInnovationRoundPageResponse>("/api/innovation-rounds", { params }),

  /** GET /api/innovation-rounds/{id} */
  getById: (id: string) => apiClient.get<ApiInnovationRoundCreationResponse>(`/api/innovation-rounds/${id}`),

  /** POST /api/innovation-rounds */
  create: (body: InnovationRoundCreationRequest) =>
    apiClient.post<ApiInnovationRoundCreationResponse>("/api/innovation-rounds", body),

  /** PUT /api/innovation-rounds/{id} */
  update: (id: string, body: InnovationRoundCreationRequest) =>
    apiClient.put<ApiInnovationRoundCreationResponse>(`/api/innovation-rounds/${id}`, body),

  activate: (id: string) =>
    apiClient.patch<ApiInnovationRoundCreationResponse>(`/api/innovation-rounds/${id}/activate`),

  /** DELETE /api/innovation-rounds/{id} */
  delete: (id: string) => apiClient.delete<ApiResponse<void>>(`/api/innovation-rounds/${id}`),
};
