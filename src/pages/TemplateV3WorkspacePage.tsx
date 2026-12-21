import { PageLoading } from "@/components/common/PageLoading";
import { TableDeleteButton } from "@/components/common/TableActions";
import { pageHeading } from "@/constants/navigation";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { Pagination } from "@/components/common/Pagination";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formTemplateApi } from "@/features/formTemplates/api";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import {
  errorMessage,
  forgetSavedTemplate,
  peekSavedTemplate,
  recreateState,
  templateTypeLabel,
  v3Routes,
  type V3UploadState,
} from "@/features/templateEditorV3/templateMeta";
import type { FormTemplateListResponse } from "@/services/formTemplate.types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Pencil, Upload, BookOpen, PlayCircle, Plus, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

const input =
  "w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm focus:outline-2 focus:outline-[#21409A]";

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
  const [page, setPage] = useState<number | null>(null);
  const [pageSize, setPageSize] = useState(10);
  /** "Tạo biểu mẫu mới": the editor page opens at once and starts SuperDoc while the dialog is being filled in */
  const create = (initial: Partial<V3UploadState> = {}) => navigate(v3Routes.create, { state: initial });
  const [deleting, setDeleting] = useState<FormTemplateListResponse | null>(null);

  const templates = useQuery({
    queryKey: ["templates-v3", "all"],
    queryFn: async () => (await formTemplateApi.getAll()).data.result,
  });
  // Open the editor faster: fetch its code (SuperDoc) while the list is being read.
  useEffect(() => {
    const warm = () => {
      void import("./TemplateDocxEditorPage");
    };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (idle) idle(warm);
    else window.setTimeout(warm, 1500);
  }, []);
  // Coming back from the editor: always load the list again (the template was just saved).
  const { refetch } = templates;
  useEffect(() => {
    void refetch();
  }, [refetch]);
  const rounds = useQuery({
    queryKey: ["templates-v3", "rounds"],
    queryFn: async () => (await innovationRoundApi.getAll({ page: 0, size: 100 })).data.result.content,
  });

  const activate = useMutation({
    mutationFn: (id: string) => formTemplateApi.activate(id),
    onSuccess: () => {
      toast.success(COMMON_UI_MESSAGES.formTemplateActivated);
      void cache.invalidateQueries({ queryKey: ["templates-v3"] });
    },
    onError: (e) => toast.error(errorMessage(e, COMMON_UI_MESSAGES.formTemplateActivateFailed)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => formTemplateApi.delete(id),
    onSuccess: () => {
      toast.success(COMMON_UI_MESSAGES.formTemplateDeleted);
      setDeleting(null);
      void cache.invalidateQueries({ queryKey: ["templates-v3"] });
    },
    onError: (e) => toast.error(errorMessage(e, COMMON_UI_MESSAGES.formTemplateDeleteFailed)),
  });

  const all = useMemo(() => templates.data ?? [], [templates.data]);
  const q = query.trim().toLowerCase();
  const shown = all
    .filter((t) => t.engineVersion === "v3")
    .filter((t) => scope === "all" || (scope === "library" ? !t.innovationRoundId : t.innovationRoundId === scope))
    .filter((t) => !q || t.name.toLowerCase().includes(q) || (t.originalFileName ?? "").toLowerCase().includes(q));
  const totalPages = Math.ceil(shown.length / pageSize);
  // first visit after saving: open the page that holds the just-saved row
  const saved = shown.findIndex((t) => t.id === justSaved);
  const current = Math.min(page ?? (saved > 0 ? Math.floor(saved / pageSize) : 0), Math.max(totalPages - 1, 0));
  const visible = shown.slice(current * pageSize, (current + 1) * pageSize);

  return (
    <main className="mx-auto w-full max-w-[1400px] xl:max-w-none space-y-4" data-v3-workspace>
      <PageHeader
        {...pageHeading("templatesV3")}
        actions={
          <>
            <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" onClick={() => create()}>
              <Plus className="size-4" />
              Tạo biểu mẫu
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <DataTableToolbar
          searchValue={query}
          onSearchChange={(value) => {
            setQuery(value);
            setPage(0);
          }}
          searchPlaceholder="Tìm theo tên biểu mẫu hoặc file…"
          className="min-w-[240px] flex-1"
        />
        <select
          aria-label="Phạm vi"
          className={`${input} w-auto`}
          value={scope}
          onChange={(e) => {
            setScope(e.target.value);
            setPage(0);
          }}
        >
          <option value="all">Tất cả phạm vi</option>
          <option value="library">Thư viện mẫu</option>
          {(rounds.data ?? []).map((r) => (
            <option key={r.id} value={r.id}>
              Đợt: {r.name}
            </option>
          ))}
        </select>
        <Button variant="outline" size="sm" onClick={() => void templates.refetch()} aria-label="Tải lại">
          <RefreshCw className={`size-4 ${templates.isFetching ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {templates.isPending && <PageLoading text="Đang tải biểu mẫu…" />}
      {templates.isError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {errorMessage(templates.error, COMMON_UI_MESSAGES.formTemplateListLoadFailed)}
        </p>
      )}
      {templates.isSuccess && !shown.length && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Chưa có biểu mẫu v3 nào.{" "}
          <button className="font-medium text-[#21409A] underline" onClick={() => create()}>
            Tải file Word lên
          </button>{" "}
          để bắt đầu.
        </div>
      )}

      {shown.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <Table className="w-full min-w-[900px] text-sm" aria-label="Danh sách biểu mẫu">
            <TableHeader className="bg-slate-50 text-left text-sm text-slate-500">
              <TableRow>
                <TableHead className="px-3 py-2">Biểu mẫu</TableHead>
                <TableHead className="px-3 py-2">Phạm vi</TableHead>
                <TableHead className="px-3 py-2">Loại mẫu</TableHead>
                <TableHead className="px-3 py-2 text-center">Biến</TableHead>
                <TableHead className="px-3 py-2">Trạng thái</TableHead>
                <TableHead className="px-3 py-2 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((t) => (
                <TableRow
                  key={t.id}
                  data-template-row={t.id}
                  data-just-saved={t.id === justSaved || undefined}
                  ref={t.id === justSaved ? (row) => row?.scrollIntoView({ block: "center" }) : undefined}
                  className={`border-t border-slate-100 align-top ${t.id === justSaved ? "bg-emerald-50 ring-2 ring-inset ring-emerald-300" : "hover:bg-slate-50/60"}`}
                >
                  <TableCell className="px-3 py-2.5">
                    <div className="font-medium text-slate-900">
                      {t.name}
                      {t.id === justSaved && (
                        <span className="ml-2 rounded bg-emerald-600 px-1.5 py-0.5 text-xs font-semibold text-white">
                          Vừa lưu
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold ${t.engineVersion === "v3" ? "bg-blue-100 text-[#21409A]" : t.engineVersion === "v2" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-700"}`}
                      >
                        {(t.engineVersion ?? "v1").toUpperCase()}
                      </span>
                      <span className="truncate">{t.originalFileName}</span>
                      {t.createdAt && <span>· {new Date(t.createdAt).toLocaleDateString("vi-VN")}</span>}
                    </div>
                  </TableCell>
                  <TableCell className="px-3 py-2.5 text-slate-700">
                    {t.innovationRoundName ? (
                      <>Đợt: {t.innovationRoundName}</>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="size-3.5" />
                        Thư viện
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="px-3 py-2.5 text-slate-700">
                    <div>{templateTypeLabel(t.templateType)}</div>
                    <div className="text-xs text-slate-500">{t.targetAudience}</div>
                  </TableCell>
                  <TableCell className="px-3 py-2.5 text-center font-semibold text-slate-800">{t.fieldCount}</TableCell>
                  <TableCell className="px-3 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${t.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : t.status === "ARCHIVED" ? "bg-slate-200 text-slate-600" : "bg-amber-100 text-amber-800"}`}
                    >
                      {t.status === "ACTIVE" ? "Đang dùng" : t.status === "ARCHIVED" ? "Lưu trữ" : "Bản nháp"}
                    </span>
                  </TableCell>
                  <TableCell className="px-3 py-2.5">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {t.engineVersion === "v3" ? (
                        <>
                          <Button size="sm" variant="soft" onClick={() => navigate(v3Routes.edit(t.id))}>
                            <Pencil className="size-4" />
                            Soạn thảo
                          </Button>
                          <Button size="sm" variant="soft" onClick={() => navigate(v3Routes.fill(t.id))}>
                            <PlayCircle className="size-4" />
                            Điền thử
                          </Button>
                          {t.status !== "ACTIVE" && (
                            <Button
                              size="sm"
                              variant="success"
                              className="text-emerald-700"
                              disabled={activate.isPending}
                              onClick={() => activate.mutate(t.id)}
                            >
                              <CheckCircle2 className="size-4" />
                              Kích hoạt
                            </Button>
                          )}
                        </>
                      ) : (
                        <Button size="sm" variant="soft" onClick={() => create(recreateState(t))}>
                          <Upload className="size-4" />
                          Tạo lại trên v3
                        </Button>
                      )}
                      <TableDeleteButton title={`Xóa ${t.name}`} onClick={() => setDeleting(t)} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination
            className="px-4"
            page={current}
            pageSize={pageSize}
            totalElements={shown.length}
            totalPages={totalPages}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(0);
            }}
          />
        </div>
      )}

      <Dialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setDeleting(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Xoá biểu mẫu?</DialogTitle>
            <DialogDescription className="break-words">
              “{deleting?.name}”, các phiên bản và tài liệu đã tạo từ biểu mẫu này sẽ bị xoá. Không thể hoàn tác.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={remove.isPending} onClick={() => setDeleting(null)}>
              Huỷ
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => deleting && remove.mutate(deleting.id)}
            >
              {remove.isPending ? "Đang xoá…" : "Xoá"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
