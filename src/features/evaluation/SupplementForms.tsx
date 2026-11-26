import { useQuery, useQueryClient } from "@tanstack/react-query";
import { saveAs } from "file-saver";
import { CheckCircle2, Download } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { formTemplateApi, type SupplementOwner } from "@/features/evaluation/formTemplates";
import { getErrorMessage } from "@/lib/utils";

/**
 * Mẫu bổ sung của đợt cho một hồ sơ (deploy_v6): đối tượng của mẫu quyết định ai điền — Viên chức (PERSON, trang kê khai),
 * Chi bộ (PARTY, trang nhận xét), Đơn vị (UNIT, trang hồ sơ đơn vị). Ô nhập tự sinh từ biến của mẫu; nộp thì phải điền đủ.
 */
export function SupplementForms({ periodId, ownerType, ownerId, readOnly }: {
  periodId: string; ownerType: SupplementOwner; ownerId: string; readOnly?: boolean;
}) {
  const cache = useQueryClient();
  const key = ["ees-supplements", periodId, ownerType, ownerId];
  const q = useQuery({ queryKey: key, queryFn: () => formTemplateApi.supplementItems(periodId, ownerType, ownerId) });
  if (q.isLoading || !q.data?.length) return null;
  const context = ownerType === "UNIT" ? { periodId, dossierId: ownerId } : { periodId, evaluationId: ownerId };
  return (
    <div className="space-y-3">
      {q.data.map((item) => (
        <section key={item.templateId} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-4" aria-label={item.name}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-primary">Mẫu bổ sung: {item.name}</h4>
            <div className="flex items-center gap-2">
              {item.complete
                ? <Badge variant="success" className="gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Đã điền đủ</Badge>
                : <Badge variant="outline" className="border-amber-300 text-amber-800">Chưa điền đủ</Badge>}
              <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5" onClick={async () => {
                try {
                  saveAs(await formTemplateApi.renderSupplement(item.templateId, item.values, context), `${item.name}.docx`);
                } catch (e) {
                  toast.error(getErrorMessage(e, "Không tạo được file."));
                }
              }}><Download className="h-4 w-4" />Tải Word</Button>
            </div>
          </div>
          {item.fields.length === 0 ? <p className="text-xs text-slate-500">Mẫu không có ô cần nhập — hệ thống tự điền.</p> : (
            <MarkerTemplateForm sectioned key={`${item.templateId}-${ownerId}`} fields={item.fields} initialValues={item.values as never} readOnly={readOnly}
              submitLabel="Lưu mẫu bổ sung"
              onSubmit={async (values) => {
                await formTemplateApi.saveSupplement(item.templateId, periodId, ownerType, ownerId, values);
                toast.success("Đã lưu mẫu bổ sung.");
                await cache.invalidateQueries({ queryKey: key });
              }} />
          )}
        </section>
      ))}
    </div>
  );
}
