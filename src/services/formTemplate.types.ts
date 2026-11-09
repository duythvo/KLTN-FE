import type { ApiResponse } from "./auth.types";

/** Marker engine contract. Legacy FieldType and DTOs remain unchanged. */
export const MARKER_FIELD_TYPES = [
  "text", "textarea", "date", "number", "currency", "tel", "email", "idNumber",
  "select", "radio", "checkbox", "signature", "table", "image", "file",
] as const;
export type MarkerFieldType = typeof MARKER_FIELD_TYPES[number];
export interface FieldTextStyle { fontSizePt?:12|13; lineSpacing?:number }
/** Frontend source operation, materialized as w:pPr in the compiled DOCX. */
export interface SignatureSlotSpacing { heightPt:number; beforePt:number; afterPt:number }

export interface FieldSchema {
  name: string;
  label: string;
  type: MarkerFieldType;
  required?: boolean;
  options?: string[];
  /** Stable marker keys, parallel to options; labels may change without moving a slot. */
  optionKeys?: string[];
  columns?: FieldSchema[];
  pattern?: string;
  format?: string;
  signature?: { widthPt?: number; align?: "left" | "center" | "right" };
  textStyle?: FieldTextStyle;
  confidence: number;
  smartType?: string;
  userFieldKey?: string;
}

/** Engine v3: how a variable sits on the page (stored client-side only; the DOCX is the source of truth). */
export type V3Placement = "inline" | "floating";
export type V3WrapType = "Inline" | "Square" | "Tight" | "Through" | "TopAndBottom" | "None";
/** Layout of a text variable: inline in the line, or a floating text box (Behind = behind the text). */
export type V3TextWrap = "Inline" | "Square" | "TopAndBottom" | "None" | "Behind";

export type TemplateEngineVersion = "v1" | "v2" | "v3";

/** v2 ({{marker}}) and v3 (Word content controls) both store original+compiled DOCX and a JSON field schema. */
export function isCompiledEngine(engine?: TemplateEngineVersion | null): engine is "v2" | "v3" {
  return engine === "v2" || engine === "v3";
}

export interface TemplateVersionInfo {
  id: string;
  versionNumber: number;
  engineVersion: TemplateEngineVersion;
  schemaVersion?: number;
  originalFilePath?: string;
  compiledFilePath?: string;
  originalSha256?: string;
  compiledSha256?: string;
  fieldsV2Json?: FieldSchema[];
  archived?: boolean;
  migrationReport?: { sourceVersionId: string; preservedNames: string[]; ignoredNames: string[] };
}

export interface MarkerTemplateSaveRequest {
  name: string;
  description?: string;
  innovationRoundId?: string | null;
  templateType?: string;
  targetAudience?: string;
  engineVersion: "v2" | "v3";
  /** v2 → 1, v3 → 2 */
  schemaVersion: 1 | 2;
  fields: FieldSchema[];
  /** SHA-256 (hex) of the original; with no "original" part the server reuses the previous version's original */
  originalSha256?: string;
}

export interface MarkerTemplateUploadResponse {
  id: string;
  name: string;
  status: TemplateStatus;
  version: TemplateVersionInfo;
}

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
  engineVersion?: TemplateEngineVersion;
  version?: TemplateVersionInfo;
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
  engineVersion?: TemplateEngineVersion;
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
  innovationRoundId?: string | null;
  innovationRoundName?: string | null;
}

/** Result of POST /api/form-templates/{id}/v3-upgrade ("Nâng cấp lên v3"); version is null for a dry run. */
export interface V3UpgradeResponse {
  templateId: string;
  convertedMarkers: number;
  fieldCount: number;
  warnings: string[];
  version: TemplateVersionInfo | null;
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
