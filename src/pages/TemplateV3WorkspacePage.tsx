import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpCircle, CheckCircle2, FilePenLine, FileText, FileUp, Library, Loader2, PlayCircle, Plus, RefreshCw, Search, Sparkles, Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formTemplateApi } from "@/features/formTemplates/api";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import type { FormTemplateListResponse, V3UpgradeResponse } from "@/services/formTemplate.types";
import { AUDIENCES, forgetSavedTemplate, peekSavedTemplate, TEMPLATE_TYPES, templateTypeLabel, v3Routes, type V3UploadState } from "@/features/templateEditorV3/templateMeta";

type Tab = "v3" | "upgrade";
const input = "w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm focus:outline-2 focus:outline-[#21409A]";

const errorMessage = (e: unknown, fallback: string) => {
  const r = e as { response?: { data?: { message?: string; result?: unknown } } };
  const result = r.response?.data?.result;
  const detail = Array.isArray(result) ? `: ${result.join("; ")}` : "";
  return (r.response?.data?.message || (e instanceof Error ? e.message : fallback)) + detail;
};

/**
 * "Biểu mẫu Word v3": one place to create, edit, try out, activate and upgrade templates edited as real Word files.
 * The v1/v2 screens stay available until the v3 workflow is accepted.
 */
export default function TemplateV3WorkspacePage() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  /** template the editor just saved (highlighted once when coming back) */
  const [justSaved] = useState(peekSavedTemplate);
  useEffect(() => forgetSavedTemplate(), []);
  const [tab, setTab] = useState<Tab>("v3");
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("all");
  const [creating, setCreating] = useState<Partial<V3UploadState> | null>(null);
  const [upgrading, setUpgrading] = useState<FormTemplateListResponse | null>(null);
  const [deleting, setDeleting] = useState<FormTemplateListResponse | null>(null);

  const templates = useQuery({ queryKey: ["templates-v3", "all"], queryFn: async () => (await formTemplateApi.getAll()).data.result });
  // Open the editor faster: fetch its code (SuperDoc) while the list is being read.
  useEffect(() => {
    const warm = () => { void import("./TemplateDocxEditorPage"); };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (idle) idle(warm); else window.setTimeout(warm, 1500);
  }, []);
  // Coming back from the editor: always load the list again (the template was just saved or upgraded).
  const { refetch } = templates;
  useEffect(() => { void refetch(); }, [refetch]);
  const rounds = useQuery({ queryKey: ["templates-v3", "rounds"], queryFn: async () => (await innovationRoundApi.getAll({ page: 0, size: 100 })).data.result.content });

  const activate = useMutation({
    mutationFn: (id: string) => formTemplateApi.activate(id),
    onSuccess: () => { toast.success("Đã kích hoạt biểu mẫu: người dùng có thể điền."); void cache.invalidateQueries({ queryKey: ["templates-v3"] }); },
    onError: (e) => toast.error(errorMessage(e, "Không kích hoạt được biểu mẫu.")),
  });
  const remove = useMutation({
    mutationFn: (id: string) => formTemplateApi.delete(id),
    onSuccess: () => { toast.success("Đã xoá biểu mẫu."); setDeleting(null); void cache.invalidateQueries({ queryKey: ["templates-v3"] }); },
    onError: (e) => toast.error(errorMessage(e, "Không xoá được biểu mẫu.")),
  });

  const all = useMemo(() => templates.data ?? [], [templates.data]);
  const counts = { v3: all.filter((t) => t.engineVersion === "v3").length, upgrade: all.filter((t) => t.engineVersion !== "v3").length };
  const q = query.trim().toLowerCase();
  const shown = all.filter((t) => (tab === "v3" ? t.engineVersion === "v3" : t.engineVersion !== "v3"))
    .filter((t) => scope === "all" || (scope === "library" ? !t.innovationRoundId : t.innovationRoundId === scope))
    .filter((t) => !q || t.name.toLowerCase().includes(q) || (t.originalFileName ?? "").toLowerCase().includes(q));

  return (
    <main className="mx-auto max-w-[1400px] space-y-4" data-v3-workspace>
      <header className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-900"><FileText className="size-5 text-[#21409A]" />Biểu mẫu Word v3</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">
            Soạn biểu mẫu trực tiếp trên file Word: Ctrl + quét chữ để tạo biến, quét bảng, chèn ô chữ ký. File xuất ra giữ nguyên bố cục gốc.
            Biểu mẫu cũ (v1/v2) nâng cấp ở thẻ “Cần nâng cấp”.
          </p>
        </div>
        <Button className="bg-[#21409A] text-white hover:bg-[#1a347d]" onClick={() => setCreating({})}><Plus className="size-4" />Tạo biểu mẫu mới</Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" className="flex rounded-lg border border-slate-200 bg-white p-1">
          {([["v3", "Biểu mẫu v3"], ["upgrade", "Cần nâng cấp (v1/v2)"]] as const).map(([value, label]) => (
            <button key={value} role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
              className={`rounded-md px-3 py-1.5 text-sm ${tab === value ? "bg-[#21409A] font-semibold text-white" : "text-slate-600 hover:bg-slate-100"}`}>
              {label} <span className="ml-1 opacity-80">{counts[value]}</span>
            </button>
          ))}
        </div>
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" />
          <input aria-label="Tìm biểu mẫu" placeholder="Tìm theo tên biểu mẫu hoặc file…" className={`${input} pl-8`} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Phạm vi" className={`${input} w-auto`} value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="all">Tất cả phạm vi</option>
          <option value="library">Thư viện mẫu</option>
          {(rounds.data ?? []).map((r) => <option key={r.id} value={r.id}>Đợt: {r.name}</option>)}
        </select>
        <Button variant="outline" size="sm" onClick={() => void templates.refetch()} aria-label="Tải lại"><RefreshCw className={`size-4 ${templates.isFetching ? "animate-spin" : ""}`} /></Button>
      </div>

      {templates.isPending && <p role="status" className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" />Đang tải biểu mẫu…</p>}
      {templates.isError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{errorMessage(templates.error, "Không tải được danh sách biểu mẫu.")}</p>}
      {templates.isSuccess && !shown.length && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {tab === "v3" ? <>Chưa có biểu mẫu v3 nào. <button className="font-medium text-[#21409A] underline" onClick={() => setCreating({})}>Tải file Word lên</button> để bắt đầu.</>
            : "Không còn biểu mẫu cũ cần nâng cấp."}
        </div>
      )}

      {shown.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[900px] text-sm" aria-label="Danh sách biểu mẫu">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-3 py-2">Biểu mẫu</th><th className="px-3 py-2">Phạm vi</th><th className="px-3 py-2">Loại mẫu</th><th className="px-3 py-2 text-center">Biến</th><th className="px-3 py-2">Trạng thái</th><th className="px-3 py-2 text-right">Thao tác</th></tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t.id} data-template-row={t.id} data-just-saved={t.id === justSaved || undefined}
                  ref={t.id === justSaved ? (row) => row?.scrollIntoView({ block: "center" }) : undefined}
                  className={`border-t border-slate-100 align-top ${t.id === justSaved ? "bg-emerald-50 ring-2 ring-inset ring-emerald-300" : "hover:bg-slate-50/60"}`}>
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-slate-900">{t.name}{t.id === justSaved && <span className="ml-2 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">Vừa lưu</span>}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className={`rounded px-1.5 py-0.5 font-semibold ${t.engineVersion === "v3" ? "bg-blue-100 text-[#21409A]" : t.engineVersion === "v2" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-700"}`}>{(t.engineVersion ?? "v1").toUpperCase()}</span>
                      <span className="truncate">{t.originalFileName}</span>
                      {t.createdAt && <span>· {new Date(t.createdAt).toLocaleDateString("vi-VN")}</span>}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{t.innovationRoundName ? <>Đợt: {t.innovationRoundName}</> : <span className="inline-flex items-center gap-1"><Library className="size-3.5" />Thư viện</span>}</td>
                  <td className="px-3 py-2.5 text-slate-700"><div>{templateTypeLabel(t.templateType)}</div><div className="text-xs text-slate-500">{t.targetAudience}</div></td>
                  <td className="px-3 py-2.5 text-center font-semibold text-slate-800">{t.fieldCount}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${t.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : t.status === "ARCHIVED" ? "bg-slate-200 text-slate-600" : "bg-amber-100 text-amber-800"}`}>
                      {t.status === "ACTIVE" ? "Đang dùng" : t.status === "ARCHIVED" ? "Lưu trữ" : "Bản nháp"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {t.engineVersion === "v3" ? (
                        <>
                          <Button size="sm" variant="outline" onClick={() => navigate(v3Routes.edit(t.id))}><FilePenLine className="size-4" />Soạn thảo</Button>
                          <Button size="sm" variant="outline" onClick={() => navigate(v3Routes.fill(t.id))}><PlayCircle className="size-4" />Điền thử</Button>
                          {t.status !== "ACTIVE" && (
                            <Button size="sm" variant="outline" className="text-emerald-700" disabled={activate.isPending} onClick={() => activate.mutate(t.id)}><CheckCircle2 className="size-4" />Kích hoạt</Button>
                          )}
                        </>
                      ) : t.engineVersion === "v2" ? (
                        <Button size="sm" className="bg-amber-600 text-white hover:bg-amber-700" onClick={() => setUpgrading(t)}><ArrowUpCircle className="size-4" />Nâng cấp lên v3</Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setCreating({ name: t.name, templateType: t.templateType, targetAudience: t.targetAudience, innovationRoundId: t.innovationRoundId ?? null })}>
                          <FileUp className="size-4" />Tạo lại trên v3
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="text-rose-700" aria-label={`Xoá ${t.name}`} onClick={() => setDeleting(t)}><Trash2 className="size-4" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {creating && <CreateDialog initial={creating} rounds={rounds.data ?? []} onClose={() => setCreating(null)}
        onStart={(state) => navigate(v3Routes.create, { state })} />}
      {upgrading && <UpgradeDialog template={upgrading} onClose={() => setUpgrading(null)}
        onDone={async (id) => { setUpgrading(null); await cache.invalidateQueries(); navigate(v3Routes.edit(id)); }} />}
      <Dialog open={!!deleting} onOpenChange={(open) => { if (!open && !remove.isPending) setDeleting(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Xoá biểu mẫu?</DialogTitle>
            <DialogDescription className="break-words">“{deleting?.name}”, các phiên bản và tài liệu đã tạo từ biểu mẫu này sẽ bị xoá. Không thể hoàn tác.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={remove.isPending} onClick={() => setDeleting(null)}>Huỷ</Button>
            <Button className="bg-red-700 text-white hover:bg-red-800" disabled={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)}>{remove.isPending ? "Đang xoá…" : "Xoá"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function CreateDialog({ initial, rounds, onClose, onStart }: {
  initial: Partial<V3UploadState>; rounds: { id: string; name: string }[]; onClose: () => void; onStart: (state: V3UploadState) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState(initial.name ?? "");
  const [round, setRound] = useState(initial.innovationRoundId ?? "");
  const [type, setType] = useState((initial.templateType ?? "MAU_1").toUpperCase());
  const [audience, setAudience] = useState(initial.targetAudience ?? AUDIENCES[0]);
  const [error, setError] = useState("");
  const pick = (f?: File) => {
    if (!f) return;
    if (!/\.docx$/i.test(f.name)) return setError("Chỉ hỗ trợ file Word .docx (file .doc cần mở bằng Word và lưu lại dạng .docx).");
    setError("");
    setFile(f);
    if (!name.trim()) setName(f.name.replace(/\.docx$/i, ""));
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-xl" data-create-dialog>
        <DialogHeader>
          <DialogTitle>Tạo biểu mẫu Word v3</DialogTitle>
          <DialogDescription>Tải file Word gốc lên. Bước sau bạn giữ Ctrl và quét chữ để tạo biến ngay trên trang Word.</DialogDescription>
        </DialogHeader>
        <label className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed p-6 text-center ${file ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-blue-200 bg-blue-50/40 text-[#21409A]"}`}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
          <FileUp className="size-6" />
          <span className="font-medium">{file ? file.name : "Chọn hoặc kéo thả file Word (.docx)"}</span>
          {file && <span className="text-xs">{Math.round(file.size / 1024)} KB · bấm để chọn file khác</span>}
          <input aria-label="File Word" type="file" accept=".docx" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Tên biểu mẫu
            <input className={`${input} mt-1`} value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Mẫu 1 - Đơn đề nghị công nhận sáng kiến" />
          </label>
          <label className="text-sm font-medium text-slate-700">Phạm vi
            <select className={`${input} mt-1`} value={round} onChange={(e) => setRound(e.target.value)}>
              <option value="">Thư viện mẫu (dùng chung)</option>
              {rounds.map((r) => <option key={r.id} value={r.id}>Đợt: {r.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Đối tượng
            <select className={`${input} mt-1`} value={audience} onChange={(e) => setAudience(e.target.value)}>
              {AUDIENCES.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Loại mẫu
            <select className={`${input} mt-1`} value={type} onChange={(e) => setType(e.target.value)}>
              {TEMPLATE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </label>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Huỷ</Button>
          <Button className="bg-[#21409A] text-white hover:bg-[#1a347d]" disabled={!file || !name.trim()}
            onClick={() => file && onStart({ file, name: name.trim(), innovationRoundId: round || null, templateType: type, targetAudience: audience })}>
            <FilePenLine className="size-4" />Mở trình soạn thảo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function UpgradeDialog({ template, onClose, onDone }: { template: FormTemplateListResponse; onClose: () => void; onDone: (id: string) => Promise<void> }) {
  const check = useQuery({
    queryKey: ["templates-v3", "upgrade-check", template.id],
    queryFn: async () => (await markerTemplateApi.upgradeToV3(template.id, true)).data.result,
    retry: false,
  });
  const run = useMutation({
    mutationFn: async () => (await markerTemplateApi.upgradeToV3(template.id, false)).data.result,
    onSuccess: async (r: V3UpgradeResponse) => { toast.success(`Đã nâng cấp lên v3 (phiên bản ${r.version?.versionNumber}).`); await onDone(template.id); },
  });
  const report = check.data;
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !run.isPending) onClose(); }}>
      <DialogContent className="sm:max-w-lg" data-upgrade-dialog>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="size-5 text-amber-600" />Nâng cấp lên v3</DialogTitle>
          <DialogDescription className="break-words">“{template.name}”: các marker {"{{…}}"} được đổi thành biến Word (content control). Bản v2 vẫn được giữ trong lịch sử phiên bản.</DialogDescription>
        </DialogHeader>
        {check.isPending && <p role="status" className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" />Đang chạy thử chuyển đổi…</p>}
        {check.isError && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{errorMessage(check.error, "Không chuyển đổi được biểu mẫu này.")}</p>}
        {report && (
          <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" data-upgrade-report>
            <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-4" />Chạy thử thành công</p>
            <ul className="list-disc pl-5">
              <li>{report.convertedMarkers} marker sẽ thành biến Word</li>
              <li>{report.fieldCount} trường giữ nguyên cấu hình (nhãn, kiểu, bắt buộc, lựa chọn, cột bảng)</li>
            </ul>
            {report.warnings.map((w) => <p key={w} className="text-amber-800">⚠ {w}</p>)}
          </div>
        )}
        {run.isError && <p role="alert" className="text-sm text-red-700">{errorMessage(run.error, "Nâng cấp thất bại.")}</p>}
        <DialogFooter>
          <Button variant="outline" disabled={run.isPending} onClick={onClose}>Huỷ</Button>
          <Button className="bg-amber-600 text-white hover:bg-amber-700" disabled={!report || run.isPending} onClick={() => run.mutate()}>
            {run.isPending ? <><Loader2 className="size-4 animate-spin" />Đang nâng cấp…</> : <><ArrowUpCircle className="size-4" />Nâng cấp & mở trình soạn thảo</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
