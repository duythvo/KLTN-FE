import { apiClient } from "@/lib/axios";
import type {
  ApiCouncilResponse,
  ApiCouncilPageResponse,
  ApiCouncilInnovationPageResponse,
  ApiCouncilResultListResponse,
  ApiCouncilScoreResponse,
  ApiCouncilDecisionResponse,
  ApiCouncilAssignResponse,
  CouncilCreateRequest,
  CouncilUpdateRequest,
  CouncilScoreRequest,
  CouncilDecisionRequest,
  CouncilScoringContext,
} from "@/services/council.types";
import type { ApiResponse } from "@/services/auth.types";

export const councilApi = {
  voteSummary: (councilId: string, innovationId: string) =>
    apiClient.get<ApiResponse<import("@/services/council.types").SchoolVoteSummary>>(`/api/councils/${councilId}/innovations/${innovationId}/vote-summary`),
  vote: (councilId: string, innovationId: string, body: { approved: boolean; reason?: string }) =>
    apiClient.post<ApiResponse<import("@/services/council.types").SchoolVoteSummary>>(`/api/councils/${councilId}/innovations/${innovationId}/vote`, body),
  /** 1. Create department-level council — POST /api/councils/department */
  createDepartment: (body: CouncilCreateRequest) =>
    apiClient.post<ApiCouncilResponse>("/api/councils/department", body),

  /** 1. Create university-level council — POST /api/councils/university */
  createUniversity: (body: CouncilCreateRequest) =>
    apiClient.post<ApiCouncilResponse>("/api/councils/university", body),

  /** 2. GET /api/councils — paginated, filtered */
  getAll: (params?: {
    level?: string;
    departmentId?: string;
    roundId?: string;
    status?: string;
    keyword?: string;
    active?: boolean;
    page?: number;
    size?: number;
  }) => apiClient.get<ApiCouncilPageResponse>("/api/councils", { params }),

  /** 3. GET /api/councils/my-councils — paginated list for current logged-in user */
  getMyCouncils: (params?: { page?: number; size?: number; roundId?:string; level?:string }) =>
    apiClient.get<ApiCouncilPageResponse>("/api/councils/my-councils", { params }),

  /** GET /api/councils/{councilId} */
  getById: (id: string) =>
    apiClient.get<ApiCouncilResponse>(`/api/councils/${id}`),

  /** PUT /api/councils/{councilId} */
  update: (id: string, body: CouncilUpdateRequest) =>
    apiClient.put<ApiCouncilResponse>(`/api/councils/${id}`, body),

  /** 4. POST /api/councils/{councilId}/innovations/assign — Assign innovations to council */
  assignInnovations: (councilId: string, body: { innovationIds: string[] }) =>
    apiClient.post<ApiCouncilAssignResponse>(
      `/api/councils/${councilId}/innovations/assign`,
      body
    ),

  /** GET /api/councils/{councilId}/innovations */
  getInnovations: (
    councilId: string,
    params?: { page?: number; size?: number; keyword?: string; status?: string }
  ) =>
    apiClient.get<ApiCouncilInnovationPageResponse>(
      `/api/councils/${councilId}/innovations`,
      { params }
    ),

  /** 5. POST /api/councils/{councilId}/innovations/{innovationId}/scores */
  scoreInnovation: (
    councilId: string,
    innovationId: string,
    body: CouncilScoreRequest
  ) =>
    apiClient.post<ApiCouncilScoreResponse>(
      `/api/councils/${councilId}/innovations/${innovationId}/scores`,
      body
    ),

  /** 6. POST /api/councils/{councilId}/complete — Complete / Close council */
  getScoringContext: (councilId: string, innovationId: string) =>
    apiClient.get<ApiResponse<CouncilScoringContext>>(
      `/api/councils/${councilId}/innovations/${innovationId}/scoring-context`
    ),

  updateScore: (councilId: string, innovationId: string, scoreId: string, body: CouncilScoreRequest) =>
    apiClient.put<ApiCouncilScoreResponse>(
      `/api/councils/${councilId}/innovations/${innovationId}/scores/${scoreId}`, body
    ),

  completeCouncil: (councilId: string) =>
    apiClient.post<ApiCouncilResponse>(`/api/councils/${councilId}/complete`),

  /** 7. POST /api/councils/{councilId}/innovations/{innovationId}/decision — Make approval/rejection decision */
  makeDecision: (
    councilId: string,
    innovationId: string,
    body: CouncilDecisionRequest
  ) =>
    apiClient.post<ApiCouncilDecisionResponse>(
      `/api/councils/${councilId}/innovations/${innovationId}/decision`,
      body
    ),


  /** GET /api/councils/{councilId}/results */
  getResults: (councilId: string) =>
    apiClient.get<ApiCouncilResultListResponse>(`/api/councils/${councilId}/results`),

  /** POST /api/councils/{councilId}/members — Thêm thành viên vào hội đồng */
  addMember: (councilId: string, body: { userId: string; role: string }) =>
    apiClient.post<ApiCouncilResponse>(`/api/councils/${councilId}/members`, body),

  /** DELETE /api/councils/{councilId}/members/{userId} — Xóa thành viên khỏi hội đồng */
  /** Sáng kiến chưa có hội đồng cùng cấp trong đợt — chọn tay vào hội đồng này (kèm cảnh báo tác giả trong HĐ). */
  assignable: (councilId: string) =>
    apiClient.get<ApiResponse<import("@/services/council.types").AssignableInnovation[]>>(`/api/councils/${councilId}/assignable-innovations`),

  /** Luân chuyển thành viên chưa chấm sang hội đồng khác cùng cấp, cùng đợt. */
  moveMember: (councilId: string, userId: string, body: { targetCouncilId: string; role?: string }) =>
    apiClient.post<ApiCouncilResponse>(`/api/councils/${councilId}/members/${userId}/move`, body),

  removeMember: (councilId: string, userId: string) =>
    apiClient.delete<ApiCouncilResponse>(`/api/councils/${councilId}/members/${userId}`),

  /** Phiếu chấm lệch + độ lệch hệ thống từng thành viên (người quản lý hội đồng). */
  getDeviations: (councilId: string) =>
    apiClient.get<ApiResponse<import("@/services/council.types").CouncilDeviationResponse>>(`/api/councils/${councilId}/deviations`),
  requestRescore: (councilId: string, scoreId: string, reason: string) =>
    apiClient.post<ApiCouncilScoreResponse>(`/api/councils/${councilId}/scores/${scoreId}/request-rescore`, { reason }),
  acceptDeviation: (councilId: string, scoreId: string, reason: string) =>
    apiClient.post<ApiCouncilScoreResponse>(`/api/councils/${councilId}/scores/${scoreId}/accept-deviation`, { reason }),

  /** Đề xuất chia hội đồng (không ghi dữ liệu). */
  plan: (body: import("@/services/council.types").CouncilPlanRequest) =>
    apiClient.post<ApiResponse<import("@/services/council.types").CouncilPlanResponse>>("/api/councils/plan", body),
  /** Tạo nhiều hội đồng theo phương án. */
  createBatch: (body: import("@/services/council.types").CouncilBatchRequest) =>
    apiClient.post<ApiResponse<import("@/services/council.types").CouncilResponse[]>>("/api/councils/batch", body),
  /** Chuyển tay một bài chưa ai chấm sang hội đồng khác cùng cấp / đợt (/ khoa). */
  moveInnovation: (councilId: string, innovationId: string, targetCouncilId: string) =>
    apiClient.post<ApiResponse<import("@/services/council.types").CouncilResponse>>(`/api/councils/${councilId}/innovations/${innovationId}/move`, { targetCouncilId }),
  /** Kết quả các hội đồng đã đóng: số liệu từng hội đồng + bảng xếp hạng (lọc ở server). */
  resultsSummary: (params: { level: import("@/services/council.types").ReviewCouncilLevel; roundId?: string; departmentId?: string; keyword?: string; result?: "PASSED" | "FAILED" }) =>
    apiClient.get<ApiResponse<import("@/services/council.types").CouncilResultsSummary>>("/api/councils/results-summary", { params }),
  /** Chia sáng kiến đang chờ đều vào các hội đồng đang hoạt động (rebalance: xếp lại cả bài chưa ai chấm). */
  distribute: (body: { level: import("@/services/council.types").ReviewCouncilLevel; roundId: string; departmentId?: string; rebalance?: boolean }) =>
    apiClient.post<ApiResponse<{ assigned: number; moved: number; warnings: string[] }>>("/api/councils/distribute", body),

  /** GET /api/councils/{councilId}/innovations/{innovationId}/scores — Danh sách phiếu chấm chi tiết */
  getInnovationScores: (councilId: string, innovationId: string) =>
    apiClient.get<any>(`/api/councils/${councilId}/innovations/${innovationId}/scores`),
};
