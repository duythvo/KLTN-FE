import type { ApiResponse } from "./auth.types";

/** Schema trường của biểu mẫu (dùng chung với KLTN-BE MarkerFieldSchema). */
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
/** Kiểu trường biểu mẫu. */
export type MarkerFieldType = (typeof MARKER_FIELD_TYPES)[number];
/** Định dạng chữ của trường. */
export interface FieldTextStyle {
  fontSizePt?: 12 | 13;
  lineSpacing?: number;
}
/** Thao tác nguồn ở frontend, ghi thành w:pPr trong DOCX đã biên dịch. */
export interface SignatureSlotSpacing {
  heightPt: number;
  beforePt: number;
  afterPt: number;
}

/** Cấu hình nguồn dữ liệu của trường. */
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
/** Ngữ cảnh lấy dữ liệu nguồn (đợt, khoa, sáng kiến…). */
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
/** Người ký của trường chữ ký và bước ký. */
export interface FieldSigner {
  kind: SignerKind;
  role?: string;
  step: number;
}
/** Một vấn đề khi lấy dữ liệu nguồn. */
export interface SourceIssue {
  path: string;
  message: string;
  required: boolean;
}
/** Kết quả lấy dữ liệu nguồn. */
export interface ResolvedSources {
  values: Record<string, unknown>;
  context: SourceContext;
  warnings: SourceIssue[];
  lockedPaths: string[];
}
/** Schema một trường của biểu mẫu. */
export interface FieldSchema {
  source?: FieldSource;
  name: string;
  label: string;
  placeholder?: string;
  type: MarkerFieldType;
  required?: boolean;
  options?: string[];
  /** Khóa marker cố định, song song với options; nhãn đổi được mà không làm dời vị trí. */
  optionKeys?: string[];
  /** Cột bảng hoặc trường con của nhóm lặp; chữ cố định nằm trong DOCX. */
  columns?: FieldSchema[];
  repeatable?: boolean;
  pattern?: string;
  format?: string;
  signature?: { widthPt?: number; align?: "left" | "center" | "right" };
  textStyle?: FieldTextStyle;
  confidence: number;
  smartType?: string;
  userFieldKey?: string;
  /** Giới hạn số / tiền (tính cả hai đầu). */
  min?: number;
  max?: number;
  /** Mẫu kiểm tra chọn trong trình soạn (chỉ là nhãn; quy tắc thật là type + pattern + options + min/max). */
  preset?: string;
  signer?: FieldSigner;
  /** Read-only, computed from other fields: "sum" = tổng; "pick" = chọn 1 mức (only one source filled, its value). */
  compute?: { op: "sum" | "pick"; of: string[] };
  /** Filled by the signer of this step of the signing flow (cột BGH chấm…), not by the sender. */
  fillStep?: number;
  /** Mục của văn bản (vd. "I. Thông tin chung"): form nhập gom các ô cùng mục vào một thẻ. Chỉ dùng hiển thị. */
  section?: string;
}

/** Engine v3: cách biến nằm trên trang (chỉ lưu phía client; DOCX là nguồn chuẩn). */
export type V3Placement = "inline" | "floating";
/** Bố cục với chữ của khung ảnh. */
export type V3WrapType = "Inline" | "Square" | "Tight" | "Through" | "TopAndBottom" | "None";
/** Bố cục của biến văn bản: inline trong dòng, hoặc hộp văn bản nổi (Behind = sau chữ). */
export type V3TextWrap = "Inline" | "Square" | "TopAndBottom" | "None" | "Behind";

/** Phiên bản engine biểu mẫu. */
export type TemplateEngineVersion = "v1" | "v2" | "v3";

/**
 * Chỉ hỗ trợ v3 (content control trong Word). "v1"/"v2" vẫn có thể xuất hiện với biểu mẫu lưu trước khi các engine
 * đó bị gỡ: chúng được hiển thị như vậy và phải làm lại trên v3.
 */
export function isV3Engine(engine?: TemplateEngineVersion | null): engine is "v3" {
  return engine === "v3";
}

/** Thông tin một phiên bản biểu mẫu. */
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

/** Metadata khi lưu biểu mẫu v3. */
export interface MarkerTemplateSaveRequest {
  name: string;
  description?: string;
  innovationRoundId?: string | null;
  templateType?: string;
  targetAudience?: string;
  engineVersion: "v3";
  schemaVersion: 2;
  fields: FieldSchema[];
  /** SHA-256 (hex) của file gốc; không gửi phần "original" thì server dùng lại file gốc của phiên bản trước */
  originalSha256?: string;
}

/** Kết quả lưu biểu mẫu v3. */
export interface MarkerTemplateUploadResponse {
  id: string;
  name: string;
  status: TemplateStatus;
  version: TemplateVersionInfo;
}

// ─── Enum ────────────────────────────────────────────────────────────────────────────────

/** Trạng thái biểu mẫu. */
export type TemplateStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";

/** Chi tiết biểu mẫu. */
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

/** Một biểu mẫu trong danh sách. */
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

/** Kết quả tạo văn bản từ biểu mẫu. */
export interface DocumentGenerateResponse {
  generatedDocumentId: string;
  docxPresignedUrl: string;
  pdfPresignedUrl?: string;
}

// ─── Kiểu response API đặt sẵn ─────────────────────────────────────────────────────

/** Response chi tiết biểu mẫu. */
export type ApiFormTemplateDetailResponse = ApiResponse<FormTemplateDetailResponse>;
/** Response danh sách biểu mẫu. */
export type ApiFormTemplateListResponse = ApiResponse<FormTemplateListResponse[]>;
