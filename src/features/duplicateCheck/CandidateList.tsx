import { useState } from "react";
import { statusLabel } from "@/features/innovations/status";
import { Columns2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompareDialog } from "./CompareDialog";
import type { CompareResult, DuplicateCandidate } from "./api";

/** Thông tin về bài kia: của người xem / cùng tác giả / đã bị từ chối. */
function CandidateMeta({ c }: { c: DuplicateCandidate }) {
  const tags = [
    c.mine ? "Sáng kiến của bạn" : c.sameAuthor ? "Cùng tác giả" : null,
    c.otherStatus === "KHOA_REJECTED" || c.otherStatus === "TRUONG_REJECTED" ? statusLabel(c.otherStatus) : null,
  ].filter(Boolean);
  if (!tags.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((t) => <span key={t} className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-600">{t}</span>)}
    </span>
  );
}

/** "Đã công nhận" có màu riêng — cùng màu trạng thái FINAL_APPROVED ở các danh sách khác (status.ts). */
function RecognizedChip() {
  return <span className="ml-1.5 inline-flex rounded-full bg-emerald-100 px-1.5 align-middle text-[11px] font-medium text-emerald-800">{statusLabel("FINAL_APPROVED")}</span>;
}

/** 3 sáng kiến giống nhất (xếp từ giống nhất) + [So sánh]. AI không kết luận trùng — người xem tự so sánh. */
export function CandidateList({ candidates, compareKey, labels, load }: {
  candidates: DuplicateCandidate[];
  /** khoá cache của [So sánh] (bản nháp dùng khoá riêng vì nội dung còn đổi) */
  compareKey: string;
  labels?: (c: DuplicateCandidate) => [string, string];
  load: (otherId: string) => Promise<CompareResult>;
}) {
  const [comparing, setComparing] = useState<DuplicateCandidate | null>(null);
  if (!candidates.length) return <p className="text-sm text-slate-600">Chưa có sáng kiến nào trong kho để so sánh.</p>;
  return (
    <>
      <ol className="space-y-2">
        {candidates.map((c, i) => (
          <li key={c.documentId} className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium text-slate-900">{i + 1}. {c.title}</p>
              <p className="text-xs text-slate-500">
                {[c.departmentName, c.academicYear, c.recognized ? null : "Cùng đợt"].filter(Boolean).join(" · ")}
                {c.recognized && <RecognizedChip />}
              </p>
              <CandidateMeta c={c} />
            </div>
            <Button variant="outline" size="sm" className="shrink-0" onClick={() => setComparing(c)}>
              <Columns2 className="mr-1.5 h-3.5 w-3.5" /> So sánh
            </Button>
          </li>
        ))}
      </ol>
      {comparing && (
        <CompareDialog pair={[compareKey, comparing.documentId]} title={`So sánh với: ${comparing.title}`}
          labels={labels?.(comparing)} load={() => load(comparing.documentId)} onClose={() => setComparing(null)} />
      )}
    </>
  );
}
