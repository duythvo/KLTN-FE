import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock, Lock, Vote } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { evaluationApi } from "@/features/evaluation/api";
import { RATING_LABELS } from "@/features/evaluation/exportDossier";
import { meetingApi, mmss, ROUND_TITLES, useOpenVotes, useSecondsLeft } from "@/features/evaluation/meeting/api";
import { getErrorMessage, scrollPageToTop } from "@/lib/utils";
import type { VoteChoice, VoteSessionResponseDto } from "@/services/evaluation.types";

/** Staff ballot for the unit meeting rounds that are open now (opened from "Họp & bình xét cá nhân"). */
export default function UnitVotingPage() {
  // họp đơn vị: chỉ người có mặt (quét QR chiếu tại cuộc họp, kèm mã của vòng) mới vào được phòng
  const [params] = useSearchParams();
  const code = params.get("code") ?? "";
  const room = useQuery({
    queryKey: ["vote-room", code], queryFn: () => meetingApi.join(code), enabled: !!code, retry: false,
    refetchInterval: (q) => (q.state.data && !q.state.data.hasVoted ? 5000 : false),
  });
  const votes = useOpenVotes();
  // vòng Hội đồng trường (PHASE-15); phiên Hội đồng sáng kiến cũ (không có kind) không hiện ở đây
  const schoolVotes = (votes.data ?? []).filter(s => s.kind?.startsWith("SCHOOL"));
  const unitVotes = [...(room.data ? [room.data] : []), ...schoolVotes];

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      <PageHeader breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Bỏ phiếu đơn vị" }]} title="Bỏ phiếu bình xét đơn vị" />
      {votes.isPending || (!!code && room.isPending) ? <p role="status" className="text-sm text-slate-500">Đang tải…</p>
        : votes.isError && !votes.data ? (
          // lỗi tải (mạng, phiên hết hạn…) — không hiện nhầm thành "Chưa mở bỏ phiếu"
          <Card className="border border-red-200 bg-red-50">
            <CardContent className="flex flex-col items-center gap-3 px-6 py-10 text-center">
              <p role="alert" className="text-sm text-red-700">{getErrorMessage(votes.error, "Không tải được phiếu bầu.")}</p>
              <Button variant="outline" onClick={() => void votes.refetch()}>Thử lại</Button>
            </CardContent>
          </Card>
        ) : unitVotes.length === 0 ? (
          <Card className="border border-dashed border-slate-300 bg-white">
            <CardContent className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <Lock className="h-8 w-8 text-slate-400" aria-hidden />
              <h2 className="text-lg font-semibold text-slate-900">{code ? "Không vào được phòng bỏ phiếu" : "Quét mã QR tại cuộc họp"}</h2>
              <p className="text-sm text-slate-600">
                {code ? getErrorMessage(room.error, "Vòng bỏ phiếu đã đóng hoặc mã không đúng — quét lại mã QR đang chiếu tại cuộc họp.")
                  : "Phòng bỏ phiếu chỉ mở cho người dự họp: quét mã QR (hoặc mở link) chủ trì chiếu khi mở vòng bỏ phiếu."}
              </p>
            </CardContent>
          </Card>
        ) : unitVotes.map(s => <Ballot key={s.id} session={s} joinCode={s.departmentId ? code : undefined} />)}
    </div>
  );
}

