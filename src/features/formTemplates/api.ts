import { apiClient } from "@/lib/axios";
import type {
  ApiFormTemplateUploadResponse,
  ApiFormTemplateDetailResponse,
  ApiFormTemplateListResponse,
  ApiPlaceholderListResponse,
  ApiTemplateVariableListResponse,
  FormFieldConfigRequest,
  PlaceholderInfo,
  VisualReplacementRequest,
  HighlightRequest,
  TemplateVariableResponse,
} from "@/services/formTemplate.types";
import type { ApiResponse } from "@/services/auth.types";

export const formTemplateApi = {
  /** POST /api/form-templates/upload — Upload a .docx template */
  upload: (innovationRoundId: string, name: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("innovationRoundId", innovationRoundId);
    formData.append("name", name);
    return apiClient.post<ApiFormTemplateUploadResponse>(
      "/api/form-templates/upload",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
  },

  /** PUT /api/form-templates/{id}/fields — Configure fields */
  configureFields: (templateId: string, fields: FormFieldConfigRequest[]) =>
    apiClient.put<ApiFormTemplateDetailResponse>(
      `/api/form-templates/${templateId}/fields`,
      fields
    ),

  /** POST /api/form-templates/{id}/activate — Activate template */
  activate: (templateId: string) =>
    apiClient.post<ApiResponse<null>>(
      `/api/form-templates/${templateId}/activate`
    ),

  /** GET /api/form-templates/{id} — Get template detail */
  getById: (templateId: string) =>
    apiClient.get<ApiFormTemplateDetailResponse>(
      `/api/form-templates/${templateId}`
    ),

  /** GET /api/form-templates?innovationRoundId={id} — List templates for a round */
  getByRound: (innovationRoundId: string) =>
    apiClient.get<ApiFormTemplateListResponse>("/api/form-templates", {
      params: { innovationRoundId },
    }),

  /** GET /api/form-templates/{id}/placeholders — Rescan placeholders */
  rescanPlaceholders: (templateId: string) =>
    apiClient.get<ApiPlaceholderListResponse>(
      `/api/form-templates/${templateId}/placeholders`
    ),

  /** DELETE /api/form-templates/{id} — Delete template */
  delete: (templateId: string) =>
    apiClient.delete<ApiResponse<null>>(`/api/form-templates/${templateId}`),

  /** POST /api/form-templates/{id}/apply-visual-editor */
  applyVisualEditor: (id: string, requests: VisualReplacementRequest[]) =>
    apiClient.post<ApiResponse<PlaceholderInfo[]>>(
      `/api/form-templates/${id}/apply-visual-editor`,
      requests
    ),

  /** GET /api/form-templates/{id}/download */
  download: (id: string) =>
    apiClient.get(`/api/form-templates/${id}/download`, { responseType: "blob" }),

  // ─── Highlight-to-token API (docx-token-engine) ────────────────────────────

  /**
   * GET /api/form-templates/{id}/preview-html
   * Returns mammoth.js-compatible HTML for the FE viewer.
   * The backend converts the template docx → HTML server-side.
   */
  getPreviewHtml: (templateId: string) =>
    apiClient.get<string>(`/api/form-templates/${templateId}/preview-html`, {
      transformResponse: [(data: string) => data], // return raw HTML, don't parse JSON
    }),

  /**
   * POST /api/form-templates/{id}/variables
   * Receives highlighted text context → backend injects ${token} into docx XML via docx4j.
   * Returns the updated variable list.
   */
  addVariable: (templateId: string, request: HighlightRequest) =>
    apiClient.post<ApiResponse<TemplateVariableResponse>>(
      `/api/form-templates/${templateId}/variables`,
      request
    ),

  /**
   * GET /api/form-templates/{id}/variables
   * Returns all configured variables for a template.
   */
  getVariables: (templateId: string) =>
    apiClient.get<ApiTemplateVariableListResponse>(
      `/api/form-templates/${templateId}/variables`
    ),

  /**
   * DELETE /api/form-templates/{id}/variables/{varId}
   * Removes a variable and restores original text in the compiled docx.
   */
  deleteVariable: (templateId: string, varId: string) =>
    apiClient.delete<ApiResponse<null>>(
      `/api/form-templates/${templateId}/variables/${varId}`
    ),
};
