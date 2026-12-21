import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type {
  DocumentGenerateResponse,
  MarkerTemplateSaveRequest,
  MarkerTemplateUploadResponse,
  TemplateVersionInfo,
} from "@/services/formTemplate.types";

/** `original` null: phiên bản v3 mới giữ nguyên file gốc (metadata.originalSha256 chỉ định, không tải lại). */
export function markerTemplateMultipart(
  metadata: MarkerTemplateSaveRequest,
  original: File | null,
  compiled: Blob,
): FormData {
  const data = new FormData();
  data.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  if (original) data.append("original", original);
  data.append("compiled", compiled, "compiled.docx");
  return data;
}

/** API biểu mẫu v3: lưu phiên bản, đọc giá trị đã lưu, xem trước, tạo văn bản. */
export const markerTemplateApi = {
  savedInput: (id: string, documentId: string) =>
    apiClient.get<
      ApiResponse<{
        templateId: string;
        version: TemplateVersionInfo;
        context?: import("@/services/formTemplate.types").SourceContext;
        values: Record<string, unknown>;
      }>
    >(`/api/form-templates/${id}/marker-documents/${documentId}/input`),
  generate: (
    id: string,
    versionId: string,
    values: Record<string, unknown>,
    missingPolicy: "blank" | "error" = "blank",
    context?: import("@/services/formTemplate.types").SourceContext,
  ) =>
    apiClient.post<ApiResponse<DocumentGenerateResponse>>(`/api/form-templates/${id}/marker-generate`, {
      versionId,
      values,
      missingPolicy,
      context,
    }),
  /** Văn bản đã điền để xem trước trên màn hình; không lưu gì. */
  preview: (
    id: string,
    versionId: string,
    values: Record<string, unknown>,
    context?: import("@/services/formTemplate.types").SourceContext,
  ) =>
    apiClient.post<Blob>(
      `/api/form-templates/${id}/marker-preview`,
      { versionId, values, missingPolicy: "blank", context },
      { responseType: "blob" },
    ),
  create: (metadata: MarkerTemplateSaveRequest, original: File, compiled: Blob) =>
    apiClient.post<ApiResponse<MarkerTemplateUploadResponse>>(
      "/api/form-templates/marker",
      markerTemplateMultipart(metadata, original, compiled),
    ),
  addVersion: (id: string, metadata: MarkerTemplateSaveRequest, original: File | null, compiled: Blob) =>
    apiClient.post<ApiResponse<MarkerTemplateUploadResponse>>(
      `/api/form-templates/${id}/marker-versions`,
      markerTemplateMultipart(metadata, original, compiled),
    ),
  versions: (id: string) =>
    apiClient.get<ApiResponse<TemplateVersionInfo[]>>(`/api/form-templates/${id}/marker-versions`),
  download: (id: string, versionId: string, kind: "original" | "compiled") =>
    apiClient.get<Blob>(`/api/form-templates/${id}/marker-versions/${versionId}/${kind}`, { responseType: "blob" }),
};
