import { useState } from "react";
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

export function SchoolVoteDialog({ councilId, innovationId, name, onClose }: {
  councilId: string; innovationId: string; name: string; onClose: () => void;
}) {
  const [approved, setApproved] = useState<boolean | null>(null);
  const [reason, setReason] = useState("");
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ["school-votes", councilId, innovationId],
    queryFn: async () => (await councilApi.voteSummary(councilId, innovationId)).data.result,
    staleTime: 0, refetchInterval: 10000 });
  const vote = useMutation({
    mutationFn: () => councilApi.vote(councilId, innovationId, { approved: approved!, reason: reason.trim() }),
    onSuccess: result => {
      cache.setQueryData(["school-votes", councilId, innovationId], result.data.result);
      for (const key of ["innovation-reviews", "councils", "innovations", "dashboard", "council-member-innovations"]) cache.invalidateQueries({ queryKey: [key] });
      toast.success(COMMON_UI_MESSAGES.schoolVoteSubmitted);
    },
    onError: error => { toast.error(getErrorMessage(error, COMMON_UI_MESSAGES.schoolVoteSubmitFailed)); query.refetch(); },
  });
  const data = query.data;
  return <Dialog open onOpenChange={open => { if (!open && !vote.isPending) onClose(); }}><DialogContent>
    <DialogHeader><DialogTitle>Biểu quyết cấp Trường</DialogTitle><DialogDescription>{name}</DialogDescription></DialogHeader>
    {query.isPending ? <p role="status">Đang tải phiếu…</p> : query.isError ? <div role="alert">Không thể tải phiếu. <Button variant="outline" onClick={() => query.refetch()}>Thử lại</Button></div> : data && <>
      <InnovationStatusBadge status={data.status} />
      <dl className="grid grid-cols-3 gap-3 text-center text-sm">
        {[['Đồng ý', data.yes], ['Không đồng ý', data.no], ['Chưa bỏ phiếu', data.pending]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="mt-1 text-2xl font-semibold">{value}</dd></div>)}
      </dl>
      <p className="text-sm text-slate-600">{data.eligibleCount} thành viên hợp lệ · Đạt khi có từ {data.requiredYes} phiếu đồng ý (trên 50%); công bố tự động khi tới giai đoạn Công bố.</p>
      {data.canVote ? <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (approved !== null && (approved || reason.trim()) && !vote.isPending) vote.mutate(); }}>
        <fieldset disabled={vote.isPending}><legend className="mb-2 text-sm font-medium">Phiếu của bạn</legend><div className="flex gap-5">
          <label className="flex items-center gap-2"><input type="radio" name="school-vote" checked={approved === true} onChange={() => setApproved(true)} />Đồng ý</label>
          <label className="flex items-center gap-2"><input type="radio" name="school-vote" checked={approved === false} onChange={() => setApproved(false)} />Không đồng ý</label>
        </div></fieldset>
        <div className="space-y-2"><Label htmlFor="vote-reason">{approved === false ? "Lý do không đồng ý" : "Nhận xét (không bắt buộc)"}</Label>
          <Textarea id="vote-reason" value={reason} maxLength={10000} required={approved === false} onChange={event => setReason(event.target.value)} disabled={vote.isPending} /></div>
        <p className="text-sm text-slate-600">Gửi một lần; phiếu không được sửa.</p>
        <Button type="submit" disabled={vote.isPending || approved === null || approved === false && !reason.trim()}>{vote.isPending ? "Đang gửi…" : "Gửi phiếu"}</Button>
      </form> : <p role="status" className="text-sm text-slate-700">{data.ownVote !== null ? `Phiếu của bạn: ${data.ownVote ? "Đồng ý" : "Không đồng ý"}. ` : ""}{data.blockedReason}</p>}
    </>}
  </DialogContent></Dialog>;
}
