import { apiClient } from "@/lib/axios";
import type { ApiFormTemplateDetailResponse, ApiFormTemplateListResponse } from "@/services/formTemplate.types";
import type { ApiResponse } from "@/services/auth.types";

/**
 * Template lifecycle (list, library, clone, activate, delete). Templates are made and edited in the v3 Word editor
 * and saved through markerApi (Word files + field schema).
 */
export const formTemplateApi = {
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
  delete: (templateId: string) =>
    apiClient.delete<ApiResponse<null>>(`/api/form-templates/${templateId}`),
  removeFromRound: (templateId: string, roundId: string) =>
    apiClient.delete<ApiResponse<null>>(`/api/form-templates/${templateId}/rounds/${roundId}`),

  /** A file attached to a "Tệp đính kèm" field of a form. */
  downloadAttachment: (token: string, signal?: AbortSignal) =>
    apiClient.get<Blob>(`/api/form-templates/attachments/${encodeURIComponent(token)}`, { responseType: "blob", signal }),
  uploadFile: (file: File, signal?: AbortSignal) => {
    const formData = new FormData();
    formData.append("file", file, file.name);
    return apiClient.post<ApiResponse<{ fileName: string; fileKey: string; fileToken: string; fileUrl: string }>>(
      "/api/form-templates/upload-file",
      formData,
      { signal }
    );
  },
};
