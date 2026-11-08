import { apiClient } from "@/lib/axios";
import type {
  ApiFormTemplateUploadResponse,
  ApiFormTemplateDetailResponse,
  ApiFormTemplateListResponse,
  ApiPlaceholderListResponse,
  FormFieldConfigRequest,
  VisualReplacementRequest,
  PlaceholderInfo,
} from "@/services/formTemplate.types";
import type { ApiResponse } from "@/services/auth.types";
import type {
  TemplateFieldSaveRequest,
  TemplateFieldPositionUpdateRequest,
  ApiTemplateFieldListResponse,
  ApiTemplateFieldResponse,
  ApiDocumentGenerateResponse,
} from "@/services/templateField.types";

export const formTemplateApi = {
  upload: (
    innovationRoundId: string | undefined | null,
    name: string,
    file: File,
    templateType?: string,
    targetAudience?: string
  ) => {
    const formData = new FormData();
    formData.append("file", file);
    if (innovationRoundId && innovationRoundId.trim() !== "") {
      formData.append("innovationRoundId", innovationRoundId);
    }
    formData.append("name", name);
    if (templateType) formData.append("templateType", templateType);
    if (targetAudience) formData.append("targetAudience", targetAudience);
    return apiClient.post<ApiFormTemplateUploadResponse>(
      "/api/form-templates/upload",
      formData
    );
  },

  toggleLibrary: (templateId: string, isLibrary: boolean = true) =>
    apiClient.put<ApiFormTemplateDetailResponse>(
      `/api/form-templates/${templateId}/toggle-library`,
      null,
      { params: { isLibrary } }
    ),

  /** GET /api/form-templates/all — every template (library and rounds) with its engine version */
  getAll: () =>
    apiClient.get<ApiFormTemplateListResponse>("/api/form-templates/all"),

  getLibraryTemplates: () =>
    apiClient.get<ApiFormTemplateListResponse>("/api/form-templates/library"),

  cloneToRound: (templateId: string, targetRoundId: string) =>
    apiClient.post<ApiFormTemplateDetailResponse>(
      `/api/form-templates/${templateId}/clone-to-round/${targetRoundId}`
    ),

  clone: (templateId: string, targetRoundId?: string | null) => {
    if (targetRoundId && targetRoundId.trim() !== "" && targetRoundId !== "library") {
      return apiClient.post<ApiFormTemplateDetailResponse>(
        `/api/form-templates/${templateId}/clone-to-round/${targetRoundId}`
      );
    }
    return apiClient.post<ApiFormTemplateDetailResponse>(
      `/api/form-templates/${templateId}/clone`
    );
  },

  configureFields: (templateId: string, fields: FormFieldConfigRequest[]) =>
    apiClient.put<ApiFormTemplateDetailResponse>(
      `/api/form-templates/${templateId}/fields`,
      fields
    ),

  activate: (templateId: string) =>
    apiClient.post<ApiResponse<null>>(
      `/api/form-templates/${templateId}/activate`
    ),

  getById: (templateId: string) =>
    apiClient.get<ApiFormTemplateDetailResponse>(
      `/api/form-templates/${templateId}`
    ),

  getByRound: (innovationRoundId: string) =>
    apiClient.get<ApiFormTemplateListResponse>("/api/form-templates", {
      params: { innovationRoundId },
    }),

  rescanPlaceholders: (templateId: string) =>
    apiClient.get<ApiPlaceholderListResponse>(
      `/api/form-templates/${templateId}/placeholders`
    ),

  delete: (templateId: string) =>
    apiClient.delete<ApiResponse<null>>(`/api/form-templates/${templateId}`),

  download: (id: string) =>
    apiClient.get(`/api/form-templates/${id}/download`, { responseType: "blob" }),

  /** @deprecated Use saveRunField instead */
  applyVisualEditor: (id: string, requests: VisualReplacementRequest[]) =>
    apiClient.post<ApiResponse<PlaceholderInfo[]>>(
      `/api/form-templates/${id}/apply-visual-editor`,
      requests
    ),

  // ── Run-level field engine ────────────────────────────────────────────────

  getPreviewRuns: (templateId: string) =>
    apiClient.get<string>(`/api/form-templates/${templateId}/preview-runs`, {
      transformResponse: [(data: string) => data],
    }),

  saveRunField: (templateId: string, req: Omit<TemplateFieldSaveRequest, "templateId">) =>
    apiClient.post<ApiTemplateFieldResponse>(
      `/api/form-templates/${templateId}/fields/run`,
      { ...req, templateId }
    ),

  updateRunField: (
    templateId: string,
    fieldId: string,
    req: Omit<TemplateFieldSaveRequest, "templateId">
  ) =>
    apiClient.put<ApiTemplateFieldResponse>(
      `/api/form-templates/${templateId}/fields/run/${fieldId}`,
      { ...req, templateId }
    ),

  getRunFields: (templateId: string) =>
    apiClient.get<ApiTemplateFieldListResponse>(
      `/api/form-templates/${templateId}/fields/run`
    ),

  deleteRunField: (templateId: string, fieldId: string) =>
    apiClient.delete<ApiResponse<null>>(
      `/api/form-templates/${templateId}/fields/run/${fieldId}`
    ),

  clearAllRunFields: (templateId: string) =>
    apiClient.delete<ApiResponse<null>>(
      `/api/form-templates/${templateId}/fields/run/clear-all`
    ),

  saveWordContent: (templateId: string, htmlContent: string) =>
    apiClient.post<ApiResponse<null>>(
      `/api/form-templates/${templateId}/content`,
      { htmlContent }
    ),

  updateFieldPosition: (
    templateId: string,
    fieldId: string,
    pos: TemplateFieldPositionUpdateRequest
  ) =>
    apiClient.put<ApiTemplateFieldResponse>(
      `/api/form-templates/${templateId}/fields/run/${fieldId}/position`,
      pos
    ),

  generateV2: (templateId: string, data: Record<string, unknown>) =>
    apiClient.post<ApiDocumentGenerateResponse>(
      `/api/form-templates/${templateId}/generate-v2`,
      data
    ),

  getDocPresignedUrl: (docId: string, format: "docx" | "pdf" = "docx") =>
    apiClient.get<ApiResponse<string>>(`/api/documents/${docId}/presigned-url`, {
      params: { format },
    }),

  uploadImage: (file: File | Blob) => {
    const formData = new FormData();
    formData.append("file", file, file instanceof File ? file.name : "signature.png");
    return apiClient.post<ApiResponse<{ fileKey: string; url: string }>>(
      "/api/form-templates/upload-image",
      formData
    );
  },

  uploadFile: (file: File) => {
    const formData = new FormData();
    formData.append("file", file, file.name);
    return apiClient.post<ApiResponse<{ fileName: string; fileKey: string; fileUrl: string }>>(
      "/api/form-templates/upload-file",
      formData
    );
  },
};
