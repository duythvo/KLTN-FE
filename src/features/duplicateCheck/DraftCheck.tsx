import { useState } from "react";
import { Loader2, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CandidateList } from "./CandidateList";
import { CompareDialog } from "./CompareDialog";
import { duplicateCheckApi, type DuplicateCandidate } from "./api";

/** Kết quả kiểm tra bản nháp (không lưu): danh sách gọn, chi tiết trong modal. Chữ bên kia chỉ hiện khi đã công nhận. */
export function DraftCheckResult({ innovationId, candidates }: { innovationId: string; candidates: DuplicateCandidate[] }) {
  const [open, setOpen] = useState<DuplicateCandidate | null>(null);
  if (!candidates.length) return <p className="text-sm text-emerald-700">Không thấy sáng kiến tương tự — có thể nộp.</p>;
  return (
    <>
      <CandidateList candidates={candidates} onOpen={setOpen} otherLabel="Đã nộp cùng đợt" />
      {open && (
        // khoá riêng cho bản nháp: nội dung nháp còn đổi, không dùng chung cache với sau khi nộp; giải thích nháp không lưu
        <CompareDialog pair={[`draft:${innovationId}`, open.documentId]} title={open.title} level={open.level}
          labels={["Bài của bạn", open.mine ? "Sáng kiến khác của bạn" : "Sáng kiến đã công nhận"]}
          load={() => duplicateCheckApi.compareDraft(innovationId, open.documentId)}
          explain={{ generate: () => duplicateCheckApi.explainDraft(innovationId, open.documentId) }}
          onClose={() => setOpen(null)} />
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
