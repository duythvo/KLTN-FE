import { useEffect, useMemo, useState } from "react";
import { InputFieldsPreview } from "@/features/evaluation/InputFieldsPreview";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Check, CheckCircle2, Copy, History, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { PageLoading } from "@/components/common/PageLoading";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formTemplateApi as v3Api } from "@/features/formTemplates/api";
import { DEFAULT_TEMPLATE_URL, formTemplateApi, type FormTemplateCode, type FormTemplateStatus } from "@/features/evaluation/formTemplates";
import { TemplateFilters, TemplateGrid } from "@/features/innovationRounds/components/LibraryTemplatePicker";
import { templateAppearance } from "@/features/formTemplates/templateAppearance";
import { useCloneTemplate } from "@/features/formTemplates/hooks/useFormTemplates";
import { useDataCatalog } from "@/features/templateEditorV3/eesCatalog";
import { filterTemplates } from "@/features/innovationRounds/templateFilter";
import { EES_TYPE_PREFIX, eesRoutes, errorMessage, forgetSavedTemplate, peekSavedTemplate } from "@/features/templateEditorV3/templateMeta";
import type { FormTemplateListResponse } from "@/services/formTemplate.types";

const primary = "bg-[#21409A] text-white hover:bg-[#1b347d]";
const PAGE_SIZE = 10;
type View = "functions" | "library";

/**
 * "Cấu hình mẫu biểu" đánh giá viên chức / thi đua — cùng bố cục với thư viện biểu mẫu bên sáng kiến:
 *   · Theo chức năng: mỗi chức năng (Mẫu 01, Tờ trình…) dùng mẫu nào; tạo mẫu từ bộ biểu mẫu gốc hoặc soạn mới.
 *   · Thư viện: các mẫu đã soạn (loại "EES:<mã>") dạng card; "Sử dụng" = dùng mẫu cho chức năng của nó.
 */
