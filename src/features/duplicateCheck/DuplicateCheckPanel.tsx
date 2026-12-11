import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Columns2, Loader2, RefreshCw, ScanSearch, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CompareDialog } from "./CompareDialog";
import { CandidateMeta, CopiedNote, DuplicateBadge, LevelLegend, RecognizedChip } from "./DuplicateBadge";
import { useDuplicateCheck } from "./useDuplicateCheck";
import { DraftCheckButton, DraftCheckResult } from "./DraftCheck";
import { useDraftCheck } from "./useDraftCheck";
import { duplicateCheckApi, LEVEL_LABEL, SECTION_LABEL, type DuplicateCandidate, type Explanation } from "./api";

const errorMessage = (e: unknown) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "AI tạm thời không phản hồi.";

/** Khối "AI kiểm tra trùng" trên trang chi tiết sáng kiến. Ẩn khi chức năng AI đang tắt. */
export function DuplicateCheckPanel({ innovationId, isDraft }: { innovationId: string; isDraft: boolean }) {
  const qc = useQueryClient();
  const [comparing, setComparing] = useState<DuplicateCandidate | null>(null);
  const [explained, setExplained] = useState<Record<string, Explanation>>({});

  const check = useDuplicateCheck(innovationId);
  const draftCheck = useDraftCheck(async () => innovationId);
  const recheck = useMutation({
    mutationFn: () => duplicateCheckApi.recheck(innovationId),
    onSuccess: () => {
      toast.success("Đã đưa vào hàng chờ, kết quả có sau vài giây.");
      qc.invalidateQueries({ queryKey: ["duplicate-check", innovationId] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const explain = useMutation({
    // đọc bản đã lưu trước (miễn phí, không trừ lượt); chưa có hoặc bài đã đổi nội dung mới nhờ AI viết
    mutationFn: async (otherId: string) => {
      const c = await duplicateCheckApi.cachedExplanation(innovationId, otherId);
      return c.cached ? c : duplicateCheckApi.explain(innovationId, otherId);
    },
    onSuccess: (r, otherId) => setExplained((m) => ({ ...m, [otherId]: r })),
    onError: (e) => toast.error(errorMessage(e)),
  });

  const view = check.data;
  if (!view?.enabled) return null;
  const candidates = view.result?.candidates ?? [];

  return (
    <Card id="sk-ai" className="scroll-mt-24 border border-slate-200 bg-white shadow-xs">
      <CardHeader className="flex min-h-14 flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-b border-slate-100 p-4">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <ScanSearch className="h-4 w-4 text-[#21409A]" />
          AI kiểm tra trùng
          {view.status === "DONE" && <DuplicateBadge level={view.level} />}
        </CardTitle>
        {!isDraft && (
          <Button variant="outline" size="sm" disabled={recheck.isPending || view.status === "PENDING"} onClick={() => recheck.mutate()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Kiểm tra lại
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        <p className="text-xs text-slate-500">
          So với sáng kiến đã được công nhận và sáng kiến nộp trước trong cùng đợt. Kết quả chỉ mang tính tham khảo, không ảnh hưởng việc xét duyệt.
        </p>
        <LevelLegend />

        {isDraft && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              Sáng kiến đã nộp thì không sửa được nữa — nên kiểm tra trước khi nộp (tối đa 5 lần/ngày, kết quả không lưu).
            </p>
            <DraftCheckButton pending={draftCheck.isPending} onClick={() => draftCheck.mutate()} />
            {draftCheck.data && <DraftCheckResult innovationId={draftCheck.data.id} candidates={draftCheck.data.candidates} />}
          </div>
        )}
        {!isDraft && !view.status && <p className="text-sm text-slate-600">Chưa kiểm tra.</p>}
        {view.status === "PENDING" && (
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" /> Đang kiểm tra…
          </p>
        )}
        {view.status === "FAILED" && <p className="text-sm text-amber-700">{view.error ?? "Kiểm tra lỗi, hệ thống sẽ thử lại."}</p>}
        {view.status === "LIMITED" && (
          <p className="text-sm text-amber-700">Đã kiểm tra đủ 5 lần hôm nay; kết quả dưới đây là của lần gần nhất.</p>
        )}

        {view.checkedAt && view.status !== "PENDING" && (
          candidates.length === 0 ? (
            <p className="text-sm text-emerald-700">Không thấy sáng kiến tương tự.</p>
          ) : (
            <ul className="space-y-2">
              {candidates.map((c) => {
                const ex = explained[c.documentId];
                const text = ex?.explanation ?? c.explanation;
                const sections = ex?.overlappingSections ?? c.overlappingSections;
                return (
                  <li key={c.documentId} className="space-y-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-slate-900">{c.title}</p>
                        <p className="text-xs text-slate-500">
                          {[c.departmentName, c.academicYear, c.recognized ? null : "Cùng đợt"].filter(Boolean).join(" · ")}
                          {c.recognized && <RecognizedChip />}
                        </p>
                        <CandidateMeta c={c} />
                      </div>
                      <DuplicateBadge level={ex?.level ?? c.level} />
                    </div>
                    <CopiedNote ratio={c.copiedRatio} />
                    {c.embedLevel && c.embedLevel !== (ex?.level ?? c.level) && (
                      <p className="text-xs text-slate-500">AI đã đọc lại cặp này; theo điểm tương đồng: {LEVEL_LABEL[c.embedLevel]}.</p>
                    )}
                    {text && (
                      <p className="text-sm text-slate-700">
                        {text}
                        {sections?.length ? (
                          <span className="text-xs text-slate-500"> — Phần trùng: {sections.map((s) => SECTION_LABEL[s]).join(", ")}</span>
                        ) : null}
                      </p>
                    )}
                    {c.explanationSource === "UNAVAILABLE" && !ex && (
                      <p className="text-xs text-slate-500">Chưa có lời giải thích (hết hạn mức AI hoặc AI lỗi).</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => setComparing(c)}>
                        <Columns2 className="mr-1.5 h-3.5 w-3.5" /> So sánh
                      </Button>
                      {!text && (
                        <Button variant="outline" size="sm" disabled={explain.isPending} onClick={() => explain.mutate(c.documentId)}>
                          {explain.isPending && explain.variables === c.documentId
                            ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}
                          Giải thích
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        )}
        {view.checkedAt && (
          <p className="text-xs text-slate-400">Kiểm tra lúc {format(new Date(view.checkedAt), "HH:mm dd/MM/yyyy")}</p>
        )}
      </CardContent>
      {comparing && (
        <CompareDialog pair={[innovationId, comparing.documentId]} title={`So sánh với: ${comparing.title}`}
          load={() => duplicateCheckApi.compare(innovationId, comparing.documentId)} onClose={() => setComparing(null)} />
      )}
    </Card>
  );
}
