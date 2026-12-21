import type { ApiResponse } from "./auth.types";

/** Field schema of a template (shared with KLTN-BE MarkerFieldSchema). */
export const MARKER_FIELD_TYPES = [
  "text",
  "textarea",
  "date",
  "number",
  "currency",
  "tel",
  "email",
  "idNumber",
  "select",
  "radio",
  "checkbox",
  "signature",
  "table",
  "image",
  "file",
  "repeat",
] as const;
export type MarkerFieldType = (typeof MARKER_FIELD_TYPES)[number];
export interface FieldTextStyle {
  fontSizePt?: 12 | 13;
  lineSpacing?: number;
}
/** Frontend source operation, materialized as w:pPr in the compiled DOCX. */
export interface SignatureSlotSpacing {
  heightPt: number;
  beforePt: number;
  afterPt: number;
}

export interface FieldSource {
  kind: "innovation" | "user" | "reference" | "score" | "innovations" | "system" | "authors" | "author";
  key?: string;
  templateId?: string;
  paths?: string[];
  displayFormat?: string;
  statuses?: string[];
  isScore?: boolean;
  roundId?: string;
  criterionId?: string;
  /** kind "system": parameters of the catalog entry (danh hiệu, mốc, phạm vi…). */
  params?: Record<string, string>;
}
export interface SourceContext {
  innovationId?: string | null;
  roundId?: string | null;
  departmentId?: string | null;
  rowBindings?: Record<string, string[]>;
  /** Biểu mẫu đánh giá viên chức / thi đua: đợt, người (hoặc phiếu), hồ sơ thi đua đơn vị. */
  periodId?: string | null;
  userId?: string | null;
  evaluationId?: string | null;
  dossierId?: string | null;
  /** Chỉ lấy các sáng kiến này vào danh sách sáng kiến (vd. Mẫu 3 lập từ các sáng kiến đã chọn). */
  innovationIds?: string[] | null;
}
/** Ô chữ ký: ai ký và ở bước thứ mấy của luồng ký (cùng bước = ký song song). */
export type SignerKind = "CREATOR" | "SUBJECT" | "MEETING_SECRETARY" | "UNIT_ROLE" | "SCHOOL_ROLE" | "PICK";
export interface FieldSigner {
  kind: SignerKind;
  role?: string;
  step: number;
}
export interface SourceIssue {
  path: string;
  message: string;
  required: boolean;
}
export interface ResolvedSources {
  values: Record<string, unknown>;
  context: SourceContext;
  warnings: SourceIssue[];
  lockedPaths: string[];
}
export interface FieldSchema {
  source?: FieldSource;
  name: string;
  label: string;
  placeholder?: string;
  type: MarkerFieldType;
  required?: boolean;
  options?: string[];
  /** Stable marker keys, parallel to options; labels may change without moving a slot. */
  optionKeys?: string[];
  /** Table columns or repeat-group child fields; fixed text stays in the DOCX. */
  columns?: FieldSchema[];
  repeatable?: boolean;
  pattern?: string;
  format?: string;
  signature?: { widthPt?: number; align?: "left" | "center" | "right" };
  textStyle?: FieldTextStyle;
  confidence: number;
  smartType?: string;
  userFieldKey?: string;
  /** Number / currency bounds (inclusive). */
  min?: number;
  max?: number;
  /** Validation preset picked in the editor (label only; the rule is type + pattern + options + min/max). */
  preset?: string;
  signer?: FieldSigner;
  /** Read-only, computed from other fields: "sum" = tổng; "pick" = chọn 1 mức (only one source filled, its value). */
  compute?: { op: "sum" | "pick"; of: string[] };
  /** Filled by the signer of this step of the signing flow (cột BGH chấm…), not by the sender. */
  fillStep?: number;
  /** Mục của văn bản (vd. "I. Thông tin chung"): form nhập gom các ô cùng mục vào một thẻ. Chỉ dùng hiển thị. */
  section?: string;
}

/** Engine v3: how a variable sits on the page (stored client-side only; the DOCX is the source of truth). */
export type V3Placement = "inline" | "floating";
export type V3WrapType = "Inline" | "Square" | "Tight" | "Through" | "TopAndBottom" | "None";
/** Layout of a text variable: inline in the line, or a floating text box (Behind = behind the text). */
export type V3TextWrap = "Inline" | "Square" | "TopAndBottom" | "None" | "Behind";

export type TemplateEngineVersion = "v1" | "v2" | "v3";

/**
 * Only v3 (Word content controls) is supported. "v1"/"v2" may still be reported for templates stored before those
 * engines were removed: they are shown as such and made again on v3.
 */
export function isV3Engine(engine?: TemplateEngineVersion | null): engine is "v3" {
  return engine === "v3";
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
}

export interface MarkerTemplateSaveRequest {
  name: string;
  description?: string;
  innovationRoundId?: string | null;
  templateType?: string;
  targetAudience?: string;
  engineVersion: "v3";
  schemaVersion: 2;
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

/** Result of generating a document from a template. */
export interface DocumentGenerateResponse {
  generatedDocumentId: string;
  docxPresignedUrl: string;
  pdfPresignedUrl?: string;
}

// ─── Typed API response aliases ──────────────────────────────────────────────

export type ApiFormTemplateDetailResponse = ApiResponse<FormTemplateDetailResponse>;
export type ApiFormTemplateListResponse = ApiResponse<FormTemplateListResponse[]>;
