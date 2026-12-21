import { useState } from "react";
import { clearDraft, draftKey } from "@/lib/localDraft";
import { useAuth } from "@/context/AuthContext";
import { pageHeading } from "@/constants/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileSpreadsheet, Plus } from "lucide-react";
import { DataTableCard } from "@/components/common/DataTableCard";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import {
  ScoringRuleDialog,
  type ScoringRuleDialogMode,
  type ScoringRuleDraft,
} from "@/features/innovationRounds/components/ScoringRuleDialog";
import { ScoringRuleRow } from "@/features/innovationRounds/components/ScoringRuleRow";
import { downloadScoringTemplate } from "@/features/innovationRounds/scoringExcel";
import {
  decisionFileApi,
  pdfProblem,
  ruleRequest,
  scoringRuleApi,
  type ScoringRuleSet,
} from "@/features/innovationRounds/scoringRuleApi";
import { getErrorMessage } from "@/lib/utils";
import type { InnovationDecisionRequest } from "@/services/innovationRound.types";

const PAGE_SIZE = 5;
const ALL = "ALL";
const STATUSES = [
  { value: ALL, label: "Tất cả trạng thái" },
  { value: "ACTIVE", label: "Đang dùng" },
  { value: "DEFAULT", label: "Mặc định" },
  { value: "ARCHIVED", label: "Ngừng sử dụng" },
];
const EMPTY: InnovationDecisionRequest = {
  title: "",
  decisionNumber: "",
  passingScore: 80,
  deviationThreshold: 15,
  criterionDeviationPct: 40,
  scoringCriteriaRequests: [],
};

type Open = {
  mode: ScoringRuleDialogMode;
  rule?: ScoringRuleSet;
  initial: InnovationDecisionRequest;
  draftName?: string;
};

