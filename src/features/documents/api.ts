import { apiClient } from "@/lib/axios";
import type {
  DocumentGenerateRequest,
  ApiDocumentGenerateResponse,
  ApiDocumentInstanceResponse,
  ApiDocumentInstanceListResponse,
} from "@/services/document.types";

export const documentApi = {
  /** POST /api/documents/generate — Submit form data and get generated document ID */
  generate: (request: DocumentGenerateRequest) =>
    apiClient.post<ApiDocumentGenerateResponse>(
      "/api/documents/generate",
      request
    ),

  /** Download URL for a generated document */
  getDownloadUrl: (documentId: string) =>
    `${apiClient.defaults.baseURL}/api/documents/${documentId}/download`,

  // ─── Document Instance CRUD (edit-and-regenerate flow) ─────────────────────

  /**
   * POST /api/templates/{templateId}/instances
   * Create a new document instance from form data.
   * Returns the created instance with generated file info.
   */
  createInstance: (templateId: string, formData: FormData) =>
    apiClient.post<ApiDocumentInstanceResponse>(
      `/api/templates/${templateId}/instances`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    ),

  /**
   * GET /api/instances/{instanceId}
   * Fetch a document instance including its saved formDataJson.
   */
  getInstance: (instanceId: string) =>
    apiClient.get<ApiDocumentInstanceResponse>(
      `/api/documents/${instanceId}`
    ),

  /**
   * PUT /api/instances/{instanceId}
   * Resubmit form data → creates a new version (never mutates history).
   */
  updateInstance: (instanceId: string, formData: FormData) =>
    apiClient.put<ApiDocumentInstanceResponse>(
      `/api/instances/${instanceId}`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    ),

  /**
   * GET /api/instances/{instanceId}/download?format=docx|pdf
   * Download the generated document in the specified format.
   */
  downloadInstance: (instanceId: string, format: "docx" | "pdf" = "docx") =>
    apiClient.get(`/api/documents/${instanceId}/download`, {
      params: { format },
      responseType: "blob",
    }),

  /**
   * GET /api/templates/{templateId}/instances
   * List all instances for a template (for history/re-edit).
   */
  listInstances: (templateId: string) =>
    apiClient.get<ApiDocumentInstanceListResponse>(
      `/api/templates/${templateId}/instances`
    ),
};
