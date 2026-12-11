import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CandidateMeta, DuplicateBadge } from "./DuplicateBadge";
import { SECTION_LABEL, type DuplicateCandidate, type SectionKey } from "./api";

/** Phần đáng chú ý của một ứng viên: phần AI đã chỉ ra, không có thì phần giống ≥ 60% hoặc có chép nguyên văn. */
function hotSections(c: DuplicateCandidate): SectionKey[] {
  if (c.overlappingSections?.length) return c.overlappingSections;
  return (Object.entries(c.sections ?? {}) as [SectionKey, number][]).filter(([, v]) => v >= 0.6).sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

/**
 * Danh sách ứng viên gọn: mỗi bài một dòng — tên, thông tin ngắn, chip phần trùng, mức. Chi tiết (giải thích, so sánh) ở modal.
 */
export function CandidateList({ candidates, onOpen, recognizedLabel = "Đã công nhận", otherLabel = "Cùng đợt" }: {
  candidates: DuplicateCandidate[];
  onOpen: (c: DuplicateCandidate) => void;
  recognizedLabel?: string;
  otherLabel?: string;
}) {
  return (
    <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
      {candidates.map((c) => {
        const hot = hotSections(c);
        const copied = Math.round(c.copiedRatio * 100);
        return (
          <li key={c.documentId}>
            <button type="button" onClick={() => onOpen(c)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-50">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-slate-900" title={c.title}>{c.title}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  {c.recognized ? (
                    <>
                      {c.departmentName}
                      {/* cùng màu với trạng thái "Đã công nhận" ở các danh sách khác (status.ts FINAL_APPROVED) */}
                      <span className="rounded-full bg-emerald-100 px-1.5 text-[11px] font-medium text-emerald-800">{recognizedLabel}</span>
                    </>
                  ) : [c.departmentName, otherLabel].filter(Boolean).join(" · ")}
                  {hot.slice(0, 3).map((s) => <span key={s} className="rounded-full border border-rose-200 bg-rose-50 px-1.5 text-[11px] text-rose-700">{SECTION_LABEL[s]}</span>)}
                  {copied > 0 && <span className="text-[11px] text-rose-700">chép {copied}%</span>}
                  <CandidateMeta c={c} />
                </span>
              </span>
              <DuplicateBadge level={c.level} />
              <Button asChild variant="ghost" size="sm" className="h-8 shrink-0 gap-0.5 px-2 text-xs text-[#21409A]">
                <span>Chi tiết<ChevronRight className="h-4 w-4" /></span>
              </Button>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
