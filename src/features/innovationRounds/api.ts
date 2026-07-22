import { apiClient } from "@/lib/axios";
import type {
  ApiInnovationRoundPageResponse,
  ApiInnovationRoundCreationResponse,
  InnovationRoundCreationRequest,
} from "@/services/innovationRound.types";

export const innovationRoundApi = {
  /** GET /api/innovation-rounds — paginated, filtered */
  getAll: (params?: {
    keyword?: string;
    status?: string;
    year?: string;
    active?: boolean;
    page?: number;
    size?: number;
  }) =>
    apiClient.get<ApiInnovationRoundPageResponse>("/api/innovation-rounds", { params }),

  /** GET /api/innovation-rounds/{id} */
  getById: (id: string) =>
    apiClient.get<ApiInnovationRoundCreationResponse>(`/api/innovation-rounds/${id}`),

  /** POST /api/innovation-rounds */
  create: (body: InnovationRoundCreationRequest) =>
    apiClient.post<ApiInnovationRoundCreationResponse>("/api/innovation-rounds", body),
};