export default function EvaluationFormTemplatesPage() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  // Không còn cấp Trường: bỏ biến cấp Trường / BGH (chữ ký người có thẩm quyền, cột BGH, ghi chú Mẫu 07…) khỏi mẫu đang dùng
  const [stripping, setStripping] = useState(false);
  const stripSchoolFields = async () => {
    setStripping(true);
    try {
      const preview = await formTemplateApi.schoolFields();
      if (!preview.length) { toast.success("Các mẫu đang dùng không còn biến cấp Trường."); return; }
      const lines = preview.map((p) => `• ${p.templateName}: ${p.removed.length} biến`).join("\n");
      if (!window.confirm(`Bỏ biến cấp Trường / Ban giám hiệu khỏi ${preview.length} mẫu (nội dung Word giữ nguyên; mỗi mẫu thành phiên bản mới, đợt đã tạo giữ phiên bản cũ):\n${lines}\n\nTiếp tục?`)) return;
      const done = await formTemplateApi.removeSchoolFields();
      toast.success(`Đã bỏ biến cấp Trường khỏi ${done.length} mẫu.`);
      void cache.invalidateQueries();
    } catch (e) {
      toast.error(errorMessage(e, "Không bỏ được biến cấp Trường."));
    } finally {
      setStripping(false);
    }
  };
  const [justSaved] = useState(peekSavedTemplate);
  useEffect(() => forgetSavedTemplate(), []);
  const [view, setView] = useState<View>(justSaved ? "library" : "functions");
  const [keyword, setKeyword] = useState("");
  const [audience, setAudience] = useState("ALL");
  const [page, setPage] = useState(0);
  const [deleting, setDeleting] = useState<FormTemplateListResponse | null>(null);

  const forms = useQuery({ queryKey: ["form-templates"], queryFn: formTemplateApi.list });
  const templates = useQuery({ queryKey: ["templates-v3", "all"], queryFn: async () => (await v3Api.getAll()).data.result });
  const refresh = () => { void cache.invalidateQueries({ queryKey: ["templates-v3"] }); void cache.invalidateQueries({ queryKey: ["form-templates"] }); };
  // đổi bộ lọc / tab: về trang đầu
  const search = (v: string) => { setKeyword(v); setPage(0); };
  const filterAudience = (v: string) => { setAudience(v); setPage(0); };

  const use = useMutation({
    mutationFn: ({ code, id }: { code: FormTemplateCode; id: string }) => formTemplateApi.bindV3(code, id),
    onSuccess: (r) => {
      toast.success("Đã dùng mẫu này cho chức năng. Các lần xuất sau do hệ thống điền theo mẫu.");
      if (r.missing.length) toast.warning(`Dữ liệu chức năng gửi mà mẫu chưa dùng: ${r.missing.join(", ")}`);
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e, "Không dùng được mẫu này.")),
  });
  const stop = useMutation({
    mutationFn: formTemplateApi.unbindV3,
    onSuccess: () => { toast.success("Đã quay về mẫu mặc định."); refresh(); },
    onError: (e) => toast.error(errorMessage(e, "Không bỏ dùng được.")),
  });
  const fromDefault = useMutation({
    mutationFn: formTemplateApi.fromDefault,
    onSuccess: (r) => { toast.success(`Đã tạo mẫu từ bộ biểu mẫu gốc (${r.fields} biến) và dùng cho chức năng.`); refresh(); },
    onError: (e) => toast.error(errorMessage(e, "Không tạo được mẫu.")),
  });
  const clone = useCloneTemplate();
  const duplicate = (t: FormTemplateListResponse) => clone.mutate({ templateId: t.id, targetRoundId: null }, {
    onSuccess: () => { toast.success("Đã nhân bản vào thư viện."); refresh(); },
    onError: (e) => toast.error(errorMessage(e, "Không nhân bản được.")),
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
  const formOf = (t: FormTemplateListResponse) => forms.data?.find((f) => f.code === codeOf(t));
  const library = useMemo(() => (templates.data ?? []).filter((t) => t.engineVersion === "v3" && (t.templateType ?? "").toUpperCase().startsWith(EES_TYPE_PREFIX)), [templates.data]);
  // đối tượng = nhóm người dùng của chức năng (theo giai đoạn): lọc theo chức năng của mẫu, không theo chữ đã lưu
  const catalog = useDataCatalog().data;
  const slotOfCode = (code: string) => catalog?.slots.find((s) => s.code === code);
  // nhóm người dùng của các chức năng; thêm đối tượng đã lưu trên mẫu (server cũ chưa gửi nhóm vẫn lọc được)
  const audiences = [...new Set([...(catalog?.slots ?? []).map((s) => s.audience), ...library.map((t) => t.targetAudience)]
    .filter((a): a is string => !!a && a !== "ALL"))];
  const forAudience = (code: string, saved?: string | null) => audience === "ALL" || (slotOfCode(code)?.audience ?? saved) === audience;
  const shownLibrary = filterTemplates(library, keyword, "ALL").filter((t) => forAudience(codeOf(t), t.targetAudience));
  const shownForms = (forms.data ?? []).filter((f) => forAudience(f.code) && (!keyword.trim() || `${f.name} ${f.code}`.toLowerCase().includes(keyword.trim().toLowerCase())));
  const total = view === "library" ? shownLibrary.length : shownForms.length;
  const slice = <T,>(list: T[]) => list.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const busy = use.isPending || stop.isPending || fromDefault.isPending || remove.isPending || clone.isPending;

  const create = (code?: FormTemplateCode) => {
    const form = forms.data?.find((f) => f.code === code);
    navigate(eesRoutes.create, { state: code ? { templateType: EES_TYPE_PREFIX + code, name: form?.name, innovationRoundId: null } : {} });
  };
  const downloadDefault = async (code: FormTemplateCode) => {
    const blob = await (await fetch(DEFAULT_TEMPLATE_URL[code])).blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${code}_co_bien.docx`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // ---------------------------------------------------------------- cards

  const libraryActions = (t: FormTemplateListResponse) => {
    const form = formOf(t);
    const inUse = !!form && form.v3TemplateId === t.id;
    return <>
      {inUse
        ? <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-50 px-3 text-sm font-medium text-emerald-800"><CheckCircle2 className="size-4" />Đang dùng</span>
        : <Button className={`h-9 shrink-0 whitespace-nowrap ${templateAppearance(t.templateType).buttonClassName}`} disabled={busy || !form} onClick={() => form && use.mutate({ code: form.code, id: t.id })}>
            <Check className="size-4" />Sử dụng
          </Button>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" disabled={busy} aria-label={`Thao tác mẫu ${t.name}`} className="size-9 shrink-0"><MoreHorizontal className="size-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => navigate(eesRoutes.edit(t.id))}><Pencil className="size-4" />Sửa</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => duplicate(t)}><Copy className="size-4" />Nhân bản</DropdownMenuItem>
          {inUse && form && <DropdownMenuItem onSelect={() => stop.mutate(form.code)}><BookOpen className="size-4" />Bỏ dùng</DropdownMenuItem>}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-rose-700 focus:text-rose-800" onSelect={() => setDeleting(t)}><Trash2 className="size-4" />Xóa</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>;
  };

  // cùng màu với card của mẫu thư viện cho chức năng này (bảng màu của thư viện sáng kiến)
  const functionCard = (f: FormTemplateStatus) => { const look = templateAppearance(EES_TYPE_PREFIX + f.code); return (
    <article key={f.code}
      className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-xl border bg-white p-4 transition-colors sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-5 ${look.cardClassName}`}>
      <div aria-hidden className={`flex size-12 items-center justify-center rounded-full ${look.iconClassName}`}><look.Icon className="size-5" /></div>
      <div className="min-w-0">
        <h3 className="break-words text-base font-semibold leading-relaxed text-primary">{f.name}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
          {slotOfCode(f.code)?.audience && <span>{slotOfCode(f.code)!.audience} · {slotOfCode(f.code)!.stage}</span>}
          {f.v3TemplateId
            ? <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="size-4" />Đang dùng: {f.v3TemplateName}</span>
            : <span>Chưa có mẫu — đang xuất bằng mẫu mặc định</span>}
        </p>
        {f.v3TemplateId && <InputFieldsPreview code={f.code} />}
      </div>
      <div className="col-span-2 flex flex-wrap items-center justify-end gap-2 sm:col-span-1 sm:flex-nowrap">
        {/* cùng bố cục với card thư viện sáng kiến: nút chính có màu + menu ⋯ (Sửa · Nhân bản · — · Xóa) */}
        <Button className={`h-9 shrink-0 whitespace-nowrap ${look.buttonClassName}`} disabled={busy}
          onClick={() => f.v3TemplateId ? navigate(eesRoutes.edit(f.v3TemplateId)) : fromDefault.mutate(f.code)}>
          {f.v3TemplateId ? <Pencil className="size-4" /> : <Plus className="size-4" />}{f.v3TemplateId ? "Sửa" : "Tạo mẫu"}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" disabled={busy} aria-label={`Thao tác ${f.name}`} className="size-9 shrink-0"><MoreHorizontal className="size-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {f.v3TemplateId ? <>
              <DropdownMenuItem onSelect={() => duplicate({ id: f.v3TemplateId! } as FormTemplateListResponse)}><Copy className="size-4" />Nhân bản</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => fromDefault.mutate(f.code)}><History className="size-4" />Tạo lại từ mẫu gốc</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-rose-700 focus:text-rose-800" onSelect={() => stop.mutate(f.code)}><Trash2 className="size-4" />Bỏ dùng</DropdownMenuItem>
            </> : <>
              <DropdownMenuItem onSelect={() => create(f.code)}><Pencil className="size-4" />Soạn mẫu mới</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void downloadDefault(f.code)}><Copy className="size-4" />Tải file có biến</DropdownMenuItem>
            </>}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  ); };

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-4 xl:max-w-none">
      <PageHeader title="Cấu hình mẫu biểu" breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Cấu hình mẫu biểu" }]}
        actions={<>
          <Button variant="outline" disabled={stripping} onClick={() => void stripSchoolFields()}>Bỏ biến cấp Trường</Button>
          <Button className={primary} onClick={() => create()}><Plus className="size-4" />Tạo biểu mẫu</Button>
        </>} />

      <Tabs value={view} onValueChange={(v) => { setView(v as View); setPage(0); }} className="space-y-4">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
          <TabsList aria-label="Phạm vi biểu mẫu">
            <TabsTrigger value="functions">Theo chức năng</TabsTrigger>
            <TabsTrigger value="library">Thư viện ({library.length})</TabsTrigger>
          </TabsList>
          <TemplateFilters keyword={keyword} onKeyword={search} audience={audience} onAudience={filterAudience} audiences={audiences} />
        </div>

        <TabsContent value="functions" className="space-y-3">
          {forms.isPending ? <PageLoading /> : forms.isError
            ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{errorMessage(forms.error, "Không tải được danh sách chức năng.")}</p>
            : slice(shownForms).map(functionCard)}
        </TabsContent>
        <TabsContent value="library" className="space-y-3">
          <TemplateGrid templates={slice(shownLibrary)} loading={templates.isPending} error={templates.isError}
            empty={library.length ? "Không có mẫu phù hợp." : "Thư viện chưa có mẫu. Mở tab “Theo chức năng” → Tạo từ mẫu gốc."}
            actions={libraryActions} />
        </TabsContent>
      </Tabs>

      {total > PAGE_SIZE && (
        <Pagination page={page} pageSize={PAGE_SIZE} totalElements={total} totalPages={Math.ceil(total / PAGE_SIZE)} onPageChange={setPage} />
      )}

      <Dialog open={!!deleting} onOpenChange={(open) => { if (!open && !remove.isPending) setDeleting(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Xóa biểu mẫu?</DialogTitle>
            <DialogDescription className="break-words">“{deleting?.name}” và các phiên bản sẽ bị xoá. Nếu đang dùng, chức năng quay về mẫu mặc định.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={remove.isPending} onClick={() => setDeleting(null)}>Huỷ</Button>
            <Button className="bg-red-700 text-white hover:bg-red-800" disabled={remove.isPending} onClick={() => deleting && remove.mutate(deleting)}>{remove.isPending ? "Đang xóa…" : "Xóa"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
