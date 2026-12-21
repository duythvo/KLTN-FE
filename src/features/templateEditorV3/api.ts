import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";

/** Giống KLTN-BE TableClassifier.TableAnalysis. */
export interface V3TableColumn {
  rowOffset?: number;
  gridStart: number;
  gridSpan: number;
  label: string;
  key: string;
}
/** Một ô của bảng (từ BE TableClassifier). */
export interface V3TableCell {
  row: number;
  gridStart: number;
  gridSpan: number;
  rowSpan: number;
  continuation: boolean;
  originRow: number | null;
  text: string;
  label: string;
  key: string;
  variableKey: string | null;
  suggested: boolean;
  nested: boolean;
}
/** Kết quả phân tích một bảng (từ BE). */
export interface V3TableAnalysis {
  cells?: V3TableCell[];
  index: number;
  tableKey: string;
  dataTable: boolean;
  borderSource: string | null;
  rowCount: number;
  gridColumns: number;
  headerRows: number;
  templateRow: number | null;
  templateRowCount?: number;
  columns: V3TableColumn[];
  scanned: boolean;
  warnings: string[];
}
/** Một content control KLTN tìm thấy trong văn bản (từ BE SdtInspector). */
export interface V3ControlView {
  tag: string;
  kind: "SCALAR" | "OPTION" | "TABLE" | "COLUMN" | "REPEAT";
  key: string | null;
  option: string | null;
  tableKey: string | null;
  column: string | null;
  alias: string | null;
  controlType: string;
  scope: string;
  part: string;
}
/** Kết quả phân tích văn bản: bảng, control và lỗi cấu trúc. */
export interface V3Analysis {
  tables: V3TableAnalysis[];
  controls: V3ControlView[];
  problems: string[];
}
/** Một cột được chọn khi quét bảng. */
export interface V3ColumnSpec {
  rowOffset?: number;
  gridStart: number;
  key: string;
  label: string;
}

const asFile = (docx: Blob) =>
  docx instanceof File ? docx : new File([docx], "template.docx", { type: docx.type || "application/octet-stream" });

/** Giống KLTN-BE FloatingFieldTransformer.FloatSpec. */
export interface V3FloatSpec {
  key: string;
  controlId?: string;
  mode: "floating" | "inline";
  widthPt?: number;
  heightPt?: number;
  wrap?: "Square" | "TopAndBottom" | "None" | "Behind";
  offsetXPt?: number;
  offsetYPt?: number;
}

/** API hỗ trợ trình soạn v3: phân tích văn bản, quét bảng, biến nổi. */
export const v3TemplateApi = {
  analyze: async (docx: Blob) => {
    const body = new FormData();
    body.append("file", asFile(docx));
    return (await apiClient.post<ApiResponse<V3Analysis>>("/api/form-templates/v3/analyze", body)).data.result;
  },
  /** Biến dòng mẫu của bảng thứ `index` thành dòng lặp, mỗi cột một biến. */
  applyTable: async (
    docx: Blob,
    index: number,
    tableKey: string,
    columns: V3ColumnSpec[],
    templateRowCount = 1,
    templateRow?: number,
  ) => {
    const body = new FormData();
    body.append("file", asFile(docx));
    body.append(
      "spec",
      new Blob([JSON.stringify({ tableKey, columns, templateRowCount, templateRow })], { type: "application/json" }),
    );
    const res = await apiClient.post<Blob>(`/api/form-templates/v3/tables/${index}/apply`, body, {
      responseType: "blob",
    });
    return res.data;
  },
  /** Bảng chấm điểm: each chosen fixed cell becomes its own variable; returns the updated document. */
  applyCells: async (
    docx: Blob,
    index: number,
    cells: { row: number; gridStart: number; key: string; label: string }[],
  ) => {
    const body = new FormData();
    body.append("file", asFile(docx));
    body.append("spec", new Blob([JSON.stringify({ cells })], { type: "application/json" }));
    const res = await apiClient.post<Blob>(`/api/form-templates/v3/tables/${index}/cells`, body, {
      responseType: "blob",
    });
    return res.data;
  },
  /** Chuyển biến văn bản vào hộp văn bản nổi (hoặc về inline); trả về văn bản đã cập nhật. */
  floatVariable: async (docx: Blob, spec: V3FloatSpec) => {
    const body = new FormData();
    body.append("file", asFile(docx));
    body.append("spec", new Blob([JSON.stringify(spec)], { type: "application/json" }));
    const res = await apiClient.post<Blob>("/api/form-templates/v3/floating", body, { responseType: "blob" });
    return res.data;
  },
};
