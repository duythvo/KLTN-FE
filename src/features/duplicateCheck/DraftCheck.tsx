import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Columns2, Loader2, ScanSearch, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CompareDialog } from "./CompareDialog";
import { DuplicateBadge } from "./DuplicateBadge";
import { SECTION_LABEL, duplicateCheckApi, type DuplicateCandidate, type Explanation, type SectionKey } from "./api";

const errorMessage = (e: unknown) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "AI tạm thời không phản hồi.";

/** Kết quả kiểm tra bản nháp (không lưu). [So sánh] tô đoạn trùng trong bài của mình — chữ bên kia chỉ hiện khi đã công nhận;
 *  [Giải thích] AI nêu phần nào giống và hướng sửa. Cả hai dùng nội dung đã lưu nháp. */
export function DraftCheckResult({ innovationId, candidates }: { innovationId: string; candidates: DuplicateCandidate[] }) {
  const [comparing, setComparing] = useState<DuplicateCandidate | null>(null);
  const [explained, setExplained] = useState<Record<string, Omit<Explanation, "score">>>({});
  const explain = useMutation({
    mutationFn: (otherId: string) => duplicateCheckApi.explainDraft(innovationId, otherId),
    onSuccess: (r, otherId) => setExplained((m) => ({ ...m, [otherId]: r })),
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (!candidates.length) return <p className="text-sm text-emerald-700">Không thấy sáng kiến tương tự — có thể nộp.</p>;
  return (
    <>
      <ul className="space-y-2">
        {candidates.map((c) => {
          const top = (Object.entries(c.sections) as [SectionKey, number][]).sort((a, b) => b[1] - a[1]).slice(0, 2);
          const ex = explained[c.documentId];
          return (
            <li key={c.documentId} className="space-y-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium text-slate-900">{c.title}</p>
                  <p className="text-xs text-slate-500">
                    {[c.departmentName, c.academicYear, c.recognized ? "Đã công nhận" : "Đã nộp cùng đợt"].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-700">{Math.round(c.score * 100)}%</span>
                  <DuplicateBadge level={ex?.level ?? c.level} />
                </div>
              </div>
              <p className="text-xs text-slate-600">
                Giống nhất ở: {top.map(([s, v]) => `${SECTION_LABEL[s]} ${Math.round(v * 100)}%`).join(", ")}
                {c.copiedRatio > 0 && <span className="text-rose-700"> · có đoạn giống nguyên văn</span>}
              </p>
              {ex && (
                <p className="text-sm text-slate-700">
                  {ex.explanation}
                  {ex.overlappingSections.length > 0 && (
                    <span className="text-xs text-slate-500"> — Phần trùng: {ex.overlappingSections.map((s) => SECTION_LABEL[s]).join(", ")}</span>
                  )}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setComparing(c)}>
                  <Columns2 className="mr-1.5 h-3.5 w-3.5" /> So sánh
                </Button>
                {!ex && (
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
      {comparing && (
        // khoá riêng cho bản nháp: nội dung nháp còn đổi, không dùng chung cache với So sánh sau khi nộp
        <CompareDialog pair={[`draft:${innovationId}`, comparing.documentId]} title={`So sánh với: ${comparing.title}`}
          labels={["Bài của bạn", "Sáng kiến đã công nhận"]}
          load={() => duplicateCheckApi.compareDraft(innovationId, comparing.documentId)} onClose={() => setComparing(null)} />
      )}
    </>
  );
}

export function DraftCheckButton({ pending, onClick }: { pending: boolean; onClick: () => void }) {
  return (
    <Button variant="outline" disabled={pending} onClick={onClick}>
      {pending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <ScanSearch className="mr-1.5 h-4 w-4" />}
      {pending ? "Đang kiểm tra…" : "AI kiểm tra trùng"}
    </Button>
  );
}
