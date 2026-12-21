import type { FieldSchema } from "@/services/formTemplate.types";
import { slug } from "@/lib/variableNames";
import { isRecord } from "./markerFormValidation";

// xlsx (~480 KB) chỉ tải khi người dùng xuất / nhập, không tải cùng mọi biểu mẫu.
/** Xuất các dòng của bảng ra file Excel (dòng đầu là tên cột). */
export async function exportTableFile(field: FieldSchema, rows: unknown[]) {
  const XLSX = await import("xlsx");
  const columns = field.columns ?? [];
  const values = [
    columns.map((c) => c.name),
    ...rows
      .filter(isRecord)
      .map((row) =>
        columns.map((c) =>
          typeof row[c.name] === "object" || ["signature", "image"].includes(c.type) ? "" : (row[c.name] ?? ""),
        ),
      ),
  ];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(values), "Du lieu");
  XLSX.writeFile(book, `${field.name}.xlsx`);
}
/** Đọc file Excel thành các dòng của bảng. */
export async function readTableFile(field: FieldSchema, file: File) {
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  return spreadsheetRows(
    field,
    XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[book.SheetNames[0]], { header: 1, defval: "" }),
  );
}
/** Chuyển dữ liệu bảng tính (dòng đầu là tiêu đề) thành dòng của trường bảng, khớp cột theo tên. */
export function spreadsheetRows(field: FieldSchema, values: unknown[][]): Record<string, unknown>[] {
  const headers = (values[0] ?? []).map((v) => slug(String(v)));
  const columns = field.columns ?? [];
  const indices = columns.map((c) => headers.findIndex((h) => h === slug(c.name) || h === slug(c.label)));
  if (indices.some((i) => i < 0))
    throw new Error(
      "File Excel thiếu cột: " +
        columns
          .filter((_, i) => indices[i] < 0)
          .map((c) => c.label)
          .join(", "),
    );
  return values
    .slice(1)
    .filter((row) => row.some((v) => v != null && v !== ""))
    .map((row) =>
      Object.fromEntries(
        columns.map((c, i) => {
          let value = row[indices[i]] ?? "";
          if (["signature", "image", "file"].includes(c.type)) value = "";
          else if (c.type === "date" && value instanceof Date)
            value = `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
          else if (c.type === "checkbox" && !c.options)
            value = value === true || value === 1 || String(value).toLowerCase() === "true";
          return [c.name, value];
        }),
      ),
    );
}
