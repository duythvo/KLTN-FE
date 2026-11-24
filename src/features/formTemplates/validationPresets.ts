import type { FieldSchema, MarkerFieldType } from "@/services/formTemplate.types";

/**
 * "Kiểm tra dữ liệu" chọn sẵn cho biến người điền tự nhập. Mỗi preset chỉ ghi ra quy tắc có sẵn của schema
 * (type + pattern + options + min/max) — backend kiểm tra đúng các quy tắc đó; `preset` giữ lại để hiện tên.
 */
export interface ValidationPreset {
  id: string;
  label: string;
  /** shown under the input and as the error message */
  hint?: string;
  /** types the preset applies to (the type select switches to the first one) */
  types: MarkerFieldType[];
  patch: Partial<FieldSchema>;
  /** asks for the maximum (điểm 0..N) */
  askMax?: boolean;
}

const RATINGS = ["Hoàn thành xuất sắc nhiệm vụ", "Hoàn thành tốt nhiệm vụ", "Hoàn thành nhiệm vụ", "Không hoàn thành nhiệm vụ"];
const TITLES = ["Lao động tiên tiến", "Chiến sĩ thi đua cơ sở", "Chiến sĩ thi đua Bộ Công Thương", "Chiến sĩ thi đua toàn quốc",
  "Tập thể Lao động tiên tiến", "Tập thể Lao động xuất sắc"];
const AWARDS = ["Giấy khen của Hiệu trưởng", "Bằng khen của Bộ trưởng Bộ Công Thương", "Bằng khen của Thủ tướng Chính phủ", "Huân chương Lao động", "Kỷ niệm chương"];

export const VALIDATION_PRESETS: ValidationPreset[] = [
  { id: "academic_year", label: "Năm học (2024-2025)", hint: "dạng 2024-2025, năm sau = năm trước + 1", types: ["text"], patch: { pattern: "^\\d{4}-\\d{4}$" } },
  { id: "year", label: "Năm (2025)", hint: "4 chữ số, vd 2025", types: ["text"], patch: { pattern: "^\\d{4}$" } },
  { id: "doc_number", label: "Số văn bản (123/QĐ-ĐHCN)", hint: "vd 123/QĐ-ĐHCN", types: ["text"], patch: { pattern: "^\\d+/[A-Za-zĐđ0-9-]+$" } },
  { id: "time", label: "Giờ (16:30)", hint: "giờ:phút, vd 16:30", types: ["text"], patch: { pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" } },
  { id: "personal_id", label: "Mã nhân sự", hint: "3–20 chữ hoặc số", types: ["text"], patch: { pattern: "^[A-Za-z0-9]{3,20}$" } },
  { id: "score", label: "Điểm 0 → tối đa", hint: "từ 0 đến điểm tối đa", types: ["number"], patch: { min: 0 }, askMax: true },
  { id: "percent", label: "Phần trăm (0–100)", hint: "từ 0 đến 100", types: ["number"], patch: { min: 0, max: 100 } },
  { id: "count", label: "Số lượng (số nguyên ≥ 0)", hint: "số nguyên không âm", types: ["number"], patch: { min: 0, pattern: "^\\d+$" } },
  { id: "rating", label: "Xếp loại chất lượng (4 mức)", types: ["select", "radio"], patch: { options: RATINGS } },
  { id: "gender", label: "Giới tính", types: ["select", "radio"], patch: { options: ["Nam", "Nữ"] } },
  { id: "award_title", label: "Danh hiệu thi đua", types: ["select"], patch: { options: TITLES } },
  { id: "award_form", label: "Hình thức khen thưởng", types: ["select"], patch: { options: AWARDS } },
  { id: "email", label: "Email", types: ["email"], patch: {} },
  { id: "tel", label: "Số điện thoại", types: ["tel"], patch: {} },
  { id: "id_number", label: "CCCD (12 số)", types: ["idNumber"], patch: {} },
];

export const presetOf = (field: Pick<FieldSchema, "preset">) => VALIDATION_PRESETS.find((p) => p.id === field.preset);

/** Patch that applies a preset (undefined: clear it); the previous preset's rules are dropped first. */
export function applyPreset(field: FieldSchema, id: string | undefined, max?: number): Partial<FieldSchema> {
  const clear: Partial<FieldSchema> = { preset: undefined, pattern: undefined, min: undefined, max: undefined };
  if (presetOf(field)?.patch.options) Object.assign(clear, { options: undefined, optionKeys: undefined });
  const preset = VALIDATION_PRESETS.find((p) => p.id === id);
  if (!preset) return clear;
  const type = preset.types.includes(field.type) ? field.type : preset.types[0];
  return { ...clear, ...preset.patch, ...(preset.patch.options ? { optionKeys: undefined } : {}), type, preset: preset.id,
    ...(preset.askMax ? { max: max ?? field.max ?? 20 } : {}) };
}

/** Extra check a pattern cannot express. */
export function presetIssue(field: Pick<FieldSchema, "preset">, text: string): string | null {
  if (field.preset === "academic_year") {
    const m = /^(\d{4})-(\d{4})$/.exec(text);
    if (m && Number(m[2]) !== Number(m[1]) + 1) return "năm sau phải bằng năm trước + 1";
  }
  return null;
}
