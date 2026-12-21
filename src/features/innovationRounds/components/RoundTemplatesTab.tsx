import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Check, Copy, History, Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { templateAppearance } from "@/features/formTemplates/templateAppearance";
import {
  useCloneTemplate,
  useCloneTemplateToRound,
  useDeleteTemplate,
  useFormTemplates,
  useLibraryTemplates,
  useToggleLibraryTemplate,
} from "@/features/formTemplates/hooks/useFormTemplates";
import { recreateState, type V3UploadState } from "@/features/templateEditorV3/templateMeta";
import { TEMPLATE_MESSAGES as M } from "@/constants/messages";
import type { FormTemplateListResponse } from "@/services/formTemplate.types";
import { useInnovationRounds } from "../hooks/useInnovationRounds";
import { filterTemplates } from "../templateFilter";
import { LibraryTemplatePicker, TemplateFilters, TemplateGrid } from "./LibraryTemplatePicker";

const primary = "bg-[#21409A] text-white hover:bg-[#1b347d]";
type View = "library" | "round";
const roundStatusLabels = { DRAFT: "Nháp", ACTIVE: "Đang hoạt động", COMPLETE: "Hoàn thành", DISABLED: "Đã huỷ" };
/** Mẫu của đợt chỉ thêm / sửa / xóa khi đợt còn Nháp; đợt đang hoạt động giữ nguyên mẫu đã kích hoạt. */
const acceptsTemplates = (status?: string) => status === "DRAFT";
interface RoundTemplatesTabProps {
  selectedRoundId?: string;
  onSelectRoundId: (id: string) => void;
  onNavigateToWizard?: () => void;
}

