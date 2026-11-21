import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Vote } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { meetingApi, mmss, useSecondsLeft, type RoundKind } from "@/features/evaluation/meeting/api";
import { schoolVoteApi } from "@/features/evaluation/meeting/schoolVoteApi";
import { getErrorMessage } from "@/lib/utils";
import type { VoteSessionResponseDto } from "@/services/evaluation.types";

const closed = (s?: VoteSessionResponseDto | null) => s?.status === "CLOSED" || s?.status === "PUBLISHED";

/**
 * PHASE-15 ② — Hội đồng TĐKT trường bầu nhóm B (đạt > 50% ở khoa nhưng trượt suất 15%)
 * cho suất thêm = floor(20% × LĐTT toàn trường) − số CSTĐCS các khoa đề nghị. Không có nhóm B / hết suất → không họp.
 */
export function SchoolVotePanel({ periodId }: { periodId: string }) {
  const cache = useQueryClient();
  const pool = useQuery({ queryKey: ["school-vote", periodId, "pool"], queryFn: () => schoolVoteApi.pool(periodId), enabled: !!periodId });
  const round = (kind: RoundKind) => ({
    queryKey: ["school-vote", periodId, kind],
    queryFn: () => schoolVoteApi.current(periodId, kind),
    enabled: !!periodId,
    refetchInterval: (q: { state: { data?: VoteSessionResponseDto | null } }) => (q.state.data?.status === "OPENED" ? 5000 : false as const),
  });
  const main = useQuery(round("SCHOOL_CSTDCS"));
  const tie = useQuery(round("SCHOOL_CSTDCS_TIE"));
  const refresh = () => void cache.invalidateQueries({ queryKey: ["school-vote", periodId] });

  if (pool.isPending) return <p role="status" className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Đang tải…</p>;
  if (pool.isError || !pool.data) return <p role="alert" className="text-sm text-red-700">{getErrorMessage(pool.error, "Không tải được dữ liệu họp Hội đồng.")}</p>;
  const p = pool.data;
  const tied = closed(main.data) && main.data!.candidates.some((c) => c.isPassed === null);
  const tieOpen = tie.data?.status === "OPENED" ? tie.data : null;

  return (
    <div className="space-y-4">
      <Card className="border-slate-200 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-3"><CardTitle className="text-base">Trần CSTĐCS toàn trường (CV 882: không quá 20% số đạt LĐTT)</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 pt-4 text-sm sm:grid-cols-4">
          {([["LĐTT được công nhận", p.ldtt], ["Trần 20%", p.ceiling], ["CSTĐCS các khoa đề nghị (A)", p.groupA], ["Suất Hội đồng được bầu thêm", p.slots]] as [string, number][]).map(([k, v]) => (
            <div key={k} className="rounded-lg border border-slate-200 p-3"><div className="text-xs text-slate-500">{k}</div><div className="text-xl font-semibold tabular-nums text-slate-900">{v}</div></div>
          ))}
        </CardContent>
      </Card>

      {!p.ready ? (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Còn hồ sơ chưa thẩm định: {p.pending.join(", ")}. Họp Hội đồng sau khi thẩm định xong mọi khoa.</p>
      ) : p.slots <= 0 || p.candidates.length === 0 ? (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />{p.slots <= 0 ? "Các khoa đã đề nghị đủ trần 20% — không có suất thêm." : "Không có ứng viên nhóm B."} Không cần họp bỏ phiếu, chuyển sang Ban hành quyết định.
        </p>
      ) : (
        <>
          <SchoolRound title="Vòng bỏ phiếu Hội đồng trường — CSTĐCS suất thêm" kind="SCHOOL_CSTDCS" periodId={periodId} session={main.data ?? null}
            loading={main.isPending} candidates={p.candidates.map((c) => ({ id: c.evaluationId, name: c.fullName, dept: c.departmentName, ratio: c.unitVoteRatio }))} onChanged={refresh} />
          {(tied || tieOpen || closed(tie.data)) && (
            <SchoolRound title="Bầu lại — những người bằng tỷ lệ ở suất cuối" kind="SCHOOL_CSTDCS_TIE" periodId={periodId}
              session={tie.data && (tie.data.status === "OPENED" || !tied) ? tie.data : null} loading={tie.isPending}
              candidates={(main.data?.candidates ?? []).filter((c) => c.isPassed === null).map((c) => ({ id: c.evaluationId ?? "", name: c.nomineeName, dept: c.departmentName ?? "", ratio: null }))}
              onChanged={refresh} />
          )}
        </>
      )}
    </div>
  );
}

