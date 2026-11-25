import { useQuery } from "@tanstack/react-query";
import { formTemplateApi, type FormTemplateCode } from "@/features/evaluation/formTemplates";
import { markerFormSchema } from "@/features/formTemplates/markerFormValidation";
import type { FieldSchema } from "@/services/formTemplate.types";

/**
 * Mẫu đơn vị (Tờ trình, Mẫu 4/5, Mẫu 07) sinh hoàn toàn theo mẫu của đợt, như Mẫu 01/02/03/06: chỉ ô Trưởng khoa nhập có trong mẫu
 * (thứ tự, nhãn, bắt buộc theo mẫu). Ô bind ghi vào khoá nghiệp vụ cũ (số tờ trình, báo cáo tập thể, điểm Mẫu 07), biến mới vào
 * "Thông tin bổ sung" của mã mẫu (dossier.extraValues[code]). Biến hệ thống không hiện. Mẫu không có ô nhập → không hiện form.
 */
export type UnitFormField = { field: FieldSchema; bind?: string | null };

export function useUnitFormFields(code: FormTemplateCode, periodId?: string | null) {
  return useQuery({
    queryKey: ["ees-form-fields", code, periodId],
    queryFn: () => formTemplateApi.formFields(code, periodId || undefined),
    enabled: !!periodId,
    staleTime: 5 * 60_000,
  });
}

/** Giá trị form: ô bind đọc binds[khoá], biến mới đọc extras[tên]. */
export function unitFormValues(fields: UnitFormField[], binds: Record<string, unknown>, extras: Record<string, unknown> = {}) {
  return Object.fromEntries(fields.map(({ field, bind }) => [field.name, bind ? binds[bind] ?? "" : extras[field.name]]));
}

/** Tách giá trị form về ô bind (khoá nghiệp vụ → chuỗi) và biến mới. */
export function splitUnitForm(fields: UnitFormField[], v: Record<string, unknown>) {
  const binds: Record<string, string> = {};
  const extras: Record<string, unknown> = {};
  for (const { field, bind } of fields) {
    const val = v[field.name];
    if (bind) binds[bind] = val == null ? "" : String(val);
    else extras[field.name] = val;
  }
  return { binds, extras };
}

/** Lỗi theo mẫu (ô bắt buộc trống, sai kiểu / khoảng); rỗng = hợp lệ. */
export function unitFormIssues(fields: FieldSchema[], values: Record<string, unknown>) {
  const r = markerFormSchema(fields).safeParse(values);
  return r.success ? [] : r.error.issues.map((i) => i.message);
}

/** Đổi ô của mẫu thành ô nhập đúng nghĩa (vd. Mẫu 07: điểm 0–20, chọn mức II.2, số nhiệm vụ II.3) — nhãn / bắt buộc giữ theo mẫu. */
export function shapeFields(fields: UnitFormField[], shape: (f: UnitFormField) => Partial<FieldSchema> | null) {
  return fields.map((f) => ({ ...f, field: { ...f.field, ...(shape(f) ?? {}) } as FieldSchema }));
}
