import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";

/** Mirrors KLTN-BE TableClassifier.TableAnalysis. */
export interface V3TableColumn {
  rowOffset?: number;
  gridStart: number;
  gridSpan: number;
  label: string;
  key: string;
}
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
export interface V3Analysis {
  tables: V3TableAnalysis[];
  controls: V3ControlView[];
  problems: string[];
}
export interface V3ColumnSpec {
  rowOffset?: number;
  gridStart: number;
  key: string;
  label: string;
}

const asFile = (docx: Blob) =>
  docx instanceof File ? docx : new File([docx], "template.docx", { type: docx.type || "application/octet-stream" });

/** Mirrors KLTN-BE FloatingFieldTransformer.FloatSpec. */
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

export const v3TemplateApi = {
  analyze: async (docx: Blob) => {
    const body = new FormData();
    body.append("file", asFile(docx));
    return (await apiClient.post<ApiResponse<V3Analysis>>("/api/form-templates/v3/analyze", body)).data.result;
  },
  /** Turns the prototype row of table `index` into a repeating row with one variable per column. */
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
  /** Moves a text variable into a floating text box (or back inline); returns the updated document. */
  floatVariable: async (docx: Blob, spec: V3FloatSpec) => {
    const body = new FormData();
    body.append("file", asFile(docx));
    body.append("spec", new Blob([JSON.stringify(spec)], { type: "application/json" }));
    const res = await apiClient.post<Blob>("/api/form-templates/v3/floating", body, { responseType: "blob" });
    return res.data;
  },
};
