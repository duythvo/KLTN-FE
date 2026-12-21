import type { ApiResponse } from "./auth.types";

// ─── Request shapes ──────────────────────────────────────────────────────────

export interface DocumentGenerateRequest {
  innovationId: string;
  formTemplateId: string;
  templateVersionId?: string;
  formData: Record<string, unknown>;
}

// ─── Response shapes ─────────────────────────────────────────────────────────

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

export type ApiDocumentGenerateResponse = ApiResponse<string>;
export type ApiDocumentInstanceResponse = ApiResponse<DocumentInstanceResponse>;
export type ApiDocumentInstanceListResponse = ApiResponse<DocumentInstanceResponse[]>;
