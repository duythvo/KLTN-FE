import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Award, FileDown, PlayCircle, StopCircle, TimerReset, Users } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/common/SectionHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { exportMau0102, exportMau06, RATING_LABELS } from "@/features/evaluation/exportDossier";
import { getErrorMessage } from "@/lib/utils";
import type { AnnualEvaluationRating, PersonalEvaluationResponseDto, VoteSessionResponseDto } from "@/services/evaluation.types";
import { meetingApi, mmss, ROUND_TITLES, useSecondsLeft, type RoundKind } from "./api";

const DURATIONS = [5, 10, 15, 30, 60];
const GOOD: AnnualEvaluationRating[] = ["HOAN_THANH_XUAT_SAC_NHIEM_VU", "HOAN_THANH_TOT_NHIEM_VU"];
const closed = (s?: VoteSessionResponseDto | null) => !!s && s.status !== "OPENED" && s.status !== "CREATED";
const wantsCstdcs = (e: PersonalEvaluationResponseDto) => (e.registeredTitles ?? []).includes("TITLE_CSTDCS");

/**
 * "Họp & bình xét cá nhân": everyone who declared is voted on (round 1: agree with the self rating, > 50% of ballots cast);
 * those not agreed are re-rated by the unit; CSTĐCS applicants rated tốt/xuất sắc go to round 2 (top agree votes, at most 15% of the unit's members).
 */
