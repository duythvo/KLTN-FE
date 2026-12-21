import { apiClient } from "@/lib/axios";
import type {
  ApiInnovationResponse,
  ApiInnovationPageResponse,
  ApiInnovationStatisticsResponse,
  InnovationCreateRequest,
} from "@/services/innovation.types";
import type { ApiResponse } from "@/services/auth.types";
import type { InnovationRoundResponse } from "@/services/innovationRound.types";
import type { TemplateVersionInfo } from "@/services/formTemplate.types";

/** A file generated for an innovation from its round's templates (Mẫu 1, Mẫu 2…). */
export interface InnovationDocument {
  innovationId?: string;
  id: string;
  fileName: string;
  templateId: string | null;
  templateType: string | null;
  createdAt: string;
  /** Các file tác giả đính kèm trong biểu mẫu này; mở tại /form-attachments/{fileToken}. */
  attachments?: { fileName: string; fileToken: string }[];
}

/** API sáng kiến. */
export const innovationApi = {
  getSchoolPending: (params: {
    page?: number;
    size?: number;
    departmentId?: string;
    roundId?: string;
    keyword?: string;
  }) => apiClient.get<ApiInnovationPageResponse>("/api/innovations/school-pending", { params }),

  /** GET /api/innovations — danh sách có phân trang, có lọc (sáng kiến của tôi) */
  getMyInnovations: (params?: {
    page?: number;
    size?: number;
    status?: string;
    keyword?: string;
    roundId?: string;
    /** SCORE / NO_SCORE */
    scoreType?: string;
  }) => apiClient.get<ApiInnovationPageResponse>("/api/innovations", { params }),

  /** GET /api/innovations/department — danh sách có phân trang, có lọc cho quản trị khoa */
  getDepartmentInnovations: (params?: {
    page?: number;
    size?: number;
    roundId?: string;
    status?: string;
    keyword?: string;
    stage?: string;
  }) => apiClient.get<ApiInnovationPageResponse>("/api/innovations/department", { params }),

  /** GET /api/innovations/department/stage-counts — số sáng kiến của từng tab danh sách cấp Khoa */
  getDepartmentStageCounts: (params?: { roundId?: string }) =>
    apiClient.get<{ result: Record<string, number> }>("/api/innovations/department/stage-counts", { params }),

  /** GET /api/innovations/all — danh sách có phân trang, có lọc cho quản trị cấp Trường */
  getAllInnovations: (params?: {
    page?: number;
    size?: number;
    departmentId?: string;
    roundId?: string;
    status?: string;
    keyword?: string;
    stage?: string;
  }) => apiClient.get<ApiInnovationPageResponse>("/api/innovations/all", { params }),

  /** GET /api/innovations/all/stage-counts — số sáng kiến của từng tab danh sách cấp Trường */
  getSchoolStageCounts: (params?: { roundId?: string; departmentId?: string }) =>
    apiClient.get<{ result: Record<string, number> }>("/api/innovations/all/stage-counts", { params }),

  /** GET /api/innovations/{innovationId}/editable — tác giả còn sửa được (bản nháp, hoặc đã nộp mà còn trong hạn nộp) */
  canEdit: (id: string) => apiClient.get<{ result: boolean }>(`/api/innovations/${id}/editable`),
  /** GET /api/innovations/editable-submitted — id các bài đã nộp của tôi còn sửa được (còn hạn nộp, chưa vào hội đồng) */
  editableSubmitted: () => apiClient.get<{ result: string[] }>("/api/innovations/editable-submitted"),

  /** GET /api/innovations/{innovationId} */
  getById: (id: string) => apiClient.get<ApiInnovationResponse>(`/api/innovations/${id}`),

  /** POST /api/innovations */
  create: (body: InnovationCreateRequest) => apiClient.post<ApiInnovationResponse>("/api/innovations", body),

  /** PUT /api/innovations/{innovationId} */
  update: (id: string, body: InnovationCreateRequest) =>
    apiClient.put<ApiInnovationResponse>(`/api/innovations/${id}`, body),

  /** POST /api/innovations/{innovationId}/submit — đổi trạng thái DRAFT → SUBMITTED */
  submit: (id: string) => apiClient.post<ApiInnovationResponse>(`/api/innovations/${id}/submit`),

  /** GET /api/innovations/statistics — trả về Map<trạng thái, số lượng> */
  getStatistics: (params?: { scope?: string; roundId?: string; departmentId?: string }) =>
    apiClient.get<ApiInnovationStatisticsResponse>("/api/innovations/statistics", { params }),

  getStatisticsRecords: (params: {
    scope: string;
    stage: string;
    page?: number;
    size?: number;
    roundId?: string;
    departmentId?: string;
    keyword?: string;
  }) => apiClient.get<ApiInnovationPageResponse>("/api/innovations/statistics/records", { params }),

  /** GET /api/innovations/check-active-round */
  checkActiveRound: () => apiClient.get<ApiResponse<InnovationRoundResponse>>("/api/innovations/check-active-round"),

  /** GET /api/innovations/accepting-rounds — các đợt đang nhận hồ sơ */
  acceptingRounds: () => apiClient.get<ApiResponse<InnovationRoundResponse[]>>("/api/innovations/accepting-rounds"),

  /** GET /api/documents/innovation/{id} — the Mẫu 1 / Mẫu 2 files of an innovation */
  documents: (id: string) => apiClient.get<ApiResponse<InnovationDocument[]>>(`/api/documents/innovation/${id}`),

  documentInput: (documentId: string) =>
    apiClient.get<
      ApiResponse<{
        templateId: string;
        version: TemplateVersionInfo;
        context?: import("@/services/formTemplate.types").SourceContext;
        values: Record<string, unknown>;
      }>
    >(`/api/documents/${documentId}/input`),

  /** POST /api/documents/generate — điền một biểu mẫu cho sáng kiến (thay file trước đó) */
  generateDocument: (body: {
    innovationId: string;
    formTemplateId: string;
    templateVersionId: string;
    context?: import("@/services/formTemplate.types").SourceContext;
    formData: Record<string, unknown>;
    draft?: boolean;
  }) => apiClient.post<ApiResponse<string>>("/api/documents/generate", body),

  downloadDocument: (documentId: string, format: "docx" | "pdf") =>
    apiClient.get<Blob>(`/api/documents/${documentId}/download`, { params: { format }, responseType: "blob" }),

  /** DELETE /api/innovations/{innovationId} */
  delete: (id: string) => apiClient.delete<ApiResponse<void>>(`/api/innovations/${id}`),
};
