import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { HelpCircle, Loader2, RefreshCw, ScanSearch } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CandidateList } from "./CandidateList";
import { CompareDialog } from "./CompareDialog";
import { DuplicateBadge } from "./DuplicateBadge";
import { useDuplicateCheck } from "./useDuplicateCheck";
import { DraftCheckButton, DraftCheckResult } from "./DraftCheck";
import { useDraftCheck } from "./useDraftCheck";
import { duplicateCheckApi, LEVEL_HINT, LEVEL_LABEL, type DuplicateCandidate, type DuplicateLevel } from "./api";

const errorMessage = (e: unknown) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "AI tạm thời không phản hồi.";

/** Khối "AI kiểm tra trùng" trên trang chi tiết: chỉ nêu trùng mấy bài, bài nào, phần nào; giải thích / so sánh trong modal. */
export function DuplicateCheckPanel({ innovationId, isDraft }: { innovationId: string; isDraft: boolean }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState<DuplicateCandidate | null>(null);
  const check = useDuplicateCheck(innovationId);
  const draftCheck = useDraftCheck(async () => innovationId);
  const recheck = useMutation({
    mutationFn: () => duplicateCheckApi.recheck(innovationId),
    onSuccess: () => {
      toast.success("Đã đưa vào hàng chờ kiểm tra");
      qc.invalidateQueries({ queryKey: ["duplicate-check", innovationId] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const view = check.data;
  if (!view?.enabled) return null;
  const candidates = view.result?.candidates ?? [];
  const serious = candidates.filter((c) => c.level === "SUSPECTED" || c.level === "DUPLICATE").length;
  const levels: DuplicateLevel[] = ["SAME_TOPIC", "SUSPECTED", "DUPLICATE"];

  return (
    <Card id="sk-ai" className="scroll-mt-24 border border-slate-200 bg-white shadow-xs">
      <CardHeader className="flex min-h-14 flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-b border-slate-100 p-4">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <ScanSearch className="h-4 w-4 text-[#21409A]" />
          AI kiểm tra trùng
          {view.status === "DONE" && <DuplicateBadge level={view.level} />}
          <TooltipProvider delayDuration={150}><Tooltip>
            <TooltipTrigger asChild><button type="button" aria-label="Các mức trùng" className="text-slate-400 hover:text-slate-600"><HelpCircle className="h-4 w-4" /></button></TooltipTrigger>
            <TooltipContent className="max-w-80 space-y-1 text-xs">
              {levels.map((l) => <p key={l}><b>{LEVEL_LABEL[l]}:</b> {LEVEL_HINT[l].toLowerCase()}.</p>)}
              <p>So với bài đã công nhận và bài nộp trước cùng đợt. Chỉ mang tính tham khảo.</p>
            </TooltipContent>
          </Tooltip></TooltipProvider>
        </CardTitle>
        {!isDraft && (
          <Button variant="outline" size="sm" disabled={recheck.isPending || view.status === "PENDING"} onClick={() => recheck.mutate()}>
            <RefreshCw className="mr-1.5 h-4 w-4" /> Kiểm tra lại
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        {isDraft && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">Nên kiểm tra trước khi nộp (tối đa 5 lần/ngày).</p>
            <DraftCheckButton pending={draftCheck.isPending} onClick={() => draftCheck.mutate()} />
            {draftCheck.data && <DraftCheckResult innovationId={draftCheck.data.id} candidates={draftCheck.data.candidates} />}
          </div>
        )}
        {!isDraft && !view.status && <p className="text-sm text-slate-600">Chưa kiểm tra.</p>}
        {view.status === "PENDING" && <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Đang kiểm tra…</p>}
        {view.status === "FAILED" && <p className="text-sm text-amber-700">{view.error ?? "Kiểm tra lỗi, hệ thống sẽ thử lại."}</p>}
        {view.status === "LIMITED" && <p className="text-sm text-amber-700">Đã kiểm tra đủ 5 lần hôm nay; đang hiện lần gần nhất.</p>}

        {view.checkedAt && view.status !== "PENDING" && (candidates.length === 0
          ? <p className="text-sm text-emerald-700">Không thấy sáng kiến tương tự.</p>
          : <>
            <p className="text-sm text-slate-700">
              {serious > 0 ? <>Có thể trùng với <b>{serious}</b> sáng kiến</> : <>{candidates.length} sáng kiến cùng chủ đề</>}
              <span className="text-xs text-slate-400"> · {format(new Date(view.checkedAt), "HH:mm dd/MM/yyyy")}</span>
            </p>
            <CandidateList candidates={candidates} onOpen={setOpen} />
          </>)}
      </CardContent>
      {open && (
        <CompareDialog pair={[innovationId, open.documentId]} title={open.title} level={open.level} scoreLevel={open.embedLevel}
          load={() => duplicateCheckApi.compare(innovationId, open.documentId)}
          explain={{
            initial: open.explanation ? { level: open.level, explanation: open.explanation, overlappingSections: open.overlappingSections } : null,
            getCached: () => duplicateCheckApi.cachedExplanation(innovationId, open.documentId),
            generate: () => duplicateCheckApi.explain(innovationId, open.documentId),
          }}
          onClose={() => setOpen(null)} />
      )}
    </Card>
  );
}
