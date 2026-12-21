import type { FieldSchema } from "@/services/formTemplate.types";

/** Ô tự tính (bảng chấm điểm), giống KLTN-BE ComputedFields: "sum" = tổng ô nguồn; "pick" = chỉ một ô nguồn được điền. */
const number = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v.trim());
  return null;
};
// tổng số thập phân như "25.5 + 18" không bị lệch dấu phẩy động
const plain = (n: number) => String(Math.round(n * 1e6) / 1e6);

/** Tính lại các ô tự tính (cùng quy tắc với BE ComputedFields): tổng hoặc chọn một mức; trả về cả các lỗi. */
export function computeValues(
  fields: FieldSchema[],
  values: Record<string, unknown>,
): { values: Record<string, unknown>; issues: { field: FieldSchema; message: string }[] } {
  const out = { ...values };
  const issues: { field: FieldSchema; message: string }[] = [];
  if (!fields.some((f) => f.compute)) return { values: out, issues };
  const byName = new Map(fields.map((f) => [f.name, f]));
  const done = new Set<string>();
  const visit = (f?: FieldSchema) => {
    if (!f?.compute || done.has(f.name)) return;
    done.add(f.name);
    f.compute.of.forEach((n) => visit(byName.get(n)));
    const filled = f.compute.of.map((n) => number(out[n])).filter((n): n is number => n !== null);
    if (f.compute.op === "pick" && filled.length > 1) issues.push({ field: f, message: "chỉ chọn một mức" });
    const result = filled.length === 0 ? null : f.compute.op === "pick" ? filled[0] : filled.reduce((a, b) => a + b, 0);
    if (result === null) delete out[f.name];
    else out[f.name] = plain(result);
  };
  fields.forEach(visit);
  return { values: out, issues };
}
