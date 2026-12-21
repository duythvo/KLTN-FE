import { useState } from "react";
import { statusLabel } from "@/features/innovations/status";
import { Columns2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompareDialog } from "./CompareDialog";
import type { CompareResult, DuplicateCandidate, DuplicateResult } from "./api";

/** Thông tin về bài kia: của người xem / cùng tác giả. */
function CandidateMeta({ c }: { c: DuplicateCandidate }) {
  const tag = c.mine ? "Sáng kiến của bạn" : c.sameAuthor ? "Cùng tác giả" : null;
  if (!tag) return null;
  return <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-600">{tag}</span>;
}

/** "Đã công nhận" cùng màu trạng thái FINAL_APPROVED ở các danh sách khác (status.ts); "Cùng đợt": bài đã nộp trong đợt đang mở. */
function StatusChip({ recognized }: { recognized: boolean }) {
  const cls = recognized ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800";
  return (
    <span className={`ml-1.5 inline-flex rounded-full px-1.5 align-middle text-[11px] font-medium ${cls}`}>
      {recognized ? statusLabel("FINAL_APPROVED") : "Cùng đợt"}
    </span>
  );
}

/** 3 sáng kiến giống nhất (xếp từ giống nhất) + [So sánh]. AI không kết luận trùng — người xem tự so sánh. */
export function CandidateList({
  result,
  compareKey,
  labels,
  load,
}: {
  result: DuplicateResult;
  /** khoá cache của [So sánh] (bản nháp dùng khoá riêng vì nội dung còn đổi) */
  compareKey: string;
  labels?: (c: DuplicateCandidate) => [string, string];
  load: (otherId: string) => Promise<CompareResult>;
}) {
  const [comparing, setComparing] = useState<DuplicateCandidate | null>(null);
  const { candidates } = result;
  const byText = result.method === "TEXT";
  return (
    <>
      {byText && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          AI đang tạm lỗi. Danh sách này được tìm theo đoạn chữ trùng nhau, có thể thiếu bài viết lại bằng từ khác.
        </p>
      )}
      {!candidates.length && (
        <p className="text-sm text-slate-600">
          {byText ? "Không thấy đoạn trùng nguyên văn." : "Chưa có sáng kiến nào trong kho để so sánh."}
        </p>
      )}
      <ol className="space-y-2">
        {candidates.map((c, i) => (
          <li
            key={c.documentId}
            className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3"
          >
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium text-slate-900">
                {i + 1}. {c.title}
              </p>
              <p className="text-xs text-slate-500">
                {[c.departmentName, c.academicYear].filter(Boolean).join(" · ")}
                <StatusChip recognized={c.recognized} />
              </p>
              <CandidateMeta c={c} />
            </div>
            {c.canCompare !== false && (
              <Button variant="soft" size="sm" className="shrink-0" onClick={() => setComparing(c)}>
                <Columns2 className="mr-1.5 h-3.5 w-3.5" /> So sánh
              </Button>
            )}
          </li>
        ))}
      </ol>
      {comparing && (
        <CompareDialog
          pair={[compareKey, comparing.documentId]}
          title={`So sánh với: ${comparing.title}`}
          labels={labels?.(comparing)}
          load={() => load(comparing.documentId)}
          onClose={() => setComparing(null)}
        />
      )}
    </>
  );
}
