import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, FileText, Loader2, Plus } from "lucide-react";
import { DataTableCard } from "@/components/common/DataTableCard";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { formTemplateApi } from "@/features/formTemplates/api";
import { DynamicTemplateForm } from "@/features/formTemplates/components/DynamicTemplateForm";
import { saveDownload } from "@/features/formTemplates/download";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import { documentBlob, unitMinutesApi, type UnitMinutes } from "@/features/unitMinutes/api";
import { getErrorMessage } from "@/lib/utils";

interface NewMinutes { roundId: string; academicYear?: string; innovationIds: string[]; departmentName?: string }

const today = () => new Date().toLocaleDateString("en-CA");
const viDateTime = (iso: string) => new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

/** Xem PDF (tab mới, như hồ sơ sáng kiến), tải Word / PDF — cho biên bản vừa lập và các biên bản đã lưu. */
function DocumentActions({ id, name }: { id: string; name: string }) {
  const [busy, setBusy] = useState<"view" | "docx" | "pdf" | null>(null);
  const view = async () => {
    const tab = window.open("", "_blank"); // mở trước khi tải, nếu không trình duyệt chặn cửa sổ bật lên
    if (!tab) { toast.error("Trình duyệt đã chặn cửa sổ mới. Hãy cho phép cửa sổ bật lên để xem PDF."); return; }
    tab.opener = null;
    setBusy("view");
    try {
      const url = URL.createObjectURL(await documentBlob(id, "pdf"));
      if (tab.closed) { URL.revokeObjectURL(url); return; }
      tab.location.replace(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) { tab.close(); toast.error(getErrorMessage(e, "Không mở được PDF")); } finally { setBusy(null); }
  };
  const run = async (kind: "view" | "docx" | "pdf") => {
    if (kind === "view") return view();
    setBusy(kind);
    try { saveDownload(await documentBlob(id, kind), `${name}.${kind}`); }
    catch (e) { toast.error(getErrorMessage(e, "Không tải được file")); } finally { setBusy(null); }
  };
  // cùng kiểu nút với "Hồ sơ sáng kiến": Xem PDF / Tải về (logo Word) / Tải PDF (logo PDF)
  return (
    <div className="flex max-w-full shrink-0 flex-wrap justify-end gap-2">
      <Button type="button" size="sm" variant="outline" className="bg-white" disabled={!!busy} onClick={() => void run("view")} aria-label={`Xem PDF ${name} trong tab mới`}>
        {busy === "view" ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />}Xem PDF
      </Button>
      <Button type="button" size="sm" variant="outline" className="bg-white" disabled={!!busy} onClick={() => void run("docx")} aria-label={`Tải file Word ${name}`}>
        {busy === "docx" ? <Loader2 className="size-4 animate-spin" /> : <img src="/icons/file-word.svg" alt="" aria-hidden="true" className="size-5 shrink-0" />}Tải về
      </Button>
      <Button type="button" size="sm" variant="outline" className="bg-white" disabled={!!busy} onClick={() => void run("pdf")} aria-label={`Tải file PDF ${name}`}>
        {busy === "pdf" ? <Loader2 className="size-4 animate-spin" /> : <img src="/icons/file-pdf.svg" alt="" aria-hidden="true" className="size-5 shrink-0" />}Tải PDF
      </Button>
    </div>
  );
}

/** Lập biên bản họp đơn vị (Mẫu 3) từ các sáng kiến đã chọn trên danh sách. */
function CreateMinutes({ draft }: { draft: NewMinutes }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [doneId, setDoneId] = useState<string | null>(null);
  const template = useQuery({
    queryKey: ["unit-minutes-template", draft.roundId],
    queryFn: async () => (await formTemplateApi.getById(await unitMinutesApi.template(draft.roundId))).data.result,
    retry: false, staleTime: 0,
  });
  const t = template.data;
  const unit = (draft.departmentName ?? user?.departmentName ?? "").toUpperCase();
  if (template.isLoading) return <p role="status" className="py-8 text-center text-sm text-slate-500">Đang mở Mẫu 3…</p>;
  if (template.isError || !t?.version) return <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{getErrorMessage(template.error, "Không mở được Mẫu 3 của đợt")}</p>;
  if (doneId) return (
    <section className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
      <p className="text-sm font-medium text-emerald-800">Đã lập biên bản cho {draft.innovationIds.length} sáng kiến và lưu trên hệ thống.</p>
      <DocumentActions id={doneId} name={t.name} />
      <Button type="button" variant="link" className="h-auto p-0" onClick={() => navigate("/innovations/unit-minutes")}>Xem các biên bản đã lập</Button>
    </section>
  );
  return (
    <DynamicTemplateForm templateId={t.id} versionId={t.version.id} fields={t.version.fieldsV2Json ?? []} fixedContext
      contextNote={`${draft.innovationIds.length} sáng kiến đã chọn được đưa vào phần "Đánh giá sáng kiến". Điền nội dung cuộc họp và nhận xét từng sáng kiến rồi bấm tạo file.`}
      initialContext={{ roundId: draft.roundId, innovationIds: draft.innovationIds }}
      initialValues={{ don_vi: unit, nam_hoc: draft.academicYear ?? "", ngay_lap: today() }}
      onSubmit={async (values, context) => {
        const res = await markerTemplateApi.generate(t.id, t.version!.id, values, "blank", { ...context, innovationIds: draft.innovationIds });
        setDoneId(res.data.result.generatedDocumentId);
        void cache.invalidateQueries({ queryKey: ["unit-minutes"] });
        toast.success("Đã tạo biên bản họp đơn vị");
      }} />
  );
}

export default function UnitMinutesPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const draft = (location.state as NewMinutes | null) ?? null;
  const creating = location.pathname.endsWith("/new");
  const list = useQuery({ queryKey: ["unit-minutes"], queryFn: () => unitMinutesApi.list(), enabled: !creating });
  const rows: UnitMinutes[] = list.data ?? [];

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-10">
      <PageHeader title={creating ? "Lập biên bản họp đơn vị" : "Biên bản họp đơn vị"}
        breadcrumbs={[{ label: "Biên bản họp đơn vị", href: "/innovations/unit-minutes" }, ...(creating ? [{ label: "Lập mới" }] : [])]} />
      {creating ? (
        draft?.innovationIds?.length ? <CreateMinutes draft={draft} /> : (
          <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p>Chọn các sáng kiến trên danh sách sáng kiến rồi bấm "Biên bản họp (Mẫu 3)".</p>
            <Button type="button" variant="outline" size="sm" onClick={() => navigate(-1)}>Quay lại</Button>
          </div>
        )
      ) : (
        <DataTableCard title="Đã lập" icon={FileText} totalCount={rows.length}>
          {list.isLoading ? <p role="status" className="py-6 text-center text-sm text-slate-500">Đang tải…</p>
            : list.isError ? <p role="alert" className="py-6 text-center text-sm text-red-700">{getErrorMessage(list.error, "Không tải được danh sách")}</p>
            : !rows.length ? (
              <div className="flex flex-col items-center gap-2 py-8 text-sm text-slate-500">
                <p>Chưa có biên bản nào.</p>
                <p className="flex items-center gap-1"><Plus className="h-4 w-4" />Chọn sáng kiến trên danh sách sáng kiến để lập biên bản.</p>
              </div>
            ) : (
              <div className="grid gap-3">
                {rows.map((m) => (
                  <div key={m.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-[#21409A]"><FileText className="size-5" /></div>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-slate-900">{m.departmentName ?? "Tất cả đơn vị"} · {m.innovationCount} sáng kiến</p>
                        <p className="mt-0.5 text-xs text-slate-500">{[m.roundName, m.generatedBy, viDateTime(m.createdAt)].filter(Boolean).join(" · ")}</p>
                      </div>
                    </div>
                    <DocumentActions id={m.id} name={`Bien ban hop don vi - ${m.departmentName ?? "QLKH"}`} />
                  </div>
                ))}
              </div>
            )}
        </DataTableCard>
      )}
    </div>
  );
}
