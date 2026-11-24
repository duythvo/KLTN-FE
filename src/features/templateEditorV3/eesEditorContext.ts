import { createContext, useContext } from "react";
import type { FieldSchema } from "@/services/formTemplate.types";
import type { DataCatalog } from "./eesCatalog";

/** Trình soạn mẫu đánh giá viên chức: danh mục dữ liệu, chức năng của mẫu, các ô chữ ký, gán một mục dữ liệu cho một biến. */
export interface EesEditor {
  catalog: DataCatalog;
  slot?: string;
  signatureFields: FieldSchema[];
  /** the variable at `path` takes this catalog entry (system source, type, list columns) */
  applyEntry: (path: string, key: string) => void;
}
export const EesEditorContext = createContext<EesEditor | null>(null);
export const useEesEditor = () => useContext(EesEditorContext);
