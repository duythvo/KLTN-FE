import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { PenLine, RefreshCw } from "lucide-react";
import { apiClient } from "@/lib/axios";
import { getErrorMessage } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useOptionalAuth } from "@/context/AuthContext";
import { evaluationApi } from "@/features/evaluation/api";
import { departmentApi } from "@/features/departments/api";
import { userApi } from "@/features/users/api";
import { signFlowApi, type SignPlanStep } from "@/features/evaluation/signFlowApi";
import { useDataCatalog } from "@/features/templateEditorV3/eesCatalog";
import { markerTemplateApi } from "../markerApi";
import { valueIssues, type MarkerFormValues } from "../markerFormValidation";
import type { FieldSchema, ResolvedSources, SourceContext } from "@/services/formTemplate.types";
import { MarkerTemplateForm } from "./MarkerTemplateForm";

const DocxViewer = lazy(() => import("@/features/templateEditorV3/DocxViewer"));
const SCHOOL = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "ADMIN_TCHC", "TV_HOI_DONG_TRUONG", "CHU_TICH_HD_TRUONG"];
const select = "mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-sm";

const isSignInfo = (f: FieldSchema) => f.source?.kind === "system" && (f.source.key === "signStepName" || f.source.key === "signStepDate");

/**
 * Điền biểu mẫu đánh giá viên chức / thi đua: chọn đợt, đơn vị, người → hệ thống tự lấy "Dữ liệu hệ thống"; phần còn lại người điền nhập.
 * Ô chữ ký có người ký không điền ở đây: văn bản được "Gửi ký" và ký lần lượt theo luồng của mẫu.
 */
