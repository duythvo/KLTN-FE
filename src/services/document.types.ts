import type { ApiResponse } from "./auth.types";

// ─── Dạng request ────────────────────────────────────────────────────────────────────────

/** Yêu cầu tạo văn bản từ biểu mẫu. */
export interface DocumentGenerateRequest {
  innovationId: string;
  formTemplateId: string;
  templateVersionId?: string;
  formData: Record<string, unknown>;
}

// ─── Dạng response ───────────────────────────────────────────────────────────────────────

/** Một văn bản đã tạo. */
export interface DocumentInstanceResponse {
  id: string;
  templateId: string;
  formDataJson: string;
  generatedFileKey: string;
  version: number;
  createdAt: string;
  generatedBy?: string;
}

// ─── Kiểu response API đặt sẵn ─────────────────────────────────────────────────────

/** Response tạo văn bản (id văn bản). */
export type ApiDocumentGenerateResponse = ApiResponse<string>;
/** Response một văn bản đã tạo. */
export type ApiDocumentInstanceResponse = ApiResponse<DocumentInstanceResponse>;
/** Response danh sách văn bản đã tạo. */
export type ApiDocumentInstanceListResponse = ApiResponse<DocumentInstanceResponse[]>;
