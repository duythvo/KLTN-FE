import { Loader2, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CandidateList } from "./CandidateList";
import { duplicateCheckApi, type DuplicateCandidate } from "./api";

/** Kết quả kiểm tra bản nháp (không lưu). [So sánh] dùng nội dung đã lưu nháp; chữ bên kia chỉ hiện khi đã công nhận. */
export function DraftCheckResult({
  innovationId,
  candidates,
}: {
  innovationId: string;
  candidates: DuplicateCandidate[];
}) {
  return (
    <CandidateList
      candidates={candidates}
      compareKey={`draft:${innovationId}`}
      labels={(c) => ["Bài của bạn", c.mine ? "Sáng kiến khác của bạn" : "Sáng kiến đã công nhận"]}
      load={(otherId) => duplicateCheckApi.compareDraft(innovationId, otherId)}
    />
  );
}

/** Nút kiểm tra trùng cho bản nháp (đang chạy thì hiện spinner). */
export function DraftCheckButton({ pending, onClick }: { pending: boolean; onClick: () => void }) {
  return (
    <Button variant="soft" disabled={pending} onClick={onClick}>
      {pending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <ScanSearch className="mr-1.5 h-4 w-4" />}
      {pending ? "Đang tìm…" : "Tìm sáng kiến tương tự"}
    </Button>
  );
}
