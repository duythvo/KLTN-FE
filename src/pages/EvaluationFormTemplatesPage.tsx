import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, FilePenLine, Loader2, PlayCircle, Plus, RefreshCw, Trash2, Unlink } from "lucide-react";
import { toast } from "sonner";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formTemplateApi as v3Api } from "@/features/formTemplates/api";
import { DEFAULT_TEMPLATE_URL, formTemplateApi, type FormTemplateCode, type V3Field } from "@/features/evaluation/formTemplates";
import { EES_TYPE_PREFIX, eesRoutes, errorMessage, forgetSavedTemplate, peekSavedTemplate } from "@/features/templateEditorV3/templateMeta";
import type { FormTemplateListResponse } from "@/services/formTemplate.types";

const input = "w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm focus:outline-2 focus:outline-[#21409A]";
const norm = (s: string) => s.replace(/_/g, "").toLowerCase();
const FORMATTED = ["date", "number", "currency"];

/**
 * "Cấu hình mẫu biểu" đánh giá viên chức — cùng giao diện / chức năng với "Biểu mẫu Word v3" bên sáng kiến (PHASE-13):
 * mẫu soạn bằng trình soạn V3 (loại "EES:<mã biểu mẫu>", phạm vi Thư viện); "Dùng mẫu này" = gắn mẫu cho biểu mẫu,
 * mọi lần xuất biểu mẫu đó do server điền. Chưa gắn → mẫu mặc định dựng từ file gốc.
 */
