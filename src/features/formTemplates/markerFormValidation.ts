import { z } from "zod";
import type { FieldSchema } from "@/services/formTemplate.types";
import { presetIssue, presetOf } from "./validationPresets";
import { computeValues } from "./computed";

/** Giá trị form biểu mẫu (khóa trường → giá trị). */
export type MarkerFormValues = Record<string, unknown>;
/** Một lỗi giá trị: đường dẫn ô và thông báo. */
export interface ValueIssue {
  path: (string | number)[];
  message: string;
}
/** Giá trị là object thường (không phải mảng, không null). */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const empty = (value: unknown) =>
  value == null || (typeof value === "string" && value.trim() === "") || (Array.isArray(value) && value.length === 0);
/** Hiển thị số thập phân theo kiểu Việt Nam (dấu chấm ngăn nghìn, dấu phẩy thập phân). */
export function formatVietnameseDecimal(value: string): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value);
  if (!match) return value;
  const [, sign, integer, fraction] = match;
  return sign + new Intl.NumberFormat("vi-VN").format(BigInt(integer)) + (fraction ? "," + fraction : "");
}
/** Các lỗi của giá trị theo schema trường (đệ quy vào bảng / nhóm lặp, kèm đường dẫn ô). */
export function valueIssues(
  fields: FieldSchema[],
  values: MarkerFormValues,
  prefix: (string | number)[] = [],
): ValueIssue[] {
  const issues: ValueIssue[] = computeValues(fields, values).issues.map(({ field, message }) => ({
    path: [...prefix, field.name],
    message: `${field.label}: ${message}`,
  }));
  for (const field of fields) {
    if (field.compute) continue; // tự tính, không ai nhập
    const value = values[field.name];
    const path = [...prefix, field.name];
    const fail = (message: string) => issues.push({ path, message: `${field.label}: ${message}` });
    if (field.required && (empty(value) || (field.type === "checkbox" && !field.options && value !== true))) {
      fail("bắt buộc nhập");
      continue;
    }
    if (empty(value)) continue;
    if (field.type === "table" || field.type === "repeat") {
      if (!Array.isArray(value) || value.some((row) => !isRecord(row)))
        fail(field.type === "repeat" ? "dữ liệu nhóm không hợp lệ" : "bảng không hợp lệ");
      else
        value.forEach((row, index) =>
          issues.push(
            ...valueIssues(field.columns ?? [], row as MarkerFormValues, [...path, index]).map((issue) => ({
              ...issue,
              message: `${field.label} – dòng ${index + 1}: ${issue.message}`,
            })),
          ),
        );
      if (
        field.type === "repeat" &&
        Array.isArray(value) &&
        (value.length > 100 || (field.repeatable === false && value.length > 1))
      )
        fail("số mục trong nhóm không hợp lệ");
      continue;
    }
    if (field.type === "checkbox") {
      if (
        field.options
          ? !Array.isArray(value) || value.some((v) => !field.options!.includes(String(v)))
          : typeof value !== "boolean"
      )
        fail("lựa chọn không hợp lệ");
      continue;
    }
    if (field.type === "file") {
      const files = Array.isArray(value) ? value : [value];
      if (
        files.some(
          (file) =>
            !isRecord(file) ||
            typeof file.fileKey !== "string" ||
            !file.fileKey ||
            typeof file.fileName !== "string" ||
            !file.fileName ||
            typeof file.fileToken !== "string" ||
            !file.fileToken,
        )
      )
        fail("vui lòng chọn và tải lại tệp đính kèm");
      continue;
    }
    if (field.type === "signature" || field.type === "image") {
      if (typeof value !== "string" || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(value))
        fail("cần ảnh PNG/JPEG hợp lệ");
      continue;
    }
    const text = String(value);
    if (field.type === "number" || field.type === "currency") {
      if (!/^-?\d+(\.\d+)?$/.test(text) || !Number.isFinite(Number(text))) fail("số không hợp lệ");
      else if ((field.min != null && Number(text) < field.min) || (field.max != null && Number(text) > field.max))
        fail(`phải trong khoảng ${field.min ?? "…"} – ${field.max ?? "…"}`);
    } else if (field.type === "date") {
      const parsed = new Date(text + "T00:00:00Z");
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(text) ||
        !Number.isFinite(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== text
      )
        fail("ngày không hợp lệ");
    } else if (field.type === "idNumber" && !/^(\d{9}|\d{12})$/.test(text)) fail("cần 9 hoặc 12 chữ số");
    else if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) fail("email không hợp lệ");
    else if (field.type === "tel" && !/^[+\d ()-]{7,20}$/.test(text)) fail("điện thoại không hợp lệ");
    else if ((field.type === "select" || field.type === "radio") && !field.options?.includes(text))
      fail("lựa chọn không có trong danh sách");
    if (field.pattern) {
      try {
        if (!new RegExp(field.pattern).test(text))
          fail(presetOf(field)?.hint ? `cần ${presetOf(field)!.hint}` : "không đúng mẫu quy định");
      } catch {
        fail("cấu hình mẫu kiểm tra không hợp lệ");
      }
    }
    const extra = presetIssue(field, text);
    if (extra) fail(extra);
  }
  return issues;
}
/** Schema zod kiểm tra toàn bộ giá trị form theo {@link valueIssues}. */
export function markerFormSchema(fields: FieldSchema[]) {
  return z
    .record(z.string(), z.unknown())
    .superRefine((values, context) => {
      for (const issue of valueIssues(fields, values)) context.addIssue({ code: "custom", ...issue });
    })
    .transform((values) => normalizeValues(fields, values));
}
/** Chuẩn hóa giá trị trước khi gửi (vd. trường file luôn là mảng). */
export function normalizeValues(fields: FieldSchema[], values: MarkerFormValues): MarkerFormValues {
  return Object.fromEntries(
    fields.map((field) => {
      const value = values[field.name];
      if (field.type === "file") return [field.name, Array.isArray(value) ? value : isRecord(value) ? [value] : []];
      if (field.type === "table" || field.type === "repeat")
        return [
          field.name,
          Array.isArray(value) ? value.filter(isRecord).map((row) => normalizeValues(field.columns ?? [], row)) : [],
        ];
      if (field.type === "checkbox" && !field.options) return [field.name, value === true];
      if (field.type === "number" && !empty(value)) return [field.name, Number(value)];
      if (field.type === "currency" && !empty(value)) return [field.name, String(value).trim()];
      return [field.name, value ?? ""];
    }),
  );
}
