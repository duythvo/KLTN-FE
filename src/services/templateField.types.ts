import type { ApiResponse } from "./auth.types";

export type TemplateFieldDataType = "TEXT" | "NUMBER" | "DATE" | "TABLE" | "IMAGE" | "FILE";

export type WordWrapMode =
  | "inline"
  | "square"
  | "tight"
  | "through"
  | "top-bottom"
  | "behind"
  | "front";


export interface ImageFieldConfig {
  anchorVersion?: number;
  anchorParagraphIndex?: number;
  anchorTableIndex?: number;
  anchorRowIndex?: number;
  anchorCellIndex?: number;
  anchorCellParagraphIndex?: number;
  anchorOffsetXPt?: number;
  width: number;
  height: number;
  wrapMode?: WordWrapMode;
  left?: number;
  top?: number;
  align?: "left" | "center" | "right";
  pageIndex?: number;
  xPt?: number;
  yPt?: number;
}

export interface FloatingTextFieldConfig {
  floating: true;
  wrapMode: "front";
  left: number;
  top: number;
  width?: number;
  height?: number;
}

export interface TemplateFieldPositionUpdateRequest {
  paragraphIndex?: number;
  runIndex?: number;
  startOffset?: number;
  endOffset?: number;
  tableIndex?: number;
  tableRowIndex?: number;
  tableColumns?: string;
  dataType?: TemplateFieldDataType;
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

// Standalone poi-tl lab contract; production field DTOs above remain unchanged.
export interface LabPlacement {
  pageIndex: number;
  xPt: number;
  yPt: number;
}

export interface LabField {
  key: string;
  label: string;
  type: TemplateFieldDataType;
  value?: string;
  widthPt?: number;
  heightPt?: number;
  placement?: LabPlacement | null;
  rows?: Record<string, string>[];
}

export interface LabManifest {
  schemaVersion: 1;
  sourceSha256?: string;
  fields: LabField[];
}

export interface LabPage {
  pageIndex: number;
  widthPt: number;
  heightPt: number;
  paragraphIndex: number;
}

export interface LabInspection {
  pages: LabPage[];
  tokens: string[];
  cachedWordPages: number;
  paginationNotice: string;
}
export type { FieldTextStyle, SignatureSlotSpacing } from "./formTemplate.types";