export default function EvaluationFormTemplatesPage() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [justSaved] = useState(peekSavedTemplate);
  useEffect(() => forgetSavedTemplate(), []);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("all");
  const [deleting, setDeleting] = useState<FormTemplateListResponse | null>(null);

  const forms = useQuery({ queryKey: ["form-templates"], queryFn: formTemplateApi.list });
  const templates = useQuery({ queryKey: ["templates-v3", "all"], queryFn: async () => (await v3Api.getAll()).data.result });
  const fieldsOf = useQuery({ queryKey: ["form-templates-v3-options"], queryFn: formTemplateApi.v3Options });
  const { refetch } = templates;
  useEffect(() => { void refetch(); }, [refetch]); // quay về từ trình soạn: tải lại danh sách
  const refresh = () => { void cache.invalidateQueries({ queryKey: ["templates-v3"] }); void cache.invalidateQueries({ queryKey: ["form-templates"] }); void cache.invalidateQueries({ queryKey: ["form-templates-v3-options"] }); };

  const create = (code?: FormTemplateCode) => {
    const form = forms.data?.find((f) => f.code === code);
    navigate(eesRoutes.create, { state: code ? { templateType: EES_TYPE_PREFIX + code, name: form?.name, innovationRoundId: null } : {} });
  };
  const use = useMutation({
    mutationFn: ({ code, id }: { code: FormTemplateCode; id: string }) => formTemplateApi.bindV3(code, id),
    onSuccess: (r) => {
      toast.success("Đã dùng mẫu này cho biểu mẫu. Các lần xuất sau do hệ thống điền theo mẫu.");
      if (r.missing.length) toast.warning(`Biến chưa có trong mẫu (sẽ không xuất hiện): ${r.missing.join(", ")}`);
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e, "Không dùng được mẫu này.")),
  });
  const stop = useMutation({
    mutationFn: formTemplateApi.unbindV3,
    onSuccess: () => { toast.success("Đã quay về mẫu mặc định."); refresh(); },
    onError: (e) => toast.error(errorMessage(e, "Không bỏ dùng được.")),
  });
  const remove = useMutation({
    mutationFn: async (t: FormTemplateListResponse) => {
      const bound = forms.data?.find((f) => f.v3TemplateId === t.id);
      if (bound) await formTemplateApi.unbindV3(bound.code);
      return v3Api.delete(t.id);
    },
    onSuccess: () => { toast.success("Đã xoá biểu mẫu."); setDeleting(null); refresh(); },
    onError: (e) => toast.error(errorMessage(e, "Không xoá được biểu mẫu.")),
  });

  const codeOf = (t: FormTemplateListResponse) => (t.templateType ?? "").slice(EES_TYPE_PREFIX.length) as FormTemplateCode;
  const all = useMemo(() => (templates.data ?? []).filter((t) => t.engineVersion === "v3" && (t.templateType ?? "").startsWith(EES_TYPE_PREFIX)), [templates.data]);
  const q = query.trim().toLowerCase();
  const shown = all.filter((t) => scope === "all" || codeOf(t) === scope)
    .filter((t) => !q || t.name.toLowerCase().includes(q) || (t.originalFileName ?? "").toLowerCase().includes(q));

  /** Cảnh báo: trường không trùng biến nào, trường kiểu ngày / số (hệ thống gửi chữ đã định dạng). */
  const issues = (t: FormTemplateListResponse) => {
    const form = forms.data?.find((f) => f.code === codeOf(t));
    const fields = fieldsOf.data?.find((o) => o.id === t.id)?.fields ?? [];
    const names: V3Field[] = [];
    const walk = (f: V3Field) => { names.push(f); (f.columns ?? []).forEach(walk); };
    fields.forEach(walk);
    const catalog = new Set((form?.variables ?? []).map(norm));
    return {
      unknown: names.filter((f) => f.type !== "table" && f.type !== "repeat" && !catalog.has(norm(f.name))).map((f) => f.name),
      wrongType: names.filter((f) => FORMATTED.includes(f.type ?? "")).map((f) => f.name),
    };
  };

  const downloadDefault = async (code: FormTemplateCode) => {
    const blob = await (await fetch(DEFAULT_TEMPLATE_URL[code])).blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${code}_co_bien.docx`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-4 xl:max-w-none">
      <PageHeader title="Cấu hình mẫu biểu" breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Cấu hình mẫu biểu" }]}
        actions={<Button className="bg-[#21409A] text-white hover:bg-[#1a347d]" onClick={() => create()}><Plus className="size-4" />Tạo biểu mẫu</Button>} />

      {/* Biểu mẫu đánh giá viên chức và mẫu đang dùng */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
        <Table className="w-full min-w-[760px] text-sm" aria-label="Biểu mẫu đánh giá viên chức">
          <TableHeader className="bg-slate-50 text-left text-sm text-slate-500">
            <TableRow><TableHead className="px-3 py-2">Biểu mẫu</TableHead><TableHead className="px-3 py-2">Mẫu đang dùng</TableHead><TableHead className="px-3 py-2 text-center">Biến</TableHead><TableHead className="px-3 py-2 text-right">Thao tác</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {forms.isPending && <TableRow><TableCell colSpan={4} className="px-3 py-4"><span className="flex items-center gap-2 text-slate-600"><Loader2 className="size-4 animate-spin" />Đang tải…</span></TableCell></TableRow>}
            {(forms.data ?? []).map((f) => (
              <TableRow key={f.code} className="border-t border-slate-100 align-top">
                <TableCell className="px-3 py-2.5"><div className="font-medium text-slate-900">{f.name}</div><div className="font-mono text-xs text-slate-500">{f.code}</div></TableCell>
                <TableCell className="px-3 py-2.5">
                  {f.v3TemplateId ? <span className="inline-flex items-center gap-1 font-medium text-emerald-700"><CheckCircle2 className="size-4" />{f.v3TemplateName}</span>
                    : <span className="text-slate-500">Mẫu mặc định (dựng từ file gốc)</span>}
                </TableCell>
                <TableCell className="px-3 py-2.5 text-center font-semibold text-slate-800" title={f.variables.join(", ")}>{f.variables.length}</TableCell>
                <TableCell className="px-3 py-2.5">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <Button size="sm" variant="outline" title="File Word có sẵn {tênBiến} đúng chỗ — đưa vào trình soạn rồi bôi chọn từng {tênBiến} → Tạo biến" onClick={() => void downloadDefault(f.code)}>
                      <Download className="size-4" />File có biến
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => create(f.code)}><Plus className="size-4" />Tạo mẫu</Button>
                    {f.v3TemplateId && <Button size="sm" variant="ghost" className="text-rose-700" disabled={stop.isPending} onClick={() => stop.mutate(f.code)}><Unlink className="size-4" />Bỏ dùng</Button>}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mẫu đã soạn — giống danh sách "Biểu mẫu Word v3" */}
      <div className="flex flex-wrap items-center gap-2">
        <DataTableToolbar searchValue={query} onSearchChange={setQuery} searchPlaceholder="Tìm theo tên mẫu hoặc file…" className="min-w-[240px] flex-1" />
        <select aria-label="Biểu mẫu" className={`${input} w-auto`} value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="all">Tất cả biểu mẫu</option>
          {(forms.data ?? []).map((f) => <option key={f.code} value={f.code}>{f.name}</option>)}
        </select>
        <Button variant="outline" size="sm" onClick={() => void templates.refetch()} aria-label="Tải lại"><RefreshCw className={`size-4 ${templates.isFetching ? "animate-spin" : ""}`} /></Button>
      </div>

      {templates.isPending && <p role="status" className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" />Đang tải mẫu…</p>}
      {templates.isError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{errorMessage(templates.error, "Không tải được danh sách mẫu.")}</p>}
      {templates.isSuccess && !shown.length && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Chưa có mẫu nào. Bấm <strong>Tạo mẫu</strong> ở biểu mẫu cần cấu hình (nên tải <strong>File có biến</strong> trước để đưa vào trình soạn).
        </div>
      )}

      {shown.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <Table className="w-full min-w-[900px] text-sm" aria-label="Mẫu đã soạn">
            <TableHeader className="bg-slate-50 text-left text-sm text-slate-500">
              <TableRow><TableHead className="px-3 py-2">Mẫu</TableHead><TableHead className="px-3 py-2">Biểu mẫu</TableHead><TableHead className="px-3 py-2 text-center">Biến</TableHead><TableHead className="px-3 py-2">Trạng thái</TableHead><TableHead className="px-3 py-2 text-right">Thao tác</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((t) => {
                const code = codeOf(t);
                const form = forms.data?.find((f) => f.code === code);
                const inUse = form?.v3TemplateId === t.id;
                const bad = issues(t);
                return (
                  <TableRow key={t.id} className={`border-t border-slate-100 align-top ${t.id === justSaved ? "bg-emerald-50 ring-2 ring-inset ring-emerald-300" : "hover:bg-slate-50/60"}`}
                    ref={t.id === justSaved ? (row) => row?.scrollIntoView({ block: "center" }) : undefined}>
                    <TableCell className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">{t.name}{t.id === justSaved && <span className="ml-2 rounded bg-emerald-600 px-1.5 py-0.5 text-xs font-semibold text-white">Vừa lưu</span>}</div>
                      <div className="mt-0.5 text-xs text-slate-500">{t.originalFileName}{t.createdAt && ` · ${new Date(t.createdAt).toLocaleDateString("vi-VN")}`}</div>
                      {bad.wrongType.length > 0 && <div className="mt-1 text-xs text-red-700">Trường kiểu Ngày / Số (đổi sang Văn bản): {bad.wrongType.join(", ")}</div>}
                      {bad.unknown.length > 0 && <div className="mt-1 text-xs text-amber-700">Trường không trùng biến nào (sẽ để trống): {bad.unknown.join(", ")}</div>}
                    </TableCell>
                    <TableCell className="px-3 py-2.5 text-slate-700">{form?.name ?? code}</TableCell>
                    <TableCell className="px-3 py-2.5 text-center font-semibold text-slate-800">{t.fieldCount}</TableCell>
                    <TableCell className="px-3 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${inUse ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{inUse ? "Đang dùng" : "Chưa dùng"}</span>
                    </TableCell>
                    <TableCell className="px-3 py-2.5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => navigate(eesRoutes.edit(t.id))}><FilePenLine className="size-4" />Soạn thảo</Button>
                        <Button size="sm" variant="outline" onClick={() => navigate(eesRoutes.fill(t.id))}><PlayCircle className="size-4" />Điền thử</Button>
                        {!inUse && form && (
                          <Button size="sm" variant="outline" className="text-emerald-700" disabled={use.isPending || bad.wrongType.length > 0}
                            onClick={() => use.mutate({ code, id: t.id })}><CheckCircle2 className="size-4" />Dùng mẫu này</Button>
                        )}
                        <Button size="sm" variant="ghost" className="text-rose-700" aria-label={`Xoá ${t.name}`} onClick={() => setDeleting(t)}><Trash2 className="size-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!deleting} onOpenChange={(open) => { if (!open && !remove.isPending) setDeleting(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Xoá mẫu?</DialogTitle>
            <DialogDescription className="break-words">“{deleting?.name}” và các phiên bản sẽ bị xoá. Nếu đang dùng, biểu mẫu quay về mẫu mặc định.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={remove.isPending} onClick={() => setDeleting(null)}>Huỷ</Button>
            <Button className="bg-red-700 text-white hover:bg-red-800" disabled={remove.isPending} onClick={() => deleting && remove.mutate(deleting)}>{remove.isPending ? "Đang xoá…" : "Xoá"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