export function IndividualReviewPanel({ periodId, departmentId, evaluations, readOnly, onChanged, onDone }: {
  periodId: string;
  departmentId: string;
  evaluations: PersonalEvaluationResponseDto[];
  readOnly?: boolean;
  onChanged: () => void;
  onDone: () => void;
}) {
  const cache = useQueryClient();
  const [confirm, confirmDialog] = useConfirmDialog();
  const [rerating, setRerating] = useState<PersonalEvaluationResponseDto | null>(null);
  const ready = !!periodId && !!departmentId;
  const round = (kind: RoundKind) => ({
    queryKey: ["unit-meeting", periodId, departmentId, kind],
    queryFn: () => meetingApi.current(periodId, departmentId, kind),
    enabled: ready,
    refetchInterval: (q: { state: { data?: VoteSessionResponseDto | null } }) => (q.state.data?.status === "OPENED" ? 5000 : false as const),
  });
  const r1 = useQuery(round("UNIT_RATING"));
  const r2 = useQuery(round("UNIT_CSTDCS"));
  const refresh = () => { void cache.invalidateQueries({ queryKey: ["unit-meeting", periodId, departmentId] }); onChanged(); };

  const declared = evaluations.filter(e => e.status !== "DRAFT" && e.status !== "RETURNED");
  const vote1 = new Map((r1.data?.candidates ?? []).map(c => [c.evaluationId, c]));
  const vote2 = new Map((r2.data?.candidates ?? []).map(c => [c.evaluationId, c]));
  const needsRerate = (e: PersonalEvaluationResponseDto) => closed(r1.data) && vote1.get(e.id)?.isPassed === false;
  const pending = declared.filter(e => needsRerate(e) && !e.unitRating).length;
  const cstdcsReady = declared.filter(e => wantsCstdcs(e) && (e.registeredTitles ?? []).includes("TITLE_LDTT_CN") && e.unitRating && GOOD.includes(e.unitRating)).length;
  const elected = (r2.data?.candidates ?? []).filter(c => c.isPassed);

  const ranks = new Map([...(r2.data?.candidates ?? [])]
    .sort((a, b) => (b.agreeVotes ?? 0) - (a.agreeVotes ?? 0)).map((c, i) => [c.evaluationId, i + 1]));

  const download = async (fn: typeof exportMau0102, e: PersonalEvaluationResponseDto) => {
    try { await fn({ ...e, academicYear: e.academicYear }); } catch (err) { toast.error(getErrorMessage(err, "Không xuất được file Word.")); }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <RoundCard kind="UNIT_RATING" session={r1.data} readOnly={readOnly} periodId={periodId} departmentId={departmentId}
          blockedReason={declared.length === 0 ? "Chưa có ai nộp hồ sơ." : undefined} onChanged={refresh} confirm={confirm} />
        <RoundCard kind="UNIT_CSTDCS" session={r2.data} readOnly={readOnly} periodId={periodId} departmentId={departmentId}
          blockedReason={!closed(r1.data) ? "Mở sau khi đóng vòng 1." : pending > 0 ? `Còn ${pending} người cần xếp loại lại.`
            : cstdcsReady === 0 ? "Không có ai đăng ký CSTĐCS đạt xếp loại tốt trở lên." : undefined}
          onChanged={refresh} confirm={confirm} />
      </div>

      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardContent className="space-y-3 p-4">
          <SectionHeader icon={Users} title={`Bình xét cá nhân (${declared.length})`} />
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50 hover:bg-slate-50">
                  <TableHead className="w-12 text-center">STT</TableHead>
                  <TableHead>Họ và tên</TableHead>
                  <TableHead>Tự xếp loại</TableHead>
                  <TableHead className="text-center">Mẫu kê khai</TableHead>
                  <TableHead className="text-center">Mẫu 06</TableHead>
                  <TableHead className="text-center">Vòng 1</TableHead>
                  <TableHead>Xếp loại đơn vị</TableHead>
                  <TableHead className="text-center">Vòng 2</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {declared.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="py-8 text-center text-sm text-slate-500">Chưa có hồ sơ nào được nộp.</TableCell></TableRow>
                ) : declared.map((e, i) => {
                  const v1 = vote1.get(e.id);
                  const v2 = vote2.get(e.id);
                  const worker = e.formType === "MAU_02_NGUOI_LAO_DONG" || e.formType === "MAU_06_NGUOI_LAO_DONG";
                  return (
                    <TableRow key={e.id}>
                      <TableCell className="text-center text-slate-500">{i + 1}</TableCell>
                      <TableCell><div className="font-medium text-slate-900">{e.fullName}</div><div className="text-xs text-slate-500">{e.personalId}</div></TableCell>
                      <TableCell className="text-sm">{RATING_LABELS[e.selfRating] ?? "—"}</TableCell>
                      <TableCell className="text-center">
                        <Button variant="outline" size="sm" className="h-8 gap-1" onClick={() => void download(exportMau0102, e)}>
                          <FileDown className="h-4 w-4" />{worker ? "Mẫu 02" : "Mẫu 01"}
                        </Button>
                      </TableCell>
                      <TableCell className="text-center">
                        {wantsCstdcs(e) ? (
                          <Button variant="outline" size="sm" className="h-8 gap-1" onClick={() => void download(exportMau06, e)}>
                            <FileDown className="h-4 w-4" />Mẫu 06
                          </Button>
                        ) : <span className="text-slate-300">—</span>}
                      </TableCell>
                      <TableCell className="text-center">
                        {v1?.agreeVotes != null ? (
                          <div className="space-y-1">
                            <div className="text-sm font-semibold tabular-nums">{v1.agreeVotes}/{r1.data?.totalParticipatedVoters ?? 0} · {v1.voteRatio}%</div>
                            {v1.isPassed ? <Badge variant="success">Đồng ý</Badge> : <Badge variant="destructive">Chưa đạt</Badge>}
                          </div>
                        ) : <span className="text-slate-300">—</span>}
                      </TableCell>
                      <TableCell>
                        {e.unitRating ? (
                          <div className="space-y-0.5">
                            <div className="text-sm font-medium text-slate-900">{RATING_LABELS[e.unitRating]}</div>
                            {e.unitRatingNote && <div className="text-xs text-slate-500">Ghi chú: {e.unitRatingNote}</div>}
                          </div>
                        ) : null}
                        {needsRerate(e) && !r2.data && !readOnly && (
                          <Button size="sm" variant={e.unitRating ? "ghost" : "outline"} className="mt-1 h-8" onClick={() => setRerating(e)}>
                            {e.unitRating ? "Sửa xếp loại" : "Xếp loại lại"}
                          </Button>
                        )}
                        {!e.unitRating && !needsRerate(e) && <span className="text-slate-300">—</span>}
                      </TableCell>
                      <TableCell className="text-center">
                        {v2?.agreeVotes != null ? (
                          <div className="space-y-1">
                            <div className="text-sm font-semibold tabular-nums">{v2.agreeVotes} phiếu · hạng {ranks.get(e.id)}</div>
                            {v2.isPassed && <Badge variant="success">CSTĐCS</Badge>}
                          </div>
                        ) : v2 ? <span className="text-xs text-slate-500">Đang bầu</span> : <span className="text-slate-300">—</span>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {closed(r2.data) && (
        <Card className="border border-emerald-200 bg-emerald-50/40 shadow-xs">
          <CardContent className="space-y-2 p-4">
            <SectionHeader icon={Award} title={`Danh sách Chiến sĩ thi đua cơ sở (${elected.length})`} />
            {r2.data?.note && <p className="text-sm text-slate-600">{r2.data.note}</p>}
            {elected.length === 0 ? <p className="text-sm text-slate-600">Không có ai đạt.</p> : (
              <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-900">
                {elected.map(c => <li key={c.id}><span className="font-medium">{c.nomineeName}</span> · {c.agreeVotes} phiếu đồng ý</li>)}
              </ol>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end">
        <Button className="bg-[#21409A] text-white hover:bg-[#1a347d]" onClick={onDone}
          disabled={!closed(r1.data) || pending > 0 || (cstdcsReady > 0 && !closed(r2.data))}>
          Hoàn thành & tiếp tục<ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      {rerating && <RerateDialog evaluation={rerating} onClose={() => setRerating(null)} onSaved={() => { setRerating(null); refresh(); }} />}
      {confirmDialog}
    </div>
  );
}

function RoundCard({ kind, session, readOnly, periodId, departmentId, blockedReason, onChanged, confirm }: {
  kind: RoundKind;
  session?: VoteSessionResponseDto | null;
  readOnly?: boolean;
  periodId: string;
  departmentId: string;
  blockedReason?: string;
  onChanged: () => void;
  confirm: ReturnType<typeof useConfirmDialog>[0];
}) {
  const [duration, setDuration] = useState(15);
  const open = session?.status === "OPENED";
  const left = useSecondsLeft(open ? session?.expiresAt : undefined);
  const fail = (fallback: string) => (e: unknown) => toast.error(getErrorMessage(e, fallback));
  const start = useMutation({ mutationFn: () => meetingApi.start(periodId, departmentId, kind, duration),
    onSuccess: () => { toast.success("Đã mở bỏ phiếu."); onChanged(); }, onError: fail("Không mở được bỏ phiếu.") });
  const extend = useMutation({ mutationFn: () => meetingApi.extend(session!.id, 5),
    onSuccess: () => { toast.success("Đã gia hạn 5 phút."); onChanged(); }, onError: fail("Không gia hạn được.") });
  const close = useMutation({ mutationFn: () => meetingApi.close(session!.id),
    onSuccess: () => { toast.success("Đã đóng hòm phiếu."); onChanged(); }, onError: fail("Không đóng được.") });
  // the server closes a timed-out round lazily; refetch once the countdown ends
  useEffect(() => {
    if (!open || left > 0) return;
    const t = setTimeout(onChanged, 1000);
    return () => clearTimeout(t);
  }, [open, left]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = !session ? <Badge variant="secondary">Chưa mở</Badge> : open ? <Badge className="border-amber-200 bg-amber-50 text-amber-700">Đang bỏ phiếu</Badge> : <Badge variant="success">Đã đóng</Badge>;
  return (
    <Card className={`border shadow-xs ${open ? "border-amber-300 bg-amber-50/40" : closed(session) ? "border-emerald-200 bg-emerald-50/30" : "border-slate-200 bg-white"}`}>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{ROUND_TITLES[kind]}</h3>
          {status}
        </div>
        {session && (
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-700">
            <span>Đã bỏ phiếu: <strong className="tabular-nums">{session.totalParticipatedVoters}/{session.totalEligibleVoters}</strong></span>
            <span>Số người được xét: <strong className="tabular-nums">{session.candidates.length}</strong></span>
            {open && <span>Còn lại: <strong className="tabular-nums">{mmss(left)}</strong></span>}
          </div>
        )}
        {!readOnly && !session && (blockedReason ? <p className="text-sm text-slate-500">{blockedReason}</p> : (
          <div className="flex flex-wrap items-center gap-2">
            <Select value={String(duration)} onValueChange={v => setDuration(Number(v))}>
              <SelectTrigger className="w-28 bg-white" aria-label="Thời lượng"><SelectValue /></SelectTrigger>
              <SelectContent>{DURATIONS.map(m => <SelectItem key={m} value={String(m)}>{m} phút</SelectItem>)}</SelectContent>
            </Select>
            <Button className="bg-[#21409A] text-white hover:bg-[#1a347d]" disabled={start.isPending} onClick={() => start.mutate()}>
              <PlayCircle className="h-4 w-4" />Mở bỏ phiếu
            </Button>
          </div>
        ))}
        {!readOnly && open && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={extend.isPending} onClick={() => extend.mutate()}><TimerReset className="h-4 w-4" />Gia hạn 5 phút</Button>
            <Button variant="outline" className="border-red-200 text-red-700 hover:bg-red-50" disabled={close.isPending}
              onClick={async () => {
                if (await confirm({ title: "Đóng hòm phiếu?", description: `${session!.totalParticipatedVoters}/${session!.totalEligibleVoters} người đã bỏ phiếu. Sau khi đóng sẽ kiểm phiếu ngay.`, confirmText: "Đóng hòm phiếu" }))
                  close.mutate();
              }}>
              <StopCircle className="h-4 w-4" />Đóng hòm phiếu
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function RerateDialog({ evaluation, onClose, onSaved }: { evaluation: PersonalEvaluationResponseDto; onClose: () => void; onSaved: () => void }) {
  const [rating, setRating] = useState<AnnualEvaluationRating>(evaluation.unitRating ?? evaluation.selfRating);
  const [note, setNote] = useState(evaluation.unitRatingNote ?? "");
  const noteRequired = !GOOD.includes(rating);
  const save = useMutation({
    mutationFn: () => meetingApi.rerate(evaluation.id, rating, note.trim()),
    onSuccess: () => { toast.success("Đã lưu xếp loại."); onSaved(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không lưu được xếp loại.")),
  });
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Xếp loại lại · {evaluation.fullName}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Mức xếp loại</Label>
            <Select value={rating} onValueChange={v => setRating(v as AnnualEvaluationRating)}>
              <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(RATING_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rerate-note">Ghi chú lý do{noteRequired && <span className="text-red-600"> *</span>}</Label>
            <Textarea id="rerate-note" rows={3} value={note} onChange={e => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button className="bg-[#21409A] text-white hover:bg-[#1a347d]" disabled={save.isPending || (noteRequired && !note.trim())} onClick={() => save.mutate()}>
            Lưu xếp loại
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