/** Tab biểu mẫu: biểu mẫu của đợt và thư viện để thêm vào đợt. */
export function RoundTemplatesTab({ selectedRoundId, onSelectRoundId }: RoundTemplatesTabProps) {
  const navigate = useNavigate();
  const [view, setView] = useState<View>(selectedRoundId ? "round" : "library");
  useEffect(() => {
    if (selectedRoundId) setView("round");
  }, [selectedRoundId]);
  const { rounds, isLoading: loadingRounds } = useInnovationRounds({ size: 100 });
  // Mở sẵn biểu mẫu của đợt hiện tại thay vì chờ chọn đợt
  useEffect(() => {
    if (selectedRoundId || !rounds.length) return;
    const current =
      rounds.find((r) => r.innovationRoundStatus === "ACTIVE") ??
      rounds.find((r) => r.innovationRoundStatus === "DRAFT") ??
      rounds[0];
    onSelectRoundId(current.id);
  }, [rounds, selectedRoundId, onSelectRoundId]);
  const activeRound = rounds.find((round) => round.id === selectedRoundId);
  const isDraftRound = activeRound?.innovationRoundStatus === "DRAFT";
  const canAddToRound = acceptsTemplates(activeRound?.innovationRoundStatus);
  const targetRounds = rounds.filter((round) => acceptsTemplates(round.innovationRoundStatus));
  const library = useLibraryTemplates();
  const attached = useFormTemplates(selectedRoundId || "");
  const libraryTemplates = library.data ?? [];
  const roundTemplates = attached.data ?? [];
  const { mutateAsync: cloneToRound, isPending: isCloning } = useCloneTemplateToRound();
  const { mutateAsync: duplicate, isPending: isDuplicating } = useCloneTemplate();
  const { mutateAsync: deleteTemplate, isPending: isDeleting } = useDeleteTemplate();
  const { mutateAsync: toggleLibrary, isPending: isSavingLibrary } = useToggleLibraryTemplate();
  const [inheriting, setInheriting] = useState(false);
  const busy = isCloning || isDuplicating || isDeleting || isSavingLibrary || inheriting;
  const [keyword, setKeyword] = useState("");
  const [audience, setAudience] = useState("ALL");
  const [showLibrary, setShowLibrary] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [showInherit, setShowInherit] = useState(false);
  const [sourceRoundId, setSourceRoundId] = useState("");
  const source = useFormTemplates(showInherit ? sourceRoundId : "");
  const [failedInheritIds, setFailedInheritIds] = useState<string[]>([]);
  const [applyTemplate, setApplyTemplate] = useState<FormTemplateListResponse | null>(null);
  const [targetRoundId, setTargetRoundId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<FormTemplateListResponse | null>(null);

  const openUpload = (target: View) => {
    if (target === "round" && (!selectedRoundId || !canAddToRound)) {
      toast.error(selectedRoundId ? M.templateAdditionNotAllowed : M.roundRequired);
      return;
    }
    const state: Partial<V3UploadState> = { innovationRoundId: target === "round" ? selectedRoundId : null };
    navigate("/templates/new", { state });
  };
  const configure = (template: FormTemplateListResponse) => {
    if (view === "round" && template.innovationRoundId !== selectedRoundId) {
      toast.error(M.templateRoundMismatch);
      return;
    }
    if (template.engineVersion === "v3")
      navigate(
        `/templates/${template.id}/visual-editor${view === "round" ? `?roundId=${encodeURIComponent(selectedRoundId!)}` : ""}`,
      );
    else navigate("/templates/new", { state: recreateState(template) });
  };
  const addToRound = async (template: FormTemplateListResponse, roundId: string) => {
    if (!roundId) {
      toast.error(M.roundRequired);
      return false;
    }
    if (!targetRounds.some((round) => round.id === roundId)) {
      toast.error(M.templateAdditionNotAllowed);
      return false;
    }
    try {
      await cloneToRound({ templateId: template.id, targetRoundId: roundId });
      toast.success(M.added);
      return true;
    } catch {
      toast.error(M.addFailed);
      return false;
    }
  };
  // thêm lần lượt từng biểu mẫu thư viện đã chọn vào đợt
  const addPicked = async () => {
    const chosen = libraryTemplates.filter((t) => picked.includes(t.id));
    let added = 0;
    for (const template of chosen) if (await addToRound(template, selectedRoundId || "")) added++;
    if (added === chosen.length) {
      setPicked([]);
      setShowLibrary(false);
    } else setPicked(chosen.filter((_, i) => i >= added).map((t) => t.id));
  };
  const applyToRound = async () => {
    if (!applyTemplate) return;
    if (await addToRound(applyTemplate, targetRoundId)) {
      setApplyTemplate(null);
      onSelectRoundId(targetRoundId);
      setView("round");
    }
  };
  const inheritAll = async () => {
    if (!selectedRoundId || !canAddToRound) {
      toast.error(M.templateAdditionNotAllowed);
      return;
    }
    const templates = (source.data ?? []).filter(
      (template) => !failedInheritIds.length || failedInheritIds.includes(template.id),
    );
    if (!templates.length) return;
    setInheriting(true);
    const failed: string[] = [];
    try {
      for (const template of templates) {
        try {
          await cloneToRound({ templateId: template.id, targetRoundId: selectedRoundId });
        } catch {
          failed.push(template.id);
        }
      }
      setFailedInheritIds(failed);
      if (failed.length) toast.error(M.inheritPartial(templates.length - failed.length, templates.length));
      else {
        toast.success(M.inherited(templates.length));
        setShowInherit(false);
      }
    } finally {
      setInheriting(false);
    }
  };
  const toggleInLibrary = async (template: FormTemplateListResponse) => {
    if (view === "round" && !isDraftRound) {
      toast.error(M.draftRequired);
      return;
    }
    try {
      await toggleLibrary({ templateId: template.id, isLibrary: !template.isLibraryTemplate });
      toast.success(template.isLibraryTemplate ? M.libraryRemoved : M.librarySaved);
    } catch {
      toast.error(M.libraryFailed);
    }
  };
  const duplicateInLibrary = async (template: FormTemplateListResponse) => {
    try {
      await duplicate({ templateId: template.id, targetRoundId: null });
      toast.success(M.copied);
    } catch {
      toast.error(M.copyFailed);
    }
  };
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (view === "round" && !canAddToRound) {
      toast.error(M.templateChangeNotAllowed);
      return;
    }
    try {
      await deleteTemplate(
        view === "round" ? { templateId: deleteTarget.id, roundId: selectedRoundId! } : deleteTarget.id,
      );
      setDeleteTarget(null);
      toast.success(M.deleted);
    } catch {
      toast.error(M.deleteFailed);
    }
  };
  const cardActions = (template: FormTemplateListResponse, inLibrary: boolean) => {
    const editable = inLibrary || canAddToRound;
    const canUse = inLibrary && template.engineVersion === "v3";
    return (
      <>
        <Button
          className={`h-9 shrink-0 whitespace-nowrap ${templateAppearance(template.templateType).buttonClassName}`}
          disabled={busy || !editable || (canUse && !targetRounds.length)}
          onClick={() => {
            if (canUse) {
              setApplyTemplate(template);
              setTargetRoundId(
                targetRounds.find((round) => round.id === selectedRoundId)?.id ?? targetRounds[0]?.id ?? "",
              );
            } else if (editable) configure(template);
          }}
        >
          {canUse ? <Check className="size-4" /> : <Pencil className="size-4" />}
          {canUse ? "Sử dụng" : template.engineVersion === "v3" ? "Sửa" : "Tạo lại"}
        </Button>
        {!inLibrary && editable && (
          <Button
            variant="dangerSoft"
            className="h-9 shrink-0 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
            disabled={busy}
            onClick={() => setDeleteTarget(template)}
          >
            <Trash2 className="size-4" />
            Xóa
          </Button>
        )}
        {(inLibrary || isDraftRound) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                disabled={busy}
                aria-label={`Thao tác mẫu ${template.name}`}
                className="size-9 shrink-0"
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canUse && (
                <DropdownMenuItem onSelect={() => configure(template)}>
                  <Pencil className="size-4" />
                  Sửa
                </DropdownMenuItem>
              )}
              {inLibrary && (
                <>
                  <DropdownMenuItem onSelect={() => void duplicateInLibrary(template)}>
                    <Copy className="size-4" />
                    Nhân bản
                  </DropdownMenuItem>
                </>
              )}
              {(inLibrary || isDraftRound) && (!inLibrary || template.innovationRoundId) && (
                <DropdownMenuItem onSelect={() => void toggleInLibrary(template)}>
                  <BookOpen className="size-4" />
                  {template.isLibraryTemplate ? "Gỡ thư viện" : "Lưu thư viện"}
                </DropdownMenuItem>
              )}
              {inLibrary && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-rose-700 focus:text-rose-800"
                    onSelect={() => setDeleteTarget(template)}
                  >
                    <Trash2 className="size-4" />
                    Xóa
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </>
    );
  };

  const currentTemplates = view === "library" ? libraryTemplates : roundTemplates;
  const filtered = filterTemplates(currentTemplates, keyword, audience);
  const resetFilters = (next: string) => {
    setView(next as View);
    setKeyword("");
    setAudience("ALL");
  };
  return (
    <Tabs value={view} onValueChange={resetFilters} className="space-y-4">
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <TabsList aria-label="Phạm vi biểu mẫu" className="shrink-0">
            <TabsTrigger value="round">Theo đợt</TabsTrigger>
            <TabsTrigger value="library">Thư viện</TabsTrigger>
          </TabsList>
          {view === "library" && (
            <Button
              aria-label="Thêm mẫu"
              title="Thêm mẫu"
              className={`${primary} h-9 shrink-0 whitespace-nowrap px-3`}
              onClick={() => openUpload("library")}
            >
              <Plus className="size-4" />
              <span className="hidden sm:inline">Thêm mẫu</span>
            </Button>
          )}
        </div>
        {view === "round" && (
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Label htmlFor="template-round" className="shrink-0 text-sm text-slate-700">
                Đợt
              </Label>
              <Select value={selectedRoundId || ""} onValueChange={onSelectRoundId} disabled={loadingRounds}>
                <SelectTrigger id="template-round" className="h-9 min-w-0 flex-1 bg-white text-sm">
                  <SelectValue placeholder="Chọn đợt" />
                </SelectTrigger>
                <SelectContent className="max-w-[calc(100vw-2rem)]">
                  {rounds.map((round) => (
                    <SelectItem key={round.id} value={round.id}>
                      {round.name} · {roundStatusLabels[round.innovationRoundStatus] ?? "Không xác định"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex shrink-0 items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
              <Button
                variant="soft"
                className="h-9 shrink-0 whitespace-nowrap px-2 sm:px-3"
                disabled={!canAddToRound || busy}
                onClick={() => {
                  setPicked([]);
                  setShowLibrary(true);
                }}
              >
                <BookOpen className="hidden size-4 sm:block" />
                Thư viện
              </Button>
              <Button
                variant="soft"
                className="h-9 shrink-0 whitespace-nowrap px-2 sm:px-3"
                disabled={!canAddToRound || busy}
                onClick={() => {
                  setFailedInheritIds([]);
                  setShowInherit(true);
                }}
              >
                <History className="hidden size-4 sm:block" />
                Kế thừa
              </Button>
              <Button
                className={`${primary} h-9 shrink-0 whitespace-nowrap px-2 sm:px-3`}
                disabled={!canAddToRound || busy}
                onClick={() => openUpload("round")}
              >
                <Plus className="hidden size-4 sm:block" />
                Thêm mẫu
              </Button>
            </div>
          </div>
        )}
        <TemplateFilters keyword={keyword} onKeyword={setKeyword} audience={audience} onAudience={setAudience} />
      </div>
      <TabsContent value="library" className="space-y-4">
        <TemplateGrid
          templates={filtered}
          loading={library.isLoading}
          error={library.isError}
          empty={libraryTemplates.length ? M.noMatches : M.emptyLibrary}
          actions={(template) => cardActions(template, true)}
        />
      </TabsContent>
      <TabsContent value="round" className="space-y-4">
        {!selectedRoundId ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
            {M.roundRequired}
          </p>
        ) : (
          <TemplateGrid
            templates={filtered}
            loading={attached.isLoading}
            error={attached.isError}
            empty={roundTemplates.length ? M.noMatches : M.emptyRound}
            actions={(template) => cardActions(template, false)}
          />
        )}
      </TabsContent>
      <Dialog
        open={showLibrary}
        onOpenChange={(open) => {
          if (!busy) setShowLibrary(open);
        }}
      >
        <DialogContent
          className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-5xl"
          aria-describedby={undefined}
        >
          <DialogHeader>
            <DialogTitle>Chọn mẫu thư viện</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 overflow-y-auto">
            <LibraryTemplatePicker
              templates={libraryTemplates}
              loading={library.isLoading}
              error={library.isError}
              disabled={busy || !canAddToRound}
              selected={picked}
              onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))}
              onSelectAll={(ids, checked) =>
                setPicked((p) => (checked ? [...new Set([...p, ...ids])] : p.filter((x) => !ids.includes(x))))
              }
            />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setShowLibrary(false)}>
              Đóng
            </Button>
            <Button
              className={primary}
              disabled={busy || !canAddToRound || picked.length === 0}
              onClick={() => void addPicked()}
            >
              {isCloning && <Loader2 className="size-4 animate-spin" />}Áp dụng {picked.length || ""} mẫu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!applyTemplate}
        onOpenChange={(open) => {
          if (!open && !busy) setApplyTemplate(null);
        }}
      >
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Thêm vào đợt</DialogTitle>
          </DialogHeader>
          <p className="break-words text-sm font-medium text-slate-900">{applyTemplate?.name}</p>
          <Label htmlFor="apply-round">Đợt</Label>
          <Select value={targetRoundId} onValueChange={setTargetRoundId}>
            <SelectTrigger id="apply-round">
              <SelectValue placeholder="Chọn đợt" />
            </SelectTrigger>
            <SelectContent>
              {targetRounds.map((round) => (
                <SelectItem key={round.id} value={round.id}>
                  {round.name} · {roundStatusLabels[round.innovationRoundStatus]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setApplyTemplate(null)}>
              Hủy
            </Button>
            <Button className={primary} disabled={busy || !targetRoundId} onClick={() => void applyToRound()}>
              {isCloning && <Loader2 className="size-4 animate-spin" />}Thêm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={showInherit}
        onOpenChange={(open) => {
          if (!busy) setShowInherit(open);
        }}
      >
        <DialogContent
          className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-4xl"
          aria-describedby={undefined}
        >
          <DialogHeader>
            <DialogTitle>Kế thừa biểu mẫu</DialogTitle>
          </DialogHeader>
          <Label htmlFor="source-round">Đợt nguồn</Label>
          <Select
            value={sourceRoundId}
            onValueChange={(value) => {
              setSourceRoundId(value);
              setFailedInheritIds([]);
            }}
            disabled={busy}
          >
            <SelectTrigger id="source-round">
              <SelectValue placeholder="Chọn đợt nguồn" />
            </SelectTrigger>
            <SelectContent>
              {rounds
                .filter((round) => round.id !== selectedRoundId)
                .map((round) => (
                  <SelectItem key={round.id} value={round.id}>
                    {round.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <div className="min-h-0 overflow-y-auto">
            {sourceRoundId && (
              <TemplateGrid
                templates={source.data ?? []}
                loading={source.isLoading}
                error={source.isError}
                empty={M.emptyRound}
                actions={(template) => (
                  <Button
                    className={templateAppearance(template.templateType).buttonClassName}
                    disabled={busy || !canAddToRound}
                    onClick={() => void addToRound(template, selectedRoundId || "")}
                  >
                    <Check className="size-4" />
                    Sử dụng
                  </Button>
                )}
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setShowInherit(false)}>
              Đóng
            </Button>
            <Button
              className={primary}
              disabled={busy || !canAddToRound || !source.data?.length || source.isError}
              onClick={() => void inheritAll()}
            >
              {inheriting && <Loader2 className="size-4 animate-spin" />}
              {failedInheritIds.length ? "Thử lại" : "Thêm tất cả"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa biểu mẫu?</DialogTitle>
            <DialogDescription>
              {view === "round"
                ? `Xóa mẫu “${deleteTarget?.name}” khỏi đợt này. Mẫu gốc trong thư viện được giữ nguyên.`
                : `Xóa vĩnh viễn mẫu “${deleteTarget?.name}” và file Word kèm theo.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={isDeleting} onClick={() => setDeleteTarget(null)}>
              Hủy
            </Button>
            <Button variant="destructive" disabled={isDeleting} onClick={() => void confirmDelete()}>
              {isDeleting && <Loader2 className="size-4 animate-spin" />}Xóa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Tabs>
  );
}
