import type { ApiResponse } from "./auth.types";

export type TemplateFieldDataType = "TEXT" | "NUMBER" | "DATE" | "TABLE" | "IMAGE";

export type WordWrapMode =
  | "inline"
  | "square"
  | "tight"
  | "through"
  | "top-bottom"
  | "behind"
  | "front";


export interface ImageFieldConfig {
  width: number;
  height: number;
  wrapMode?: WordWrapMode;
  left?: number;
  top?: number;
  align?: "left" | "center" | "right";
}

export interface TemplateFieldPositionUpdateRequest {
  paragraphIndex?: number;
  runIndex?: number;
  startOffset?: number;
  endOffset?: number;
  tableIndex?: number;
  tableRowIndex?: number;
  tableColumns?: string;
}

export interface TemplateFieldSaveRequest {
  templateId: string;
  fieldKey: string;
  label: string;
  dataType: TemplateFieldDataType;
  // TEXT/NUMBER/DATE/IMAGE
  paragraphIndex?: number;
  runIndex?: number;
  startOffset?: number;
  endOffset?: number;
  // TABLE
  tableIndex?: number;
  tableRowIndex?: number;
  tableColumns?: string; // JSON
}

export interface TemplateFieldResponse {
  id: string;
  fieldKey: string;
  label: string;
  dataType: TemplateFieldDataType;
  paragraphIndex: number;
  runIndex: number;
  startOffset: number;
  endOffset: number;
  tableIndex?: number;
  tableRowIndex?: number;
  tableColumns?: string;
}

export interface DocumentGenerateResponse {
  generatedDocumentId: string;
  docxPresignedUrl: string;
  pdfPresignedUrl?: string;
}

export type ApiTemplateFieldListResponse = ApiResponse<TemplateFieldResponse[]>;
export type ApiTemplateFieldResponse = ApiResponse<TemplateFieldResponse>;
export type ApiDocumentGenerateResponse = ApiResponse<DocumentGenerateResponse>;