function Ballot({ session, joinCode }: { session: VoteSessionResponseDto; joinCode?: string }) {
  const cache = useQueryClient();
  // Lựa chọn chưa gửi được giữ lại khi tải lại trang (theo từng vòng)
  const draftKey = `unit-vote-draft:${session.id}`;
  const [choices, setChoices] = useState<Record<string, VoteChoice>>(() => {
    try { return JSON.parse(sessionStorage.getItem(draftKey) ?? "{}"); } catch { return {}; }
  });
  useEffect(() => {
    try { sessionStorage.setItem(draftKey, JSON.stringify(choices)); } catch { /* storage bị chặn: chỉ mất bản nháp */ }
  }, [draftKey, choices]);
  const left = useSecondsLeft(session.expiresAt);
  const ratingRound = session.kind === "UNIT_RATING";
  const candidates = session.candidates;
  const submit = useMutation({
    mutationFn: () => evaluationApi.submitBallot(session.id, {
      votes: candidates.filter(c => !c.isRecused).map(c => ({ candidateId: c.id, voteChoice: choices[c.id] ?? "AGREE" })),
      joinCode,
    }),
    onSuccess: () => {
      try { sessionStorage.removeItem(draftKey); } catch { /* ignore */ }
      void cache.invalidateQueries({ queryKey: ["open-votes"] }); void cache.invalidateQueries({ queryKey: ["vote-room"] }); scrollPageToTop(); toast.success("Đã ghi nhận phiếu của bạn.");
    },
    onError: (e) => toast.error(getErrorMessage(e, "Không gửi được phiếu.")),
  });
  const title = session.kind ? ROUND_TITLES[session.kind] : session.title;

  if (session.hasVoted) return (
    <Card className="border border-emerald-200 bg-emerald-50">
      <CardContent className="flex items-center gap-3 p-5 text-emerald-800">
        <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden />
        <div>
          <p className="font-semibold">{title}: bạn đã bỏ phiếu</p>
          <p className="text-sm">{session.votedAt ? `Lúc ${new Date(session.votedAt).toLocaleTimeString("vi-VN")}. ` : ""}Phiếu được ghi nhận ẩn danh.</p>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <Card className="border border-slate-200 bg-white shadow-xs">
      <CardContent className="space-y-3 p-4">
        <SectionHeader icon={Vote} title={title}
          actions={<span className="flex items-center gap-1 text-sm text-slate-600"><Clock className="h-4 w-4" />{mmss(left)}</span>} />
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <Table>
            <TableHeader><TableRow className="bg-slate-50 hover:bg-slate-50">
              <TableHead className="w-12 text-center">STT</TableHead>
              <TableHead>Họ và tên</TableHead>
              {ratingRound && <TableHead>Tự xếp loại</TableHead>}
              <TableHead className="text-right">Ý kiến</TableHead>
            </TableRow></TableHeader>
            <TableBody>{candidates.map((c, i) => (
              <TableRow key={c.id}>
                <TableCell className="text-center text-slate-500">{i + 1}</TableCell>
                <TableCell><div className="font-medium text-slate-900">{c.nomineeName}</div><div className="text-xs text-slate-500">{c.nomineeId}</div></TableCell>
                {ratingRound && <TableCell className="text-sm">{c.rating ? RATING_LABELS[c.rating] : "—"}</TableCell>}
                <TableCell className="text-right">
                  {c.isRecused ? <span className="text-xs text-slate-500">Không tự bỏ phiếu</span> : (
                    <div className="inline-flex overflow-hidden rounded-lg border border-slate-200" role="radiogroup" aria-label={`Ý kiến cho ${c.nomineeName}`}>
                      {(["AGREE", "DISAGREE"] as const).map(v => {
                        const on = (choices[c.id] ?? "AGREE") === v;
                        return <button key={v} type="button" role="radio" aria-checked={on} onClick={() => setChoices(s => ({ ...s, [c.id]: v }))}
                          className={`px-3 py-1.5 text-sm font-medium ${on ? (v === "AGREE" ? "bg-emerald-600 text-white" : "bg-red-600 text-white") : "bg-white text-slate-600 hover:bg-slate-50"}`}>
                          {v === "AGREE" ? "Đồng ý" : "Không đồng ý"}</button>;
                      })}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        </div>
        <div className="flex justify-end">
          <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={submit.isPending} onClick={() => submit.mutate()}>
            {submit.isPending ? "Đang gửi…" : "Gửi phiếu"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
