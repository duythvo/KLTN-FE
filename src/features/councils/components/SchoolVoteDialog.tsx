import { useState } from "react";
import { Info } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { councilApi } from "../api";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

/** Hộp thoại biểu quyết cấp Trường (cơ chế cũ): đồng ý / không đồng ý kèm lý do. */
export function SchoolVoteDialog({
  councilId,
  innovationId,
  name,
  onClose,
}: {
  councilId: string;
  innovationId: string;
  name: string;
  onClose: () => void;
}) {
  const [approved, setApproved] = useState<boolean | null>(null);
  const [reason, setReason] = useState("");
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: ["school-votes", councilId, innovationId],
    queryFn: async () => (await councilApi.voteSummary(councilId, innovationId)).data.result,
    staleTime: 0,
    refetchInterval: 10000,
  });
  const vote = useMutation({
    mutationFn: () => councilApi.vote(councilId, innovationId, { approved: approved!, reason: reason.trim() }),
    onSuccess: (result) => {
      cache.setQueryData(["school-votes", councilId, innovationId], result.data.result);
      for (const key of ["innovation-reviews", "councils", "innovations", "dashboard", "council-member-innovations"])
        cache.invalidateQueries({ queryKey: [key] });
      toast.success(COMMON_UI_MESSAGES.schoolVoteSubmitted);
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, COMMON_UI_MESSAGES.schoolVoteSubmitFailed));
      query.refetch();
    },
  });
  const data = query.data;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !vote.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Biểu quyết cấp Trường</DialogTitle>
          <div className="flex flex-wrap items-center gap-2">
            <DialogDescription className="font-medium text-slate-800">{name}</DialogDescription>
            {data && <InnovationStatusBadge status={data.status} />}
          </div>
        </DialogHeader>
        {query.isPending ? (
          <p role="status">Đang tải phiếu…</p>
        ) : query.isError ? (
          <div role="alert">
            Không thể tải phiếu.{" "}
            <Button variant="outline" onClick={() => query.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : (
          data && (
            <>
              <dl className="grid grid-cols-3 gap-2 text-center">
                {(
                  [
                    ["Đồng ý", data.yes, "border-emerald-200 bg-emerald-50 text-emerald-700"],
                    ["Không đồng ý", data.no, "border-red-200 bg-red-50 text-red-700"],
                    ["Chưa bỏ phiếu", data.pending, "border-slate-200 bg-slate-50 text-slate-600"],
                  ] as const
                ).map(([label, value, tone]) => (
                  <div key={label} className={`flex flex-col-reverse rounded-lg border px-2 py-3 ${tone}`}>
                    <dt className="text-xs font-medium">{label}</dt>
                    <dd className="text-2xl font-bold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>
                    Cần {data.requiredYes}/{data.eligibleCount} phiếu đồng ý (≥ 50%)
                  </span>
                  <span className="font-semibold text-emerald-700">
                    {data.yes}/{data.requiredYes}
                  </span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={data.requiredYes}
                  aria-valuenow={Math.min(data.yes, data.requiredYes)}
                  aria-label="Phiếu đồng ý so với số cần đạt"
                >
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${data.requiredYes ? Math.min(100, (data.yes / data.requiredYes) * 100) : 0}%` }}
                  />
                </div>
              </div>
              {data.canVote ? (
                <form
                  className="space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (approved !== null && (approved || reason.trim()) && !vote.isPending) vote.mutate();
                  }}
                >
                  <fieldset disabled={vote.isPending}>
                    <legend className="mb-2 text-sm font-medium">Phiếu của bạn</legend>
                    <div className="flex gap-5">
                      <label className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="school-vote"
                          checked={approved === true}
                          onChange={() => setApproved(true)}
                        />
                        Đồng ý
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="school-vote"
                          checked={approved === false}
                          onChange={() => setApproved(false)}
                        />
                        Không đồng ý
                      </label>
                    </div>
                  </fieldset>
                  <div className="space-y-2">
                    <Label htmlFor="vote-reason">
                      {approved === false ? "Lý do không đồng ý" : "Nhận xét (không bắt buộc)"}
                    </Label>
                    <Textarea
                      id="vote-reason"
                      value={reason}
                      maxLength={10000}
                      required={approved === false}
                      onChange={(event) => setReason(event.target.value)}
                      disabled={vote.isPending}
                    />
                  </div>
                  <p className="text-sm text-slate-600">Gửi một lần; phiếu không được sửa.</p>
                  <Button
                    type="submit"
                    disabled={vote.isPending || approved === null || (approved === false && !reason.trim())}
                  >
                    {vote.isPending ? "Đang gửi…" : "Gửi phiếu"}
                  </Button>
                </form>
              ) : (
                (data.ownVote !== null || data.blockedReason) && (
                  <p
                    role="status"
                    className="flex gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-600"
                  >
                    <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>
                      {data.ownVote !== null ? `Phiếu của bạn: ${data.ownVote ? "Đồng ý" : "Không đồng ý"}. ` : ""}
                      {data.blockedReason}
                    </span>
                  </p>
                )
              )}
            </>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}
