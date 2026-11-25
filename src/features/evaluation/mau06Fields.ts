import { useQuery } from "@tanstack/react-query";
import { formTemplateApi } from "@/features/evaluation/formTemplates";
import type { FieldSchema } from "@/services/formTemplate.types";

/**
 * Mẫu 6 (Báo cáo thành tích CSTĐCS) sinh hoàn toàn theo mẫu của đợt, như Mẫu 01/02: chỉ ô người điền nhập (theo thứ tự, nhãn,
 * kiểu, bắt buộc của mẫu). Biến hệ thống (họ tên, đơn vị, sáng kiến, lịch sử thi đua…) tự lấy, không hiện. Ô bind ghi vào khoá
 * cũ của báo cáo (các bước sau đọc như trước), biến mới vào report.extraValues.
 */
export type Mau06Field = { field: FieldSchema; bind?: string | null };
export type Mau06Report = Record<string, unknown> & { extraValues?: Record<string, unknown> };

export function useMau06Fields(periodId?: string | null, enabled = true) {
  return useQuery({
    queryKey: ["ees-form-fields", "MAU_06_CSTDCS", periodId],
    queryFn: () => formTemplateApi.formFields("MAU_06_CSTDCS", periodId || undefined),
    enabled: enabled && !!periodId,
    staleTime: 5 * 60_000,
  });
}

/** Ngày sinh: ô chọn ngày; Quê quán: danh sách 34 tỉnh / thành (mẫu để ô chữ) thay cho ô gõ tay — không tải được thì giữ nguyên. */
export function withProvinces(fields: Mau06Field[], provinces?: string[], current?: unknown): FieldSchema[] {
  return fields.map(({ field, bind }) => {
    if (bind === "birthDate") return { ...field, type: "date" };
    if (bind !== "homeTown" || !provinces?.length || field.options?.length) return field;
    const cur = typeof current === "string" && current && !provinces.includes(current) ? [current] : [];
    return { ...field, type: "select", options: [...provinces, ...cur] };
  });
}

export function mau06Values(report: Mau06Report, fields: Mau06Field[]): Record<string, unknown> {
  return Object.fromEntries(fields.map(({ field, bind }) => {
    if (!bind) return [field.name, report.extraValues?.[field.name]];
    // "Dân tộc, tôn giáo" là một biến; hồ sơ cũ nhập 2 ô thì ghép lại
    if (bind === "ethnicity") return [field.name, [report.ethnicity, report.religion].filter((x) => typeof x === "string" && x.trim()).join(", ")];
    return [field.name, report[bind] ?? ""];
  }));
}

export function applyMau06Values<T extends Mau06Report>(report: T, fields: Mau06Field[], v: Record<string, unknown>): T {
  const next: Mau06Report = { ...report, extraValues: { ...(report.extraValues ?? {}) } };
  for (const { field, bind } of fields) {
    const val = v[field.name];
    if (!bind) next.extraValues![field.name] = val;
    else {
      next[bind] = val == null ? "" : String(val);
      if (bind === "ethnicity") next.religion = ""; // đã gộp vào ô Dân tộc, tôn giáo
    }
  }
  return next as T;
}
