import type { MarkerFieldType } from "@/services/formTemplate.types";

/** Tên biến của biểu mẫu (content control Word "kltn:<name>"): quy tắc đặt tên và đoán kiểu từ nhãn. */

/** Tên biến hợp lệ. */
export const FIELD_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Tên biến từ nhãn: bỏ dấu, chữ thường, nối bằng "_". */
export function slug(label: string): string {
  const name = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const safe = !name ? "field" : /^\d/.test(name) ? `field_${name}` : name;
  return safe.slice(0, 64).replace(/_+$/, "");
}
/**
 * Khóa biến engine v3: không dấu, snake_case, tối đa `maxWords` từ.
 * "Biến này dài quá trời đấy" → "bien_nay_dai_qua". Giống KLTN-BE VariableKeys.slug.
 */
export function variableKey(label: string, maxWords = 4): string {
  const words = label
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, Math.max(1, maxWords));
  const key = words.join("_") || "bien";
  return /^\d/.test(key) ? `field_${key}` : key;
}
/** Tên không trùng: thêm hậu tố _2, _3… (vẫn trong giới hạn độ dài). */
export function uniqueName(base: string, used: Set<string>): string {
  let name = base;
  let suffix = 2;
  while (used.has(name)) {
    const end = `_${suffix++}`;
    name = base.slice(0, 64 - end.length).replace(/_+$/, "") + end;
  }
  used.add(name);
  return name;
}

/** Field type guessed from the label of a variable ("Ngày ký" → date, "Số điện thoại" → tel…). */
export function inferType(label: string): MarkerFieldType {
  const key = slug(label);
  const rules: [RegExp, MarkerFieldType][] = [
    [/(chu_ky|ky_ten|nguoi_ky|signature)/, "signature"],
    [/(dien_thoai|di_dong|phone|(^|_)sdt($|_)|(^|_)tel($|_))/, "tel"],
    [/(email|e_mail|thu_dien_tu)/, "email"],
    [/(cccd|cmnd|can_cuoc|chung_minh|id_number)/, "idNumber"],
    [/(ngay|date|sinh_nhat)/, "date"],
    [/(kinh_phi|so_tien|thanh_tien|don_gia|muc_luong|currency)/, "currency"],
    [/(so_luong|so_nam|so_gio|ty_le|diem|number)/, "number"],
    [/(mo_ta|noi_dung|ghi_chu|tom_tat|textarea)/, "textarea"],
  ];
  return rules.find(([pattern]) => pattern.test(key))?.[1] ?? "text";
}
