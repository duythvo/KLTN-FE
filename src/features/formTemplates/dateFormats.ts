import type { FieldSchema } from "@/services/formTemplate.types";

/** Định dạng ngày hành chính "ngày … tháng … năm …". */
export const ADMINISTRATIVE_DATE_FORMAT = "'ngày' dd 'tháng' MM 'năm' yyyy";
/** Giá trị kiểu "ngày hành chính" trong ô chọn kiểu trường. */
export const ADMINISTRATIVE_DATE_TYPE = "administrative_date";
/** Nhãn kiểu "ngày hành chính". */
export const ADMINISTRATIVE_DATE_LABEL = "Ngày hành chính (ngày…tháng…năm…)";

/** Giá trị của ô chọn kiểu cho trường: trường ngày dùng định dạng hành chính thì trả về kiểu riêng. */
export function dateTypeValue(field: Pick<FieldSchema, "type" | "format">): string {
  return field.type === "date" && field.format === ADMINISTRATIVE_DATE_FORMAT ? ADMINISTRATIVE_DATE_TYPE : field.type;
}
