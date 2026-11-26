import { lazy, Suspense, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { CheckCircle2, Circle, Clock, Download, PenLine, Undo2, XCircle } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOptionalAuth } from "@/context/AuthContext";
import { getErrorMessage } from "@/lib/utils";
import { SIGN_STATUS_LABEL, signFlowApi, type SignRequestView } from "@/features/evaluation/signFlowApi";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";

const DocxViewer = lazy(() => import("@/features/templateEditorV3/DocxViewer"));
const SCHOOL = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "ADMIN_TCHC"];
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("vi-VN") : "");

/** Văn bản điền từ biểu mẫu đi qua luồng ký: danh sách (chờ tôi ký / tôi gửi / tất cả) và chi tiết một văn bản. */
export default function SignRequestsPage() {
  const { id } = useParams();
  return id ? <Detail id={id} /> : <List />;
}

function List() {
  const school = useOptionalAuth()?.user?.roles?.some((r) => SCHOOL.includes(r.name));
  const [box, setBox] = useState<"waiting" | "mine" | "all">("waiting");
  const rows = useQuery({ queryKey: ["sign-requests", box], queryFn: () => signFlowApi.list(box) });
  return (
    <main className="mx-auto w-full max-w-[1200px] space-y-4">
      <PageHeader title="Văn bản ký" breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Văn bản ký" }]} />
      <Tabs value={box} onValueChange={(v) => setBox(v as typeof box)}>
        <TabsList>
          <TabsTrigger value="waiting">Giao cho tôi ký</TabsTrigger>
          <TabsTrigger value="mine">Tôi đã gửi</TabsTrigger>
          {school && <TabsTrigger value="all">Tất cả</TabsTrigger>}
        </TabsList>
      </Tabs>
      {rows.isPending && <p role="status" className="text-sm text-slate-600">Đang tải…</p>}
      {rows.isError && <p role="alert" className="text-sm text-red-700">Không tải được danh sách. <button className="underline" onClick={() => void rows.refetch()}>Thử lại</button></p>}
      {rows.data?.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Chưa có văn bản nào.</p>}
      <ul className="space-y-2">
        {rows.data?.map((r) => (
          <li key={r.id}>
            <Link to={`/evaluation/sign-requests/${r.id}`} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 hover:border-[#21409A]">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-900">{r.title}</p>
                <p className="text-xs text-slate-500">{r.templateName} · {r.createdByName} gửi lúc {when(r.createdAt)}</p>
              </div>
              {r.myPendingStepId && <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Tới lượt bạn ký</span>}
              <StatusBadge r={r} />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

function StatusBadge({ r }: { r: SignRequestView }) {
  const cls = { SIGNING: "bg-blue-100 text-blue-900", RETURNED: "bg-rose-100 text-rose-900", COMPLETED: "bg-emerald-100 text-emerald-900", CANCELLED: "bg-slate-100 text-slate-600" }[r.status];
  const total = new Set(r.steps.map((s) => s.step)).size;
  return <span className={`rounded px-2 py-0.5 text-xs font-semibold ${cls}`}>{SIGN_STATUS_LABEL[r.status]}{r.status === "SIGNING" && r.currentStep ? ` · bước ${[...new Set(r.steps.map((s) => s.step))].sort((a, b) => a - b).indexOf(r.currentStep) + 1}/${total}` : ""}</span>;
}

function Detail({ id }: { id: string }) {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const request = useQuery({ queryKey: ["sign-request", id], queryFn: () => signFlowApi.get(id) });
  const [preview, setPreview] = useState<Blob | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const done = (r: SignRequestView, message: string) => { cache.setQueryData(["sign-request", id], r); void cache.invalidateQueries({ queryKey: ["sign-requests"] }); toast.success(message); setPreview(null); };
  const sign = useMutation({ mutationFn: (values?: Record<string, unknown>) => signFlowApi.sign(id, request.data!.myPendingStepId!, values),
    onSuccess: (r) => done(r, "Đã ký."), onError: (e) => toast.error(getErrorMessage(e, "Không ký được.")) });
  const giveBack = useMutation({ mutationFn: (text: string) => signFlowApi.giveBack(id, request.data!.myPendingStepId!, text),
    onSuccess: (r) => { setReason(null); done(r, "Đã trả lại cho người lập."); }, onError: (e) => toast.error(getErrorMessage(e, "Không trả lại được.")) });
  const cancel = useMutation({ mutationFn: () => signFlowApi.cancel(id), onSuccess: (r) => done(r, "Đã huỷ văn bản."), onError: (e) => toast.error(getErrorMessage(e, "Không huỷ được.")) });
  const view = async () => { try { setPreview(await signFlowApi.document(id)); } catch (e) { toast.error(getErrorMessage(e, "Không mở được văn bản.")); } };
  const download = async () => { try { saveAs(await signFlowApi.document(id), `${request.data?.title ?? "van_ban"}.docx`); } catch (e) { toast.error(getErrorMessage(e, "Không tải được.")); } };

  if (request.isPending) return <p role="status" className="p-4 text-sm">Đang mở văn bản…</p>;
  if (request.isError) return <p role="alert" className="p-4 text-sm text-red-700">{getErrorMessage(request.error, "Không mở được văn bản.")} <button className="underline" onClick={() => navigate("/evaluation/sign-requests")}>Về danh sách</button></p>;
  const r = request.data;
  const steps = [...new Set(r.steps.map((s) => s.step))].sort((a, b) => a - b);
  const busy = sign.isPending || giveBack.isPending || cancel.isPending;
  return (
    <main className="mx-auto w-full max-w-[1200px] space-y-4">
      <PageHeader title={r.title} breadcrumbs={[{ label: "Văn bản ký", href: "/evaluation/sign-requests" }, { label: r.title }]} badge={<StatusBadge r={r} />} />
      <p className="text-sm text-slate-600">{r.templateName} · {r.createdByName} gửi lúc {when(r.createdAt)}</p>
      {r.status === "RETURNED" && <p role="status" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900"><b>{r.returnedByName}</b> trả lại: {r.returnReason}</p>}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-800">Luồng ký</h2>
        <ol className="space-y-3">
          {steps.map((n, i) => (
            <li key={n} className="flex gap-3">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold">{i + 1}</span>
              <ul className="flex-1 space-y-1">
                {r.steps.filter((s) => s.step === n).map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm">
                    {s.status === "SIGNED" ? <CheckCircle2 className="size-4 text-emerald-600" /> : s.status === "PENDING" ? <Clock className="size-4 text-amber-600" /> : <Circle className="size-4 text-slate-300" />}
                    <span className="font-medium">{s.fieldLabel || s.fieldName}</span>
                    <span className="text-slate-600">— {s.status === "SIGNED" ? `${s.signerName} ký lúc ${when(s.signedAt)}` : s.assigneeName ?? "chưa có người ký"}{s.status === "PENDING" ? " (đang chờ)" : ""}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void view()}>Xem văn bản</Button>
        <Button variant="outline" onClick={() => void download()}><Download className="size-4" />Tải Word</Button>
        {r.myPendingStepId && <>
          {!r.myFields?.length && <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={busy} onClick={() => sign.mutate(undefined)}><PenLine className="size-4" />{sign.isPending ? "Đang ký…" : "Ký văn bản"}</Button>}
          <Button variant="outline" className="text-rose-700" disabled={busy} onClick={() => setReason("")}><Undo2 className="size-4" />Trả lại</Button>
        </>}
        {r.canCancel && <Button variant="outline" disabled={busy} onClick={() => cancel.mutate()}><XCircle className="size-4" />Huỷ văn bản</Button>}
      </div>
      {r.myPendingStepId && !!r.myFields?.length && (
        <section className="space-y-2 rounded-xl border border-[#21409A]/30 bg-blue-50/40 p-4">
          <h2 className="text-sm font-semibold text-[#21409A]">Phần bạn cần điền trước khi ký ({r.myFields.length} ô)</h2>
          <MarkerTemplateForm sectioned fields={r.myFields} initialValues={r.myValues ?? {}} submitLabel={sign.isPending ? "Đang ký…" : "Lưu phần điền & ký"}
            onSubmit={async (values) => { await sign.mutateAsync(values); }} />
        </section>
      )}
      {r.myPendingStepId && <p className="text-xs text-slate-500">Ký bằng chữ ký trong Hồ sơ cá nhân. Đọc kỹ văn bản trước khi ký.</p>}

      {reason !== null && (
        <section className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/50 p-4">
          <label className="block text-sm font-medium">Lý do trả lại
            <textarea autoFocus className="mt-1 h-24 w-full rounded-md border border-slate-300 p-2 text-sm" maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="flex gap-2">
            <Button className="bg-rose-700 text-white hover:bg-rose-800" disabled={!reason.trim() || giveBack.isPending} onClick={() => giveBack.mutate(reason.trim())}>Trả lại cho người lập</Button>
            <Button variant="outline" onClick={() => setReason(null)}>Huỷ</Button>
          </div>
        </section>
      )}
      {preview && <Suspense fallback={<p role="status">Đang mở trình xem Word…</p>}><DocxViewer file={preview} className="h-[75vh] rounded-xl border" /></Suspense>}
    </main>
  );
}