/** Trang thư viện bộ quy tắc chấm. */
export default function ScoringRuleSetsPage() {
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState(ALL);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Open | null>(null);
  const cache = useQueryClient();
  const params = { keyword: keyword || undefined, status: status === ALL ? undefined : status, page, size: PAGE_SIZE };
  const query = useQuery({
    queryKey: ["scoring-rule-sets", "search", params],
    queryFn: async () => (await scoringRuleApi.search(params)).data.result,
    placeholderData: keepPreviousData,
  });
  const viewerId = useAuth().user?.id;
  const refresh = () => cache.invalidateQueries({ queryKey: ["scoring-rule-sets"] });

  const save = useMutation({
    mutationFn: async ({ draft, id }: { draft: ScoringRuleDraft; id?: string }) => {
      const saved = (await scoringRuleApi.save(draft.value, id)).data.result;
      if (draft.file) await decisionFileApi.upload(saved.id, draft.file);
      else if (draft.removeFile && id) await decisionFileApi.remove(saved.id);
    },
    onSuccess: () => {
      if (open?.draftName) clearDraft(draftKey(viewerId, open.draftName));
      refresh();
      toast.success(COMMON_UI_MESSAGES.ruleSetSaved);
      setOpen(null);
    },
    onError: (e) => toast.error(getErrorMessage(e, COMMON_UI_MESSAGES.ruleSetSaveFailed)),
  });
  const action = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: () => {
      refresh();
      toast.success(COMMON_UI_MESSAGES.ruleSetUpdated);
    },
    onError: (e) => toast.error(getErrorMessage(e, COMMON_UI_MESSAGES.ruleSetSaveFailed)),
  });
  const attach = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => decisionFileApi.upload(id, file),
    onSuccess: () => {
      refresh();
      toast.success(COMMON_UI_MESSAGES.decisionPdfAttached);
    },
    onError: (e) => toast.error(getErrorMessage(e, COMMON_UI_MESSAGES.decisionPdfAttachFailed)),
  });
  const openPdf = (id: string) =>
    decisionFileApi.open(id).catch((e) => toast.error(getErrorMessage(e, COMMON_UI_MESSAGES.decisionPdfOpenFailed)));

  const view = (rule: ScoringRuleSet) => setOpen({ mode: "view", rule, initial: ruleRequest(rule) });
  const edit = (rule: ScoringRuleSet) =>
    setOpen({ mode: "edit", rule, initial: ruleRequest(rule), draftName: `scoring-rule:edit:${rule.id}` });
  const copy = (rule: ScoringRuleSet) =>
    setOpen({
      mode: "create",
      initial: { ...ruleRequest(rule), title: `${rule.title} (bản mới)` },
      draftName: `scoring-rule:copy:${rule.id}`,
    });
  const filtered = !!keyword || status !== ALL;
  const rules = query.data?.content ?? [];

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-10">
      <PageHeader
        {...pageHeading("scoringRules")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={() => void downloadScoringTemplate()}>
              <FileSpreadsheet className="h-4 w-4" />
              Tải file mẫu
            </Button>
            <Button onClick={() => setOpen({ mode: "create", initial: EMPTY, draftName: "scoring-rule:new" })}>
              <Plus className="h-4 w-4" />
              Thêm quyết định
            </Button>
          </div>
        }
      />

      <DataTableCard
        toolbar={
          <DataTableToolbar
            searchValue={keyword}
            onSearch={(term: string) => {
              setKeyword(term);
              setPage(0);
            }}
            searchPlaceholder="Tìm theo tên hoặc số quyết định"
            hasActiveFilters={filtered}
            onReset={() => {
              setKeyword("");
              setStatus(ALL);
              setPage(0);
            }}
            filters={
              <Select
                value={status}
                onValueChange={(v) => {
                  setStatus(v);
                  setPage(0);
                }}
              >
                <SelectTrigger className="w-full bg-white sm:w-52" aria-label="Lọc trạng thái">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
        }
      >
        {query.isLoading ? (
          <p role="status" className="py-6 text-center text-sm text-slate-500">
            Đang tải…
          </p>
        ) : query.isError ? (
          <div role="alert" className="flex items-center justify-center gap-3 py-6 text-sm text-slate-600">
            {COMMON_UI_MESSAGES.ruleSetLoadFailed}
            <Button variant="outline" size="sm" onClick={() => query.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : rules.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Không có quyết định phù hợp</p>
        ) : (
          <div className="space-y-3">
            {rules.map((rule) => (
              <ScoringRuleRow
                key={rule.id}
                rule={rule}
                busy={action.isPending || attach.isPending}
                onView={() => view(rule)}
                onEdit={() => edit(rule)}
                onCopy={() => copy(rule)}
                onDefault={() => action.mutate(() => scoringRuleApi.makeDefault(rule.id))}
                onArchive={() => action.mutate(() => scoringRuleApi.archive(rule.id))}
                onAttach={(file) => {
                  const problem = pdfProblem(file);
                  if (problem) toast.error(problem);
                  else attach.mutate({ id: rule.id, file });
                }}
                onOpenPdf={() => openPdf(rule.id)}
              />
            ))}
          </div>
        )}
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          totalElements={query.data?.totalElements ?? 0}
          totalPages={query.data?.totalPages ?? 0}
          onPageChange={setPage}
          disabled={query.isFetching}
        />
      </DataTableCard>

      {open && (
        <ScoringRuleDialog
          key={`${open.mode}-${open.rule?.id ?? "new"}`}
          mode={open.mode}
          rule={open.rule}
          initial={open.initial}
          saving={save.isPending}
          draftName={open.draftName}
          onClose={() => setOpen(null)}
          onSave={(draft) => save.mutate({ draft, id: open.mode === "edit" ? open.rule?.id : undefined })}
          onEdit={open.rule && !open.rule.used && !open.rule.archived ? () => edit(open.rule!) : undefined}
          onCopy={open.rule ? () => copy(open.rule!) : undefined}
        />
      )}
    </div>
  );
}
