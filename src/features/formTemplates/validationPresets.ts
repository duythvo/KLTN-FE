import type { FieldSchema, MarkerFieldType } from "@/services/formTemplate.types";

/**
 * "Kiểm tra dữ liệu" chọn sẵn cho biến người điền tự nhập. Mỗi preset chỉ ghi ra quy tắc có sẵn của schema
 * (type + pattern + options + min/max) — backend kiểm tra đúng các quy tắc đó; `preset` giữ lại để hiện tên.
 */
export interface ValidationPreset {
  id: string;
  label: string;
  /** hiện dưới ô nhập và làm thông báo lỗi */
  hint?: string;
  /** các kiểu trường mẫu kiểm tra áp dụng được (ô chọn kiểu chuyển sang kiểu đầu tiên) */
  types: MarkerFieldType[];
  patch: Partial<FieldSchema>;
  /** asks for the maximum (điểm 0..N) */
  askMax?: boolean;
}

/** Danh sách mẫu kiểm tra định dạng có sẵn cho trường (năm học, số điện thoại…). */
export const VALIDATION_PRESETS: ValidationPreset[] = [
  {
    id: "academic_year",
    label: "Năm học (2024-2025)",
    hint: "dạng 2024-2025, năm sau = năm trước + 1",
    types: ["text"],
    patch: { pattern: "^\\d{4}-\\d{4}$" },
  },
  { id: "year", label: "Năm (2025)", hint: "4 chữ số, vd 2025", types: ["text"], patch: { pattern: "^\\d{4}$" } },
  {
    id: "doc_number",
    label: "Số văn bản (123/QĐ-ĐHCN)",
    hint: "vd 123/QĐ-ĐHCN",
    types: ["text"],
    patch: { pattern: "^\\d+/[A-Za-zĐđ0-9-]+$" },
  },
  {
    id: "time",
    label: "Giờ (16:30)",
    hint: "giờ:phút, vd 16:30",
    types: ["text"],
    patch: { pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" },
  },
  {
    id: "personal_id",
    label: "Mã nhân sự",
    hint: "3–20 chữ hoặc số",
    types: ["text"],
    patch: { pattern: "^[A-Za-z0-9]{3,20}$" },
  },
  {
    id: "score",
    label: "Điểm 0 → tối đa",
    hint: "từ 0 đến điểm tối đa",
    types: ["number"],
    patch: { min: 0 },
    askMax: true,
  },
  { id: "percent", label: "Phần trăm (0–100)", hint: "từ 0 đến 100", types: ["number"], patch: { min: 0, max: 100 } },
  {
    id: "count",
    label: "Số lượng (số nguyên ≥ 0)",
    hint: "số nguyên không âm",
    types: ["number"],
    patch: { min: 0, pattern: "^\\d+$" },
  },
  { id: "gender", label: "Giới tính", types: ["select", "radio"], patch: { options: ["Nam", "Nữ"] } },
  { id: "email", label: "Email", types: ["email"], patch: {} },
  { id: "tel", label: "Số điện thoại", types: ["tel"], patch: {} },
  { id: "id_number", label: "CCCD (12 số)", types: ["idNumber"], patch: {} },
];

/** Mẫu kiểm tra đang áp cho trường (nếu có). */
export const presetOf = (field: Pick<FieldSchema, "preset">) => VALIDATION_PRESETS.find((p) => p.id === field.preset);

/** Bản vá để áp một mẫu kiểm tra (undefined: bỏ mẫu); quy tắc của mẫu trước bị bỏ trước. */
export function applyPreset(field: FieldSchema, id: string | undefined, max?: number): Partial<FieldSchema> {
  const clear: Partial<FieldSchema> = { preset: undefined, pattern: undefined, min: undefined, max: undefined };
  if (presetOf(field)?.patch.options) Object.assign(clear, { options: undefined, optionKeys: undefined });
  const preset = VALIDATION_PRESETS.find((p) => p.id === id);
  if (!preset) return clear;
  const type = preset.types.includes(field.type) ? field.type : preset.types[0];
  return {
    ...clear,
    ...preset.patch,
    ...(preset.patch.options ? { optionKeys: undefined } : {}),
    type,
    preset: preset.id,
    ...(preset.askMax ? { max: max ?? field.max ?? 20 } : {}),
  };
}

/** Kiểm tra thêm mà pattern không diễn tả được. */
export function presetIssue(field: Pick<FieldSchema, "preset">, text: string): string | null {
  if (field.preset === "academic_year") {
    const m = /^(\d{4})-(\d{4})$/.exec(text);
    if (m && Number(m[2]) !== Number(m[1]) + 1) return "năm sau phải bằng năm trước + 1";
  }
  return null;
}
