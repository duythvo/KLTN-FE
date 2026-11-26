import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { mau06Values, useMau06Fields, type Mau06Report } from "@/features/evaluation/mau06Fields";

const parseReport = (json?: string | object | null): Mau06Report => {
  if (!json) return {};
  try { return typeof json === "string" ? JSON.parse(json) : (json as Mau06Report); } catch { return {}; }
};

/** Xem Mẫu 6 đã kê khai (chi bộ, đơn vị, hội đồng trường): form của mẫu đợt ở chế độ chỉ đọc; mẫu không có ô nhập → không có gì để xem. */
export function Mau06View({ periodId, reportJson }: { periodId?: string | null; reportJson?: string | object | null }) {
  const q = useMau06Fields(periodId);
  if (q.isLoading) return <p className="text-sm text-slate-500">Đang tải Mẫu 06…</p>;
  const fields = q.data ?? [];
  if (fields.length === 0) return <p className="text-sm text-slate-500">Mẫu 06 của đợt không có ô kê khai — tải file Word để xem.</p>;
  return (
    <MarkerTemplateForm sectioned key={`m6v-${fields.map((x) => x.field.name).join(",")}`} fields={fields.map((x) => x.field)}
      initialValues={mau06Values(parseReport(reportJson), fields) as never} readOnly onSubmit={async () => undefined} submitLabel="" />
  );
}
