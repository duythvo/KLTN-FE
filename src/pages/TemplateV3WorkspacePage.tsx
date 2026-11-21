import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle } from "@/components/ui/dialog";
import { Table,TableBody,TableCell,TableHead,TableHeader,TableRow } from "@/components/ui/table";
import { formTemplateApi } from "@/features/formTemplates/api";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import { EES_TYPE_PREFIX,errorMessage,forgetSavedTemplate,peekSavedTemplate,recreateState,templateTypeLabel,v3Routes,type V3UploadState } from "@/features/templateEditorV3/templateMeta";
import type { FormTemplateListResponse } from "@/services/formTemplate.types";
import { useMutation,useQuery,useQueryClient } from "@tanstack/react-query";
import {
CheckCircle2,FilePenLine,
FileUp,Library,Loader2,PlayCircle,Plus,RefreshCw,
Trash2
} from "lucide-react";
import { useEffect,useMemo,useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

const input = "w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm focus:outline-2 focus:outline-[#21409A]";

/**
 * "Biểu mẫu Word v3": one place to create, edit, try out and activate templates edited as real Word files.
 * The v1/v2 screens stay available until the v3 workflow is accepted.
 */
export default function TemplateV3WorkspacePage() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  /** template the editor just saved (highlighted once when coming back) */
  const [justSaved] = useState(peekSavedTemplate);
  useEffect(() => forgetSavedTemplate(), []);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("all");
  /** "Tạo biểu mẫu mới": the editor page opens at once and starts SuperDoc while the dialog is being filled in */
  const create = (initial: Partial<V3UploadState> = {}) => navigate(v3Routes.create, { state: initial });
  const [deleting, setDeleting] = useState<FormTemplateListResponse | null>(null);

  const templates = useQuery({ queryKey: ["templates-v3", "all"], queryFn: async () => (await formTemplateApi.getAll()).data.result });
  // Open the editor faster: fetch its code (SuperDoc) while the list is being read.
  useEffect(() => {
    const warm = () => { void import("./TemplateDocxEditorPage"); };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (idle) idle(warm); else window.setTimeout(warm, 1500);
  }, []);
  // Coming back from the editor: always load the list again (the template was just saved).
  const { refetch } = templates;
  useEffect(() => { void refetch(); }, [refetch]);
  const rounds = useQuery({ queryKey: ["templates-v3", "rounds"], queryFn: async () => (await innovationRoundApi.getAll({ page: 0, size: 100 })).data.result.content });

  const activate = useMutation({
    mutationFn: (id: string) => formTemplateApi.activate(id),
    onSuccess: () => { toast.success(COMMON_UI_MESSAGES.formTemplateActivated); void cache.invalidateQueries({ queryKey: ["templates-v3"] }); },
    onError: (e) => toast.error(errorMessage(e, COMMON_UI_MESSAGES.formTemplateActivateFailed)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => formTemplateApi.delete(id),
    onSuccess: () => { toast.success(COMMON_UI_MESSAGES.formTemplateDeleted); setDeleting(null); void cache.invalidateQueries({ queryKey: ["templates-v3"] }); },
    onError: (e) => toast.error(errorMessage(e, COMMON_UI_MESSAGES.formTemplateDeleteFailed)),
  });

  const all = useMemo(() => templates.data ?? [], [templates.data]);
  const q = query.trim().toLowerCase();
  // mẫu của đánh giá viên chức (loại "EES:…") quản lý ở trang "Cấu hình mẫu biểu" bên đó
  const shown = all.filter((t) => t.engineVersion === "v3" && !(t.templateType ?? "").startsWith(EES_TYPE_PREFIX))
    .filter((t) => scope === "all" || (scope === "library" ? !t.innovationRoundId : t.innovationRoundId === scope))
    .filter((t) => !q || t.name.toLowerCase().includes(q) || (t.originalFileName ?? "").toLowerCase().includes(q));

  return (
    <main className="mx-auto w-full max-w-[1400px] xl:max-w-none space-y-4" data-v3-workspace>
      <PageHeader title={"Biểu mẫu Word v3"} breadcrumbs={[{ label: "Biểu mẫu Word v3" }]} actions={<><Button className="bg-[#21409A] text-white hover:bg-[#1a347d]" onClick={() => create()}><Plus className="size-4" />Tạo biểu mẫu</Button></>} />

      <div className="flex flex-wrap items-center gap-2">
        <DataTableToolbar searchValue={query} onSearchChange={value => setQuery(value)} searchPlaceholder="Tìm theo tên biểu mẫu hoặc file…" className="min-w-[240px] flex-1" />
        <select aria-label="Phạm vi" className={`${input} w-auto`} value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="all">Tất cả phạm vi</option>
          <option value="library">Thư viện mẫu</option>
          {(rounds.data ?? []).map((r) => <option key={r.id} value={r.id}>Đợt: {r.name}</option>)}
        </select>
        <Button variant="outline" size="sm" onClick={() => void templates.refetch()} aria-label="Tải lại"><RefreshCw className={`size-4 ${templates.isFetching ? "animate-spin" : ""}`} /></Button>
      </div>

      {templates.isPending && <p role="status" className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" />Đang tải biểu mẫu…</p>}
      {templates.isError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{errorMessage(templates.error, COMMON_UI_MESSAGES.formTemplateListLoadFailed)}</p>}
      {templates.isSuccess && !shown.length && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Chưa có biểu mẫu v3 nào. <button className="font-medium text-[#21409A] underline" onClick={() => create()}>Tải file Word lên</button> để bắt đầu.
        </div>
      )}

      {shown.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <Table className="w-full min-w-[900px] text-sm" aria-label="Danh sách biểu mẫu">
            <TableHeader className="bg-slate-50 text-left text-sm text-slate-500">
              <TableRow><TableHead className="px-3 py-2">Biểu mẫu</TableHead><TableHead className="px-3 py-2">Phạm vi</TableHead><TableHead className="px-3 py-2">Loại mẫu</TableHead><TableHead className="px-3 py-2 text-center">Biến</TableHead><TableHead className="px-3 py-2">Trạng thái</TableHead><TableHead className="px-3 py-2 text-right">Thao tác</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((t) => (
                <TableRow key={t.id} data-template-row={t.id} data-just-saved={t.id === justSaved || undefined}
                  ref={t.id === justSaved ? (row) => row?.scrollIntoView({ block: "center" }) : undefined}
                  className={`border-t border-slate-100 align-top ${t.id === justSaved ? "bg-emerald-50 ring-2 ring-inset ring-emerald-300" : "hover:bg-slate-50/60"}`}>
                  <TableCell className="px-3 py-2.5">
                    <div className="font-medium text-slate-900">{t.name}{t.id === justSaved && <span className="ml-2 rounded bg-emerald-600 px-1.5 py-0.5 text-xs font-semibold text-white">Vừa lưu</span>}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className={`rounded px-1.5 py-0.5 font-semibold ${t.engineVersion === "v3" ? "bg-blue-100 text-[#21409A]" : t.engineVersion === "v2" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-700"}`}>{(t.engineVersion ?? "v1").toUpperCase()}</span>
                      <span className="truncate">{t.originalFileName}</span>
                      {t.createdAt && <span>· {new Date(t.createdAt).toLocaleDateString("vi-VN")}</span>}
                    </div>
                  </TableCell>
                  <TableCell className="px-3 py-2.5 text-slate-700">{t.innovationRoundName ? <>Đợt: {t.innovationRoundName}</> : <span className="inline-flex items-center gap-1"><Library className="size-3.5" />Thư viện</span>}</TableCell>
                  <TableCell className="px-3 py-2.5 text-slate-700"><div>{templateTypeLabel(t.templateType)}</div><div className="text-xs text-slate-500">{t.targetAudience}</div></TableCell>
                  <TableCell className="px-3 py-2.5 text-center font-semibold text-slate-800">{t.fieldCount}</TableCell>
                  <TableCell className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${t.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : t.status === "ARCHIVED" ? "bg-slate-200 text-slate-600" : "bg-amber-100 text-amber-800"}`}>
                      {t.status === "ACTIVE" ? "Đang dùng" : t.status === "ARCHIVED" ? "Lưu trữ" : "Bản nháp"}
                    </span>
                  </TableCell>
                  <TableCell className="px-3 py-2.5">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {t.engineVersion === "v3" ? (
                        <>
                          <Button size="sm" variant="outline" onClick={() => navigate(v3Routes.edit(t.id))}><FilePenLine className="size-4" />Soạn thảo</Button>
                          <Button size="sm" variant="outline" onClick={() => navigate(v3Routes.fill(t.id))}><PlayCircle className="size-4" />Điền thử</Button>
                          {t.status !== "ACTIVE" && (
                            <Button size="sm" variant="outline" className="text-emerald-700" disabled={activate.isPending} onClick={() => activate.mutate(t.id)}><CheckCircle2 className="size-4" />Kích hoạt</Button>
                          )}
                        </>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => create(recreateState(t))}>
                          <FileUp className="size-4" />Tạo lại trên v3
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="text-rose-700" aria-label={`Xoá ${t.name}`} onClick={() => setDeleting(t)}><Trash2 className="size-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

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
