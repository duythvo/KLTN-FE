import type { FieldSchema } from "@/services/formTemplate.types";

export const ADMINISTRATIVE_DATE_FORMAT = "'ngày' dd 'tháng' MM 'năm' yyyy";
export const ADMINISTRATIVE_DATE_TYPE = "administrative_date";
export const ADMINISTRATIVE_DATE_LABEL = "Ngày hành chính (ngày…tháng…năm…)";

export function dateTypeValue(field: Pick<FieldSchema, "type" | "format">): string {
  return field.type === "date" && field.format === ADMINISTRATIVE_DATE_FORMAT ? ADMINISTRATIVE_DATE_TYPE : field.type;
}
