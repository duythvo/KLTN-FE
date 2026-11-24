import { useQuery } from "@tanstack/react-query";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { formTemplateApi, type FormTemplateCode } from "@/features/evaluation/formTemplates";
import { toast } from "sonner";

/** Mẫu đơn vị có "Thông tin bổ sung" (khớp backend EmulationDossierServiceImpl.UNIT_FORM_CODES). */
const UNIT_FORMS: { code: FormTemplateCode; name: string }[] = [
  { code: "MAU_1_TO_TRINH", name: "Mẫu 1 — Tờ trình" }, { code: "MAU_2_BIEN_BAN", name: "Mẫu 2 — Biên bản họp" },
  { code: "MAU_4_TAP_THE_LDTT", name: "Mẫu 4 — Báo cáo tập thể LĐTT" }, { code: "MAU_5_TAP_THE_LDXS", name: "Mẫu 5 — Báo cáo tập thể LĐXS" },
  { code: "MAU_07_DON_VI", name: "Mẫu 07 — Phiếu đánh giá đơn vị" },
];

/**
 * Phương án A — giai đoạn bình xét: biến mới trong các mẫu đơn vị của đợt (hệ thống không có dữ liệu) thành ô nhập ở đây,
 * điền vào đúng file khi xuất; hoàn tất hồ sơ thì ô bắt buộc phải có. Không có biến mới thì không hiện gì.
 */
export function UnitExtraForms({ periodId, values, onChange, readOnly }: {
  periodId: string; values: Record<string, Record<string, unknown>>;
  onChange: (code: string, v: Record<string, unknown>) => void; readOnly?: boolean;
}) {
  const q = useQuery({
    queryKey: ["ees-unit-input-fields", periodId],
    queryFn: async () => Promise.all(UNIT_FORMS.map(async (f) => ({ ...f, fields: await formTemplateApi.inputFields(f.code, periodId) }))),
    staleTime: 5 * 60_000,
  });
  const forms = (q.data ?? []).filter((f) => f.fields.length > 0);
  if (!forms.length) return null;
  return (
    <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4" aria-label="Thông tin bổ sung của các mẫu đơn vị">
      <h3 className="text-base font-semibold text-primary">Thông tin bổ sung của các mẫu đơn vị</h3>
      <p className="text-xs text-slate-500">Các mục do biểu mẫu của đợt yêu cầu thêm; mục có dấu * bắt buộc khi hoàn tất hồ sơ (Mẫu 4 / 5 chỉ khi đề nghị danh hiệu tập thể đó).</p>
      {forms.map((f) => (
        <div key={f.code} className="space-y-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
          <h4 className="text-sm font-semibold text-slate-800">{f.name}</h4>
          <MarkerTemplateForm key={`${f.code}-${f.fields.map((x) => x.name).join(",")}`} fields={f.fields} initialValues={(values[f.code] ?? {}) as never}
            readOnly={readOnly} onChange={(v) => onChange(f.code, v as Record<string, unknown>)}
            onSubmit={async () => { toast.success("Thông tin hợp lệ — bấm Lưu hồ sơ để lưu."); }} submitLabel="Kiểm tra" />
        </div>
      ))}
    </section>
  );
}
