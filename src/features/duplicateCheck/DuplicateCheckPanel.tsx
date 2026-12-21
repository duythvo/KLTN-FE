import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Loader2, RefreshCw, ScanSearch } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CandidateList } from "./CandidateList";
import { useDuplicateCheck } from "./useDuplicateCheck";
import { DraftCheckButton, DraftCheckResult } from "./DraftCheck";
import { useDraftCheck } from "./useDraftCheck";
import { duplicateCheckApi } from "./api";

const errorMessage = (e: unknown) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "AI tạm thời không phản hồi.";

/** Khối "Sáng kiến tương tự (AI)" trên trang chi tiết sáng kiến. Ẩn khi chức năng AI đang tắt. */
export function DuplicateCheckPanel({ innovationId, isDraft }: { innovationId: string; isDraft: boolean }) {
  const qc = useQueryClient();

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
  const view = check.data;
  if (!view?.enabled) return null;
  const candidates = view.result?.candidates ?? [];

  return (
    <Card id="sk-ai" className="scroll-mt-24 border border-slate-200 bg-white shadow-xs">
      <CardHeader className="flex min-h-14 flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-b border-slate-100 p-4">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <ScanSearch className="h-4 w-4 text-[#21409A]" />
          Sáng kiến tương tự (AI)
        </CardTitle>
        {!isDraft && (
          <Button
            variant="soft"
            size="sm"
            disabled={recheck.isPending || view.status === "PENDING"}
            onClick={() => recheck.mutate()}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Tìm lại
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        <p className="text-xs text-slate-500">
          3 sáng kiến có nội dung gần nhất trong số sáng kiến đã được công nhận và sáng kiến nộp trước trong cùng đợt,
          xếp từ giống nhất. AI không kết luận trùng — bấm So sánh để tự đối chiếu (đoạn giống nguyên văn được tô đỏ).
        </p>

        {isDraft && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              Sáng kiến đã nộp thì không sửa được nữa — nên xem trước khi nộp (tối đa 5 lần/ngày, kết quả không lưu).
            </p>
            <DraftCheckButton pending={draftCheck.isPending} onClick={() => draftCheck.mutate()} />
            {draftCheck.data && (
              <DraftCheckResult innovationId={draftCheck.data.id} candidates={draftCheck.data.candidates} />
            )}
          </div>
        )}
        {!isDraft && !view.status && <p className="text-sm text-slate-600">Chưa tìm.</p>}
        {view.status === "PENDING" && (
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" /> Đang tìm…
          </p>
        )}
        {view.status === "FAILED" && (
          <p className="text-sm text-amber-700">{view.error ?? "Tìm lỗi, hệ thống sẽ thử lại."}</p>
        )}
        {view.status === "LIMITED" && (
          <p className="text-sm text-amber-700">Đã tìm đủ 5 lần hôm nay; kết quả dưới đây là của lần gần nhất.</p>
        )}

        {view.checkedAt && view.status !== "PENDING" && (
          <CandidateList
            candidates={candidates}
            compareKey={innovationId}
            load={(otherId) => duplicateCheckApi.compare(innovationId, otherId)}
          />
        )}
        {view.checkedAt && (
          <p className="text-xs text-slate-400">Tìm lúc {format(new Date(view.checkedAt), "HH:mm dd/MM/yyyy")}</p>
        )}
      </CardContent>
    </Card>
  );
}
