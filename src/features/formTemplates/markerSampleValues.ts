import type { FieldSchema } from "@/services/formTemplate.types";
import type { MarkerFormValues } from "./markerFormValidation";
import { valueIssues } from "./markerFormValidation";

/** A plausible value for one field, used by "Điền dữ liệu mẫu" to check the layout of a template quickly. */
export function sampleValue(field: FieldSchema, image?: string, today = new Date()): unknown {
  const name = field.name.toLowerCase();
  switch (field.type) {
    case "date":
      return today.toISOString().slice(0, 10);
    case "number":
      return "2";
    case "currency":
      return "1500000";
    case "tel":
      return "0901234567";
    case "email":
      return "nguyenvana@example.edu.vn";
    case "idNumber":
      return "079123456789";
    case "select":
    case "radio":
      return field.options?.[0] ?? "";
    case "checkbox":
      return field.options?.length ? [field.options[0]] : true;
    case "signature":
    case "image":
      return image ?? "";
    case "file":
      return "";
    case "repeat":
      return (field.repeatable === false ? [1] : [1, 2]).map(() => sampleValues(field.columns ?? [], {}, image, today));
    case "table":
      return [1, 2].map((i) =>
        Object.fromEntries(
          (field.columns ?? []).map((c) => [
            c.name,
            c.type === "number" || /^stt$/.test(c.name) ? String(i) : sampleValue(c, image, today),
          ]),
        ),
      );
    case "textarea":
      return `Nội dung mẫu cho mục "${field.label}".`;
    default:
      if (/ho_va_ten|ho_ten|nguoi/.test(name)) return "Nguyễn Văn A";
      if (/don_vi|khoa|phong/.test(name)) return "Khoa Công nghệ thông tin";
      if (/chuc_vu|chuc_danh/.test(name)) return "Giảng viên";
      return `Mẫu ${field.label}`.slice(0, 80);
  }
}

/**
 * Sample values for every field. Values the user already typed are kept, and a sample that would not pass the
 * field's own validation (custom regex…) is left empty rather than producing a misleading error.
 */
export function sampleValues(
  fields: FieldSchema[],
  current: MarkerFormValues = {},
  image?: string,
  today = new Date(),
): MarkerFormValues {
  const out: MarkerFormValues = { ...current };
  for (const field of fields) {
    const existing = current[field.name];
    // ô do hệ thống điền (nguồn dữ liệu, tự tính) giữ nguyên; riêng ô tác giả còn trống thì người nộp được nhập
    if (
      field.compute ||
      (field.source && field.source.kind !== "author" && field.type !== "table" && field.type !== "repeat")
    )
      continue;
    if ((field.type === "repeat" || field.type === "table") && Array.isArray(existing) && existing.length) {
      out[field.name] = existing.map((item) =>
        sampleValues(
          field.columns ?? [],
          item && typeof item === "object" && !Array.isArray(item) ? (item as MarkerFormValues) : {},
          image,
          today,
        ),
      );
      continue;
    }
    if (existing != null && existing !== "" && !(Array.isArray(existing) && existing.length === 0)) continue;
    if (field.source && field.source.kind !== "author") continue; // bảng lấy danh sách (tác giả, sáng kiến…) không tự thêm dòng
    const value = sampleValue(field, image, today);
    out[field.name] = valueIssues([field], { [field.name]: value }).length ? (field.type === "table" ? [] : "") : value;
  }
  return out;
}

/** A hand-written looking signature drawn on a canvas (browser only). */
export function sampleSignature(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const canvas = document.createElement("canvas");
  canvas.width = 300;
  canvas.height = 100;
  const g = canvas.getContext("2d");
  if (!g) return undefined;
  g.strokeStyle = "#1e3a8a";
  g.lineWidth = 3;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(20, 70);
  g.bezierCurveTo(60, 10, 90, 95, 130, 45);
  g.bezierCurveTo(160, 15, 190, 85, 230, 40);
  g.lineTo(280, 30);
  g.stroke();
  return canvas.toDataURL("image/png");
}
