import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type { MarkerTemplateSaveRequest, MarkerTemplateUploadResponse, TemplateVersionInfo, V3UpgradeResponse } from "@/services/formTemplate.types";
import type { DocumentGenerateResponse } from "@/services/templateField.types";

/** `original` null: a new v3 version whose original is unchanged (metadata.originalSha256 names it, not uploaded again). */
export function markerTemplateMultipart(metadata: MarkerTemplateSaveRequest, original: File | null, compiled: Blob): FormData {
  const data = new FormData();
  data.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  if (original) data.append("original", original);
  data.append("compiled", compiled, "compiled.docx");
  return data;
}

export const markerTemplateApi = {
  savedInput: (id: string, documentId: string) => apiClient.get<ApiResponse<{templateId: string; version: TemplateVersionInfo; values: Record<string, unknown>}>>(`/api/form-templates/${id}/marker-documents/${documentId}/input`),
  upgrade: (id: string, metadata: MarkerTemplateSaveRequest, original: File, compiled: Blob, ignoredLegacy: string[]) => {
    const body=markerTemplateMultipart(metadata,original,compiled);body.append("confirmed","true");ignoredLegacy.forEach(name=>body.append("ignoredLegacy",name));
    return apiClient.post<ApiResponse<MarkerTemplateUploadResponse>>(`/api/form-templates/${id}/marker-upgrade`,body);
  },
  generate: (id: string, versionId: string, values: Record<string, unknown>, missingPolicy: "blank" | "error" = "blank") =>
    apiClient.post<ApiResponse<DocumentGenerateResponse>>(`/api/form-templates/${id}/marker-generate`, { versionId, values, missingPolicy }),
  /** Filled document for an on-screen preview; nothing is stored. */
  preview: (id: string, versionId: string, values: Record<string, unknown>) =>
    apiClient.post<Blob>(`/api/form-templates/${id}/marker-preview`, { versionId, values, missingPolicy: "blank" }, { responseType: "blob" }),
  create: (metadata: MarkerTemplateSaveRequest, original: File, compiled: Blob) =>
    apiClient.post<ApiResponse<MarkerTemplateUploadResponse>>("/api/form-templates/marker", markerTemplateMultipart(metadata, original, compiled)),
  addVersion: (id: string, metadata: MarkerTemplateSaveRequest, original: File | null, compiled: Blob) =>
    apiClient.post<ApiResponse<MarkerTemplateUploadResponse>>(`/api/form-templates/${id}/marker-versions`, markerTemplateMultipart(metadata, original, compiled)),
  /** "Nâng cấp lên v3": v2 markers → Word content controls (dryRun only reports). */
  upgradeToV3: (id: string, dryRun: boolean) =>
    apiClient.post<ApiResponse<V3UpgradeResponse>>(`/api/form-templates/${id}/v3-upgrade`, null, { params: { dryRun } }),
  versions: (id: string) => apiClient.get<ApiResponse<TemplateVersionInfo[]>>(`/api/form-templates/${id}/marker-versions`),
  download: (id: string, versionId: string, kind: "original" | "compiled" | "legacy") =>
    apiClient.get<Blob>(`/api/form-templates/${id}/marker-versions/${versionId}/${kind}`, { responseType: "blob" }),
};