export function EesTemplateForm({ templateId, versionId, templateName, fields }: { templateId: string; versionId: string; templateName: string; fields: FieldSchema[] }) {
  const user = useOptionalAuth()?.user;
  const school = user?.roles?.some((r) => SCHOOL.includes(r.name));
  const catalog = useDataCatalog().data;
  const navigate = useNavigate();
  const [context, setContext] = useState<SourceContext>({});
  const values = useRef<MarkerFormValues>({});
  const [preview, setPreview] = useState<Blob | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /** values being sent for signing (a snapshot: the form keeps its own state) */
  const [sending, setSending] = useState<MarkerFormValues | null>(null);

  // dữ liệu trang của chức năng gửi kèm (không có trang ở đây): người điền nhập thay
  // ô của bước ký sau (cột BGH chấm…) do người ký ở bước đó điền
  const formFields = useMemo(() => fields.filter((f) => !(f.type === "signature" && f.signer) && !isSignInfo(f) && !f.fillStep).map((f) => {
    if (f.source?.kind !== "system" || !catalog) return f;
    const entry = catalog.entries.find((e) => e.key === f.source!.key);
    return entry && !entry.server ? { ...f, source: undefined } : f;
  }), [fields, catalog]);
  const flow = fields.filter((f) => f.type === "signature" && f.signer);
  const computed = new Set(formFields.filter((f) => f.source?.kind === "system").map((f) => f.name));

  const periods = useQuery({ queryKey: ["evaluation-periods"], queryFn: evaluationApi.getPeriods, staleTime: 60_000 });
  const departments = useQuery({ queryKey: ["source-form-departments"], enabled: !!school, queryFn: async () => (await departmentApi.getAll({ size: 200 })).data.result.content });
  const periodId = context.periodId ?? periods.data?.[0]?.id;
  const ctx: SourceContext = { ...context, periodId };
  // hệ thống luôn tính lại dữ liệu của nó (giá trị cũ của trường hệ thống không gửi lên)
  const ownValues = () => Object.fromEntries(Object.entries(values.current).filter(([k]) => !computed.has(k)));
  const resolved = useQuery({
    queryKey: ["ees-form-resolve", templateId, versionId, periodId, context.departmentId, context.userId], enabled: !!periodId && !!catalog,
    refetchOnWindowFocus: false, staleTime: 0,
    queryFn: async () => {
      const r = (await apiClient.post<{ result: ResolvedSources }>(`/api/form-templates/${templateId}/resolve`, { versionId, values: ownValues(), context: ctx })).data.result;
      values.current = r.values;
      return r;
    },
  });

  // đơn vị đang lấy dữ liệu: đơn vị đã chọn, không thì đơn vị server suy ra (của người dùng)
  const departmentId = context.departmentId ?? resolved.data?.context.departmentId ?? undefined;
  const people = useQuery({ queryKey: ["ees-form-people", departmentId], enabled: !!departmentId,
    queryFn: async () => (await userApi.getAll({ departmentId: departmentId!, size: 500 })).data.result.content });
  const check = () => {
    const issues = valueIssues(formFields.filter((f) => !computed.has(f.name)), values.current);
    if (issues.length) { toast.error(issues.slice(0, 3).map((i) => i.message).join("; ")); return false; }
    return true;
  };
  const render = async () => (await markerTemplateApi.preview(templateId, versionId, values.current, ctx)).data;
  const act = async (label: string, action: () => Promise<void>) => {
    setBusy(label);
    try { await action(); } catch (e) { toast.error(getErrorMessage(e, "Không thực hiện được.")); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <label className="min-w-48 flex-1 text-sm">Đợt đánh giá
          <select aria-label="Đợt đánh giá" className={select} value={periodId ?? ""} onChange={(e) => setContext({ ...context, periodId: e.target.value })}>
            {periods.data?.map((p) => <option key={p.id} value={p.id}>{p.name || p.academicYear}</option>)}
          </select>
        </label>
        {school && (
          <label className="min-w-48 flex-1 text-sm">Đơn vị
            <select aria-label="Đơn vị" className={select} value={context.departmentId ?? ""} onChange={(e) => setContext({ ...context, departmentId: e.target.value || undefined, userId: undefined })}>
              <option value="">— Đơn vị của tôi —</option>
              {departments.data?.map((d) => <option key={d.id} value={d.id}>{d.departmentName}</option>)}
            </select>
          </label>
        )}
        <label className="min-w-48 flex-1 text-sm">Người được đánh giá / đề nghị
          <select aria-label="Người" className={select} value={context.userId ?? ""} onChange={(e) => setContext({ ...context, userId: e.target.value || undefined })}>
            <option value="">— Tôi —</option>
            {people.data?.map((u) => <option key={u.id} value={u.id}>{u.fullName}{u.personalId ? ` (${u.personalId})` : ""}</option>)}
          </select>
        </label>
        <Button type="button" variant="outline" disabled={resolved.isFetching} onClick={() => void resolved.refetch()}><RefreshCw className="size-4" />Cập nhật dữ liệu</Button>
      </div>
      {resolved.isFetching && <p role="status" className="text-sm text-slate-600">Đang lấy dữ liệu hệ thống…</p>}
      {resolved.isError && <p role="alert" className="text-sm text-red-700">{getErrorMessage(resolved.error, "Không lấy được dữ liệu hệ thống.")}</p>}
      {!!resolved.data?.warnings.length && (
        <div role="status" className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <ul className="list-disc pl-5">{resolved.data.warnings.map((w, i) => <li key={i}>{formFields.find((f) => f.name === w.path)?.label ?? w.path}: {w.message}</li>)}</ul>
        </div>
      )}
      {resolved.data && (
        <MarkerTemplateForm sectioned key={resolved.dataUpdatedAt} fields={formFields} initialValues={resolved.data.values}
          onChange={(next) => { values.current = next; }}
          previewing={busy === "preview"}
          onPreview={(v) => { values.current = v; void act("preview", async () => setPreview(await render())); }}
          onSubmit={async (v) => { values.current = v; await act("word", async () => saveAs(await render(), `${templateName}.docx`)); }} />
      )}
      {resolved.data && flow.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
          <p className="min-w-0 flex-1 text-sm text-emerald-900">Mẫu có <b>{flow.length}</b> ô chữ ký theo luồng: gửi ký để từng người ký lần lượt.
            {fields.some((f) => f.fillStep) && <> Người ký ở các bước sau sẽ điền thêm <b>{fields.filter((f) => f.fillStep).length}</b> ô của mình (ví dụ cột BGH chấm).</>}</p>
          <Button type="button" className="bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => { if (check()) setSending({ ...values.current }); }}><PenLine className="size-4" />Gửi ký…</Button>
        </div>
      )}
      {sending && <SendForSigning templateId={templateId} defaultTitle={templateName} values={sending} context={ctx}
        onClose={() => setSending(null)} onSent={(id) => navigate(`/evaluation/sign-requests/${id}`)} />}
      <Dialog open={!!preview} onOpenChange={(open) => { if (!open) setPreview(null); }}>
        <DialogContent className="max-h-[95vh] sm:max-w-6xl" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Xem trước: {templateName}</DialogTitle></DialogHeader>
          {preview && <Suspense fallback={<p role="status">Đang mở trình xem Word…</p>}><DocxViewer file={preview} className="h-[75vh]" /></Suspense>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Gửi ký: tên văn bản + người ký từng bước (chọn khi có nhiều người phù hợp hoặc ô "người gửi chọn"). */
function SendForSigning({ templateId, defaultTitle, values, context, onClose, onSent }: {
  templateId: string; defaultTitle: string; values: MarkerFormValues; context: SourceContext; onClose: () => void; onSent: (id: string) => void;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [sendingNow, setSendingNow] = useState(false);
  const plan = useQuery({ queryKey: ["sign-plan", templateId, context], queryFn: () => signFlowApi.plan(templateId, values, context), staleTime: 0 });
  const needsPick = (s: SignPlanStep) => !s.preSigned && (s.signerKind === "PICK" || s.candidates.length > 1);
  const send = async () => {
    setSendingNow(true);
    try { onSent((await signFlowApi.create({ templateId, title: title.trim(), values, context, picks })).id); toast.success("Đã gửi ký."); }
    catch (e) { toast.error(getErrorMessage(e, "Không gửi ký được.")); }
    finally { setSendingNow(false); }
  };
  const ready = !!title.trim() && !!plan.data && plan.data.every((s) => !needsPick(s) || picks[s.fieldName]) && plan.data.every((s) => s.preSigned || s.signerKind === "PICK" || s.candidates.length > 0);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-xl" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Gửi ký</DialogTitle></DialogHeader>
        <label className="block text-sm font-medium">Tên văn bản
          <input className={select} maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        {plan.isPending && <p role="status" className="text-sm text-slate-600">Đang tìm người ký…</p>}
        {plan.isError && <p role="alert" className="text-sm text-red-700">{getErrorMessage(plan.error, "Không lập được luồng ký.")}</p>}
        <ol className="space-y-2">
          {plan.data?.map((s) => (
            <li key={s.fieldName} className="rounded-lg border border-slate-200 p-2 text-sm">
              <p><b>Bước {s.step}</b> · {s.fieldLabel}</p>
              {s.preSigned ? <p className="text-emerald-700">Đã có chữ ký từ quy trình</p>
                : s.signerKind === "PICK" ? <PickUser value={picks[s.fieldName]} onChange={(id) => setPicks({ ...picks, [s.fieldName]: id })} />
                : s.candidates.length === 0 ? <p className="text-rose-700">Không tìm thấy người ký phù hợp — kiểm tra đơn vị / người đã chọn.</p>
                : s.candidates.length === 1 ? <p className="text-slate-600">{s.candidates[0].name}{s.candidates[0].departmentName ? ` · ${s.candidates[0].departmentName}` : ""}</p>
                : <select aria-label={`Người ký ${s.fieldLabel}`} className={select} value={picks[s.fieldName] ?? ""} onChange={(e) => setPicks({ ...picks, [s.fieldName]: e.target.value })}>
                    <option value="">— Chọn người ký —</option>
                    {s.candidates.map((c) => <option key={c.id} value={c.id}>{c.name}{c.departmentName ? ` · ${c.departmentName}` : ""}</option>)}
                  </select>}
            </li>
          ))}
        </ol>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Huỷ</Button>
          <Button className="bg-emerald-700 text-white hover:bg-emerald-800" disabled={!ready || sendingNow} onClick={() => void send()}>{sendingNow ? "Đang gửi…" : "Gửi ký"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PickUser({ value, onChange }: { value?: string; onChange: (id: string) => void }) {
  const [keyword, setKeyword] = useState("");
  const users = useQuery({ queryKey: ["sign-pick-users", keyword], enabled: keyword.trim().length >= 2,
    queryFn: async () => (await userApi.getAll({ keyword: keyword.trim(), size: 20 })).data.result.content });
  return (
    <div className="space-y-1">
      <input aria-label="Tìm người ký" className={select} placeholder="Gõ ít nhất 2 ký tự: tên hoặc mã nhân sự" value={keyword} onChange={(e) => setKeyword(e.target.value)} />
      {users.data && (
        <select aria-label="Chọn người ký" className={select} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">— Chọn —</option>
          {users.data.map((u) => <option key={u.id} value={u.id}>{u.fullName}{u.departmentName ? ` · ${u.departmentName}` : ""}</option>)}
        </select>
      )}
    </div>
  );
}
