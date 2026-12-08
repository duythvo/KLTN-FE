import { Loader2, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DuplicateBadge } from "./DuplicateBadge";
import { SECTION_LABEL, type DuplicateCandidate, type SectionKey } from "./api";

/** Kết quả kiểm tra bản nháp: không lưu, không có So sánh / Giải thích (bản nháp không nằm trong kho đối chiếu). */
export function DraftCheckResult({ candidates }: { candidates: DuplicateCandidate[] }) {
  if (!candidates.length) return <p className="text-sm text-emerald-700">Không thấy sáng kiến tương tự — có thể nộp.</p>;
  return (
    <ul className="space-y-2">
      {candidates.map((c) => {
        const top = (Object.entries(c.sections) as [SectionKey, number][]).sort((a, b) => b[1] - a[1]).slice(0, 2);
        return (
          <li key={c.documentId} className="space-y-1 rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words text-sm font-medium text-slate-900">{c.title}</p>
                <p className="text-xs text-slate-500">
                  {[c.departmentName, c.academicYear, c.recognized ? "Đã công nhận" : "Đã nộp cùng đợt"].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-700">{Math.round(c.score * 100)}%</span>
                <DuplicateBadge level={c.level} />
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Giống nhất ở: {top.map(([s, v]) => `${SECTION_LABEL[s]} ${Math.round(v * 100)}%`).join(", ")}
              {c.copiedRatio > 0 && <span className="text-rose-700"> · có đoạn giống nguyên văn</span>}
            </p>
          </li>
        );
      })}
    </ul>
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
