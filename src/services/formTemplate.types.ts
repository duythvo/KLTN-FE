import type { ApiResponse } from "./auth.types";

// ─── Enums ────────────────────────────────────────────────────────────────────

export type TemplateStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";

export type FieldType =
  | "TEXT"
  | "LONG_TEXT"
  | "TEXTAREA"
  | "NUMBER"
  | "DATE"
  | "CHECKBOX"
  | "RADIO"
  | "DROPDOWN"
  | "SELECT"
  | "FILE"
  | "IMAGE"
  | "TABLE"
  | "RICH_TEXT";

/** Variable type used in the docx-token engine (subset of FieldType) */
export type VarType = "TEXT" | "NUMBER" | "DATE" | "IMAGE" | "TABLE" | "FILE";

// ─── Placeholder scanning ────────────────────────────────────────────────────

export interface PlaceholderInfo {
  rawPlaceholder: string;
  cleanKey: string;
  suggestedFieldKey: string;
  syntax: "CURLY_BRACES" | "SQUARE_BRACKETS";
  contextType: "PARAGRAPH" | "TABLE_CELL" | "HEADER" | "FOOTER";
}

// ─── Highlight-to-token (Visual Editor) ──────────────────────────────────────

/** Sent by the FE when admin highlights text and creates a variable */
export interface HighlightRequest {
  selectedText: string;
  paragraphContextBefore: string;
  paragraphContextAfter: string;
  occurrenceIndex: number;
  varKey: string;
  label: string;
  type: VarType;
  required: boolean;
  maxLength?: number;
  tableColumnsJson?: string;
}

/** Table column definition for TABLE-type variables */
export interface TableColumnDef {
  key: string;
  label: string;
  type: VarType;
}

/** Variable as returned by the backend after token injection */
export interface TemplateVariableResponse {
  id: string;
  varKey: string;
  label: string;
  type: VarType;
  required: boolean;
  maxLength?: number;
  orderIndex: number;
  tableColumns?: TableColumnDef[];
}

// ─── Response shapes ─────────────────────────────────────────────────────────

export interface FormFieldResponse {
  id: string;
  fieldKey: string;
  label: string;
  fieldType: FieldType;
  required: boolean;
  orderIndex: number;
  maxLength?: number;
  placeholder?: string;
  description?: string;
  defaultValue?: string;
  /** JSON string: [{"value":"...","label":"..."}] */
  options?: string;
  /** JSON string: [{"key":"...","label":"...","type":"..."}] */
  tableColumns?: string;
}

export interface FormTemplateDetailResponse {
  id: string;
  name: string;
  description?: string;
  originalFileName: string;
  status: TemplateStatus;
  templateType?: string;
  targetAudience?: string;
  isLibraryTemplate?: boolean;
  innovationRoundId?: string;
  innovationRoundName?: string;
  createdAt: string;
  updatedAt?: string;
  createdBy?: string;
  fields: FormFieldResponse[];
}

export interface FormTemplateListResponse {
  id: string;
  name: string;
  description?: string;
  originalFileName: string;
  status: TemplateStatus;
  templateType?: string;
  targetAudience?: string;
  isLibraryTemplate?: boolean;
  fieldCount: number;
  createdAt: string;
  createdBy?: string;
}

export interface FormTemplateUploadResponse {
  id: string;
  name: string;
  originalFileName: string;
  status: TemplateStatus;
  placeholders: PlaceholderInfo[];
}

// ─── Request shapes ──────────────────────────────────────────────────────────

export interface FormFieldConfigRequest {
  fieldKey: string;
  label: string;
  fieldType: FieldType;
  required: boolean;
  orderIndex?: number;
  placeholder?: string;
  description?: string;
  defaultValue?: string;
  options?: string; // JSON string for SELECT options
  tableColumns?: string; // JSON string for TABLE columns
}

export interface VisualReplacementRequest {
  originalText: string;
  fieldKey: string;
  type: "TEXT" | "TABLE" | "REPEATING";
  replaceOriginal?: boolean;
  occurrenceIndex?: number;
  contextBefore?: string;
  contextAfter?: string;
}

// ─── Typed API response aliases ──────────────────────────────────────────────

export type ApiFormTemplateUploadResponse =
  ApiResponse<FormTemplateUploadResponse>;
export type ApiFormTemplateDetailResponse =
  ApiResponse<FormTemplateDetailResponse>;
export type ApiFormTemplateListResponse =
  ApiResponse<FormTemplateListResponse[]>;
export type ApiPlaceholderListResponse = ApiResponse<PlaceholderInfo[]>;
export type ApiTemplateVariableListResponse =
  ApiResponse<TemplateVariableResponse[]>;