function SchoolRound({ title, kind, periodId, session, loading, candidates, onChanged }: {
  title: string; kind: RoundKind; periodId: string; session: VoteSessionResponseDto | null; loading: boolean;
  candidates: { id: string; name: string; dept: string; ratio: number | null }[]; onChanged: () => void;
}) {
  const [minutes, setMinutes] = useState("15");
  const [attendees, setAttendees] = useState("");
  const [paper, setPaper] = useState(false);
  const [agree, setAgree] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const left = useSecondsLeft(session?.expiresAt);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); onChanged(); } catch (e) { toast.error(getErrorMessage(e, "Không thực hiện được.")); } finally { setBusy(false); }
  };
  const n = Number(attendees);
  const validN = Number.isInteger(n) && n >= 1;

  return (
    <Card className="border-slate-200 shadow-xs">
      <CardHeader className="border-b border-slate-100 pb-3"><CardTitle className="flex items-center gap-2 text-base"><Vote className="h-4 w-4" />{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3 pt-4 text-sm">
        {loading ? <p className="text-slate-500">Đang tải…</p> : !session ? (
          <>
            <ul className="divide-y divide-slate-100 rounded border border-slate-200">
              {candidates.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span><strong>{c.name}</strong> <span className="text-slate-500">· {c.dept}{c.ratio != null && ` · khoa ${c.ratio}%`}</span></span>
                  {paper && (
                    <input aria-label={`Số phiếu đồng ý cho ${c.name}`} type="number" min={0} value={agree[c.id] ?? ""} onChange={(e) => setAgree((a) => ({ ...a, [c.id]: e.target.value }))}
                      className="h-8 w-20 rounded border border-slate-300 px-2 text-center" />
                  )}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs text-slate-600">Số thành viên Hội đồng dự họp
                <input type="number" min={1} value={attendees} onChange={(e) => setAttendees(e.target.value)} className="mt-1 block h-9 w-28 rounded border border-slate-300 px-2" />
              </label>
              {!paper && (
                <label className="text-xs text-slate-600">Thời gian bỏ phiếu (phút)
                  <input type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(e.target.value)} className="mt-1 block h-9 w-24 rounded border border-slate-300 px-2" />
                </label>
              )}
              <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={paper} onChange={(e) => setPaper(e.target.checked)} />Họp trực tiếp, nhập kết quả phiếu giấy</label>
              <Button type="button" className="ml-auto bg-[#21409A] text-white hover:bg-[#1a347d]" disabled={busy || !validN}
                onClick={() => void (paper
                  ? run(() => schoolVoteApi.paper(periodId, kind, n, Object.fromEntries(candidates.map((c) => [c.id, Number(agree[c.id] ?? "")]))), "Đã ghi kết quả phiếu giấy.")
                  : run(() => schoolVoteApi.start(periodId, kind, Number(minutes), n), "Đã mở bỏ phiếu. Thành viên Hội đồng vào mục Bỏ phiếu để biểu quyết."))}>
                {paper ? "Ghi kết quả" : "Mở bỏ phiếu"}
              </Button>
            </div>
          </>
        ) : session.status === "OPENED" ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Đang bỏ phiếu: <strong className="tabular-nums">{session.totalParticipatedVoters}/{session.attendeeCount ?? session.totalEligibleVoters}</strong> · còn <strong className="tabular-nums">{mmss(left)}</strong></span>
            <Button type="button" variant="outline" disabled={busy} onClick={() => void run(() => meetingApi.close(session.id), "Đã đóng vòng và kiểm phiếu.")}>Đóng vòng & kiểm phiếu</Button>
          </div>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500"><tr><th className="py-1">Ứng viên</th><th>Đơn vị</th><th className="text-right">Đồng ý</th><th className="text-right">Tỷ lệ</th><th className="text-right">Kết quả</th></tr></thead>
              <tbody>
                {session.candidates.map((c) => (
                  <tr key={c.id} className="border-t border-slate-100">
                    <td className="py-1.5 font-medium">{c.nomineeName}</td><td className="text-slate-600">{c.departmentName}</td>
                    <td className="text-right tabular-nums">{c.agreeVotes ?? 0}</td><td className="text-right tabular-nums">{c.voteRatio ?? 0}%</td>
                    <td className="text-right">{c.isPassed === true ? <span className="text-emerald-700">Công nhận</span> : c.isPassed === null ? <span className="text-amber-700">Bằng phiếu — bầu lại</span> : <span className="text-slate-500">Không</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {session.note && <p className="text-xs text-slate-500">{session.note}</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}
