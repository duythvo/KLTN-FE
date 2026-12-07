import { PageLoading } from "@/components/common/PageLoading";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Award, CalendarClock, CheckCircle2, FileDown, Info, Lock, Users, Vote } from "lucide-react";
import { Link } from "react-router-dom";
import { Pagination } from "@/components/common/Pagination";
import { ProgressSteps, type ProgressStep } from "@/components/common/ProgressSteps";
import { toast } from "sonner";
import { SectionHeader } from "@/components/common/SectionHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { exportMau0102, exportMau06, RATING_LABELS } from "@/features/evaluation/exportDossier";
import { getErrorMessage } from "@/lib/utils";
import type { AnnualEvaluationRating, PersonalEvaluationResponseDto, VoteSessionResponseDto } from "@/services/evaluation.types";
import { COUNTDOWN_SECONDS, meetingApi, ROUND_TITLES, timeLeftLabel, useSecondsLeft, type CstdcsPreviewItem, type RoundKind, type UnitVoteSchedule, type UnitVoteScheduleView } from "./api";

/** Số phiếu của riêng ứng viên (người tự rút không bỏ cho mình → ít hơn số người bỏ phiếu), cùng mẫu số với tỷ lệ máy chủ tính. */
const ballots = (v?: { agreeVotes?: number | null; disagreeVotes?: number | null; abstainVotes?: number | null }) =>
  (v?.agreeVotes ?? 0) + (v?.disagreeVotes ?? 0) + (v?.abstainVotes ?? 0);

const PAGE_SIZE = 10;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Cao → thấp; xếp loại lại chỉ được giữ hoặc hạ so với mức tự đánh giá (PHASE-12 H7). */
const RATING_ORDER: AnnualEvaluationRating[] = ["HOAN_THANH_XUAT_SAC_NHIEM_VU", "HOAN_THANH_TOT_NHIEM_VU", "HOAN_THANH_NHIEM_VU", "KHONG_HOAN_THANH_NHIEM_VU"];
const closed = (s?: VoteSessionResponseDto | null) => !!s && s.status !== "OPENED" && s.status !== "CREATED";
const wantsCstdcs = (e: PersonalEvaluationResponseDto) => (e.registeredTitles ?? []).includes("TITLE_CSTDCS");
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "—");
/** ISO ↔ giá trị ô datetime-local (giờ máy người dùng). */
const toLocal = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : "");

/**
 * Bình xét cá nhân online (2026-11-25): Trưởng khoa đặt lịch 3 vòng, hệ thống tự mở / đóng; cả đơn vị bỏ phiếu trên hệ thống.
 * Vòng 1 biểu quyết mức tự xếp loại — đạt khi ≥ 50% số người đã bỏ phiếu; người không đạt được Trưởng khoa xếp loại lại (ghi lý do),
 * xếp xong là mở vòng 2. Vòng 2 bầu CSTĐCS (> 50%, xếp theo tỷ lệ, tối đa 15% số người đạt LĐTT); không còn ứng viên thì bỏ qua.
 * Bằng tỷ lệ ở suất cuối: vòng 3 (nếu bật) bầu lại; không bật hoặc vẫn bằng thì Trưởng khoa chọn.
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
  const [rerating, setRerating] = useState<PersonalEvaluationResponseDto | null>(null);
  const ready = !!periodId && !!departmentId;
  // lịch: gọi là hệ thống mở / đóng các vòng đã tới giờ → tải lại định kỳ cùng các vòng
  const plan = useQuery({
    queryKey: ["unit-meeting", periodId, departmentId, "schedule"],
    queryFn: () => meetingApi.schedule(periodId, departmentId),
    enabled: ready,
    refetchInterval: 15_000,
  });
  const round = (kind: RoundKind) => ({
    queryKey: ["unit-meeting", periodId, departmentId, kind],
    queryFn: () => meetingApi.current(periodId, departmentId, kind),
    enabled: ready && plan.isFetched,
    // vòng tự mở / đóng theo lịch: luôn tải lại định kỳ (nhanh hơn khi đang bỏ phiếu)
    refetchInterval: (q: { state: { data?: VoteSessionResponseDto | null } }) => (q.state.data?.status === "OPENED" ? 5000 : 15_000),
  });
  const r1 = useQuery(round("UNIT_RATING"));
  const r2 = useQuery(round("UNIT_CSTDCS"));
  const r3 = useQuery(round("UNIT_CSTDCS_TIE"));
  const preview = useQuery({
    queryKey: ["unit-meeting", periodId, departmentId, "cstdcs-preview", r1.data?.status],
    queryFn: () => meetingApi.cstdcsPreview(periodId, departmentId),
    enabled: ready && closed(r1.data),
  });
  const refresh = () => { void cache.invalidateQueries({ queryKey: ["unit-meeting", periodId, departmentId] }); onChanged(); };
  const schedule = plan.data?.schedule ?? null;

  // Danh sách bình xét = hồ sơ đã được trưởng đơn vị duyệt; hồ sơ chờ duyệt / bị trả về bị loại khi chốt danh sách
  const declared = evaluations.filter(e => e.status === "UNIT_APPROVED" || e.status === "UNIT_REVIEWED" || e.status === "FINAL_APPROVED");
  const notApproved = evaluations.filter(e => e.status === "SUBMITTED" || e.status === "RETURNED");
  const reviewDeadline = plan.data?.windowStart ?? evaluations.find(e => e.reviewDeadline)?.reviewDeadline;
  const listFrozen = !reviewDeadline || new Date() >= new Date(reviewDeadline);
  const vote1 = new Map((r1.data?.candidates ?? []).map(c => [c.evaluationId, c]));
  const vote2 = new Map((r2.data?.candidates ?? []).map(c => [c.evaluationId, c]));
  const needsRerate = (e: PersonalEvaluationResponseDto) => closed(r1.data) && vote1.get(e.id)?.isPassed === false;
  const failedV1 = declared.filter(needsRerate);
  const pending = failedV1.filter(e => !e.unitRating).length;
  // Vòng 2: chỉ người còn đủ điều kiện CSTĐCS sau họp (backend xét lại bằng engine CV 882)
  const previewItems: CstdcsPreviewItem[] = preview.data ?? [];
  const cstdcsReady = previewItems.filter(p => p.eligible).length;
  const elected = (r2.data?.candidates ?? []).filter(c => c.isPassed === true);
  /** người lấy suất trong trần 15% (không tính đề nghị vượt trần) — vạch "Hết suất" đặt sau những người này */
  const inQuota = elected.filter(c => !c.overCeiling).length;
  const [overFor, setOverFor] = useState<{ evaluationId: string; name: string } | null>(null);
  const [overReason, setOverReason] = useState("");
  const overCeiling = useMutation({
    mutationFn: (v: { evaluationId: string; add: boolean; reason?: string }) => meetingApi.overCeiling(periodId, departmentId, v.evaluationId, v.add, v.reason),
    onSuccess: (_, v) => { toast.success(v.add ? "Đã đề nghị CSTĐCS vượt trần." : "Đã bỏ đề nghị vượt trần."); setOverFor(null); setOverReason(""); refresh(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không lưu được đề nghị vượt trần.")),
  });
  const tied = closed(r2.data) ? (r2.data?.candidates ?? []).filter(c => c.isPassed == null) : [];
  const round3On = !!schedule?.round3Enabled;
  // Trưởng khoa chọn: bằng phiếu mà không bật vòng 3, hoặc vòng 3 đã đóng mà vẫn bằng
  const pickNow = tied.length > 0 && (!round3On || closed(r3.data));
  const tieNeeded = tied.length > 0 || !!r3.data;
  const ranked = [...(r2.data?.candidates ?? [])].sort((a, b) => Number(b.voteRatio ?? 0) - Number(a.voteRatio ?? 0));
  const ranks = new Map(ranked.map((c, i) => [c.evaluationId, i + 1]));
  const round2Skipped = closed(r1.data) && pending === 0 && !preview.isPending && cstdcsReady === 0 && !r2.data;
  const canFinish = closed(r1.data) && pending === 0 && !(cstdcsReady > 0 && !closed(r2.data)) && tied.length === 0;

  // ── các bước ──
  const steps: ProgressStep[] = [
    { key: "r1", label: "Vòng 1 · Xếp loại", at: closed(r1.data) ? r1.data?.closedAt : undefined },
    ...(failedV1.length > 0 ? [{ key: "rerate", label: `Xếp loại lại (${failedV1.length})` }] : []),
    { key: "r2", label: round2Skipped ? "Vòng 2 · Bỏ qua" : "Vòng 2 · CSTĐCS", at: closed(r2.data) ? r2.data?.closedAt : undefined },
    ...(tieNeeded ? [{ key: "tie", label: pickNow ? "Trưởng khoa chọn" : "Vòng 3 · Bầu lại" }] : []),
  ];
  const currentKey = !closed(r1.data) ? "r1" : pending > 0 ? "rerate"
    : preview.isPending || (cstdcsReady > 0 && !closed(r2.data)) ? "r2" : tied.length > 0 ? "tie" : "done";
  const current = currentKey === "done" ? steps.length : steps.findIndex(s => s.key === currentKey);
  const [viewKey, setViewKey] = useState<string | null>(null);
  const shownKey = viewKey && steps.some(s => s.key === viewKey) ? viewKey : currentKey;

  // ── bảng bình xét: lọc + phân trang ──
  const [filter, setFilter] = useState<"ALL" | "FAILED" | "CSTDCS">("ALL");
  const [page, setPage] = useState(0);
  const filtered = declared.filter(e => filter === "ALL" || (filter === "FAILED" ? needsRerate(e) : wantsCstdcs(e) || vote2.has(e.id)));
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const download = async (fn: typeof exportMau0102, e: PersonalEvaluationResponseDto) => {
    try { await fn({ ...e, academicYear: e.academicYear }); } catch (err) { toast.error(getErrorMessage(err, "Không xuất được file Word.")); }
  };
  // Hoàn thành: có người được bầu CSTĐCS thì Trưởng đơn vị ký Mẫu 6 tại chỗ (chữ ký Profile hoặc ký mới); không có thì xong luôn
  const [signing, setSigning] = useState(false);
  const complete = useMutation({
    mutationFn: (signature?: string) => meetingApi.complete(periodId, departmentId, signature),
    onSuccess: (msg) => { toast.success(msg); onDone(); },
    onError: (e) => toast.error(getErrorMessage(e, "Chưa hoàn thành được bình xét.")),
  });

  return (
    <div className="space-y-6">
      {!listFrozen ? (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-[#21409A]">
          <Lock className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <strong className="block font-semibold">Danh sách bình xét chưa chốt</strong>
            <p className="mt-0.5 text-xs text-slate-700">
              Trưởng đơn vị còn duyệt / trả về hồ sơ đến {when(reviewDeadline)}. Vòng 1 chỉ bắt đầu từ mốc này — đặt lịch bỏ phiếu trước ở dưới.
            </p>
          </div>
        </div>
      ) : notApproved.length > 0 && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <strong className="block font-semibold">{notApproved.length} hồ sơ không có trong danh sách bình xét</strong>
            <p className="mt-0.5 text-xs">
              Chưa được duyệt hoặc bị trả về mà chưa nộp lại trước hạn: {notApproved.map(e => e.fullName).join(", ")}.
            </p>
          </div>
        </div>
      )}

      <ScheduleCard view={plan.data} loading={plan.isPending} error={plan.isError ? plan.error : null} onRetry={() => void plan.refetch()}
        readOnly={readOnly} periodId={periodId} departmentId={departmentId} onSaved={refresh}
        started={{ r1: !!r1.data, r2: !!r2.data, r3: !!r3.data }} />

      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-primary">Bỏ phiếu bình xét cá nhân</h3>
              <p className="text-sm text-slate-500">{declared.length} người trong danh sách bình xét · cả đơn vị bỏ phiếu online</p>
            </div>
            <RulesHint />
          </div>

          <ProgressSteps steps={steps} current={current} className="overflow-x-auto border-t border-slate-100 pt-4"
            onSelect={i => setViewKey(steps[i].key)} canSelect={i => i <= current} selected={steps.findIndex(s => s.key === shownKey)} />

          <div className="border-t border-slate-100 pt-4">
            {shownKey === "r1" && (
              <RoundCard kind="UNIT_RATING" readOnly={readOnly} session={r1.data} query={r1} onChanged={refresh}
                planned={schedule ? [schedule.round1Start, schedule.round1End] : null}
                waiting={!schedule ? "Chưa đặt lịch bỏ phiếu." : declared.length === 0 ? "Chưa có hồ sơ nào được duyệt." : undefined} />
            )}

            {shownKey === "rerate" && (
              <div className="space-y-2">
                <p className="text-sm text-slate-600">
                  Đơn vị không đồng ý mức tự xếp loại của những người dưới đây (dưới 50% số phiếu). Trưởng khoa xếp loại lại — giữ nguyên
                  hoặc hạ, <strong>bắt buộc ghi lý do</strong>; người được xếp loại lại nhận thông báo. Còn <strong>{pending}</strong> người —
                  xếp xong người cuối cùng thì vòng 2 mở ngay.
                </p>
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {failedV1.map(e => {
                    const v = vote1.get(e.id);
                    return (
                      <li key={e.id} className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900">{e.fullName}
                            <span className="font-normal text-slate-500"> · {v?.agreeVotes ?? 0}/{ballots(v) || (r1.data?.attendeeCount ?? r1.data?.totalParticipatedVoters ?? 0)} phiếu đồng ý ({v?.voteRatio ?? 0}%)</span>
                          </p>
                          <p className="text-sm text-slate-500">
                            Tự xếp loại: {RATING_LABELS[e.selfRating]}{e.unitRating ? ` → Trưởng khoa xếp: ${RATING_LABELS[e.unitRating]}` : ""}
                          </p>
                          {e.unitRatingNote && <p className="text-xs text-slate-500">Lý do: {e.unitRatingNote}</p>}
                        </div>
                        {!readOnly && !r2.data && (
                          <Button size="sm" variant={e.unitRating ? "ghost" : "outline"} onClick={() => setRerating(e)}>
                            {e.unitRating ? "Sửa xếp loại" : "Xếp loại lại"}
                          </Button>
                        )}
                        {e.unitRating && <Badge variant="success" className="w-fit">Đã xếp loại</Badge>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {shownKey === "r2" && (
              <div className="space-y-4">
                {!r2.data && previewItems.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm text-slate-600">
                      Ứng viên CSTĐCS sau vòng 1 (theo mức xếp loại đơn vị chốt và điểm tháng thật). Chỉ người đủ điều kiện vào vòng 2.
                    </p>
                    <ul className="space-y-1 text-sm">
                      {previewItems.map(p => (
                        <li key={p.evaluationId} className="flex flex-wrap items-start gap-2">
                          {p.eligible ? <Badge variant="success">Đủ điều kiện</Badge> : <Badge variant="destructive">Không đủ</Badge>}
                          <span className="font-medium text-slate-900">{p.fullName}</span>
                          {!p.eligible && <span className="text-xs text-slate-600">— {p.reasons.join("; ")}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <RoundCard kind="UNIT_CSTDCS" readOnly={readOnly} session={r2.data} query={r2} onChanged={refresh}
                  planned={schedule ? [schedule.round2Start, schedule.round2End] : null}
                  waiting={!closed(r1.data) ? "Mở sau khi vòng 1 kết thúc." : pending > 0 ? `Chờ Trưởng khoa xếp loại lại ${pending} người — xếp xong vòng 2 mở ngay.`
                    : preview.isPending ? "Đang xét lại điều kiện CSTĐCS…"
                    : cstdcsReady === 0 ? "Không còn ai đủ điều kiện CSTĐCS sau vòng 1 — vòng 2 tự kết thúc (bỏ qua)." : undefined} />
              </div>
            )}

            {shownKey === "tie" && (pickNow ? (
              <TiePick periodId={periodId} departmentId={departmentId} readOnly={readOnly} note={(r3.data ?? r2.data)?.note}
                afterRound3={closed(r3.data)}
                tied={tied.map(c => ({ evaluationId: c.evaluationId!, fullName: c.nomineeName }))} onChanged={refresh} />
            ) : (
              <RoundCard kind="UNIT_CSTDCS_TIE" readOnly={readOnly} session={r3.data} query={r3} onChanged={refresh}
                planned={schedule?.round3Start && schedule.round3End ? [schedule.round3Start, schedule.round3End] : null} />
            ))}

            {shownKey === "done" && (
              <p className="flex items-center gap-2 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />Đã bình xét xong: {declared.length - failedV1.length} người đạt vòng 1, {failedV1.length} người được xếp loại lại,
                {round2Skipped ? " không có vòng 2" : ` ${elected.length} CSTĐCS`}.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* kết quả các vòng: Trưởng khoa xem ngay khi vòng đóng */}
      {closed(r1.data) && (
        <Card className="border border-slate-200 bg-white shadow-xs">
          <CardContent className="space-y-2 p-4">
            <SectionHeader icon={Vote} title="Kết quả vòng 1 · Biểu quyết xếp loại" />
            <p className="text-sm text-slate-700">
              {r1.data?.attendeeCount ?? r1.data?.totalParticipatedVoters ?? 0} người đã bỏ phiếu ·{" "}
              <span className="text-emerald-700">{(r1.data?.candidates ?? []).filter(c => c.isPassed).length} đồng ý</span> ·{" "}
              <span className={failedV1.length ? "text-rose-600" : ""}>{failedV1.length} dưới 50%</span> / {r1.data?.candidates.length ?? 0} người được xét
            </p>
          </CardContent>
        </Card>
      )}
      {(closed(r2.data) || round2Skipped) && (
        <Card className="border border-emerald-200 bg-emerald-50/40 shadow-xs">
          <CardContent className="space-y-3 p-4">
            <SectionHeader icon={Award} title={round2Skipped ? "Vòng 2 · Bỏ qua (không có ứng viên CSTĐCS)" : `Kết quả bầu Chiến sĩ thi đua cơ sở (${elected.length} người đạt)`} />
            {r2.data?.note && <p className="text-sm text-slate-600">{r2.data.note}</p>}
            {r3.data?.note && closed(r3.data) && <p className="text-sm text-slate-600">Vòng 3: {r3.data.note}</p>}
            {tied.length > 0 && <p className="text-sm text-amber-800">Còn {tied.length} người bằng tỷ lệ ở suất cuối — {pickNow ? "Trưởng khoa chọn" : "bầu lại ở vòng 3"}.</p>}
            {ranked.length > 0 && (
              <ol className="overflow-hidden rounded-lg border border-emerald-200 bg-white">
                {ranked.map((c, i) => (
                  <li key={c.id}>
                    {i === inQuota && inQuota > 0 && (
                      <div className="flex items-center gap-2 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-500">
                        <span className="h-px flex-1 bg-slate-300" />Hết suất CSTĐCS<span className="h-px flex-1 bg-slate-300" />
                      </div>
                    )}
                    <div className={`flex items-center gap-3 border-t border-slate-100 px-3 py-2 first:border-t-0 ${c.isPassed ? "" : "text-slate-500"}`}>
                      <span className="w-6 text-right text-sm font-semibold tabular-nums">{i + 1}.</span>
                      <span className={`flex-1 text-sm ${c.isPassed ? "font-medium text-slate-900" : ""}`}>{c.nomineeName}</span>
                      <span className="text-sm tabular-nums">{c.agreeVotes ?? 0} phiếu · {c.voteRatio ?? 0}%</span>
                      {c.isPassed === true && <Badge variant="success">{c.overCeiling ? "CSTĐCS · vượt trần" : "CSTĐCS"}</Badge>}
                      {c.isPassed == null && <Badge className="border-amber-200 bg-amber-50 text-amber-700">Bằng tỷ lệ</Badge>}
                      {c.isPassed === false && <Badge variant="outline">LĐTT</Badge>}
                      {!readOnly && tied.length === 0 && c.evaluationId && c.isPassed === false && Number(c.voteRatio ?? 0) > 50 && (
                        <Button type="button" size="sm" variant="outline" className="h-7 text-xs"
                          onClick={() => setOverFor({ evaluationId: c.evaluationId!, name: c.nomineeName })}>Đề nghị vượt trần</Button>
                      )}
                      {!readOnly && c.overCeiling && c.evaluationId && (
                        <Button type="button" size="sm" variant="ghost" className="h-7 text-xs text-rose-700" disabled={overCeiling.isPending}
                          onClick={() => overCeiling.mutate({ evaluationId: c.evaluationId!, add: false })}>Bỏ vượt trần</Button>
                      )}
                    </div>
                    {c.overCeiling && c.overCeilingReason && <p className="border-t border-slate-50 px-3 pb-2 pl-12 text-xs text-slate-600">Lý do vượt trần: {c.overCeilingReason}</p>}
                  </li>
                ))}
              </ol>
            )}
            {elected.length > inQuota && (
              <p className="text-sm text-amber-800">Đề nghị vượt trần {elected.length - inQuota} người — khi nộp hồ sơ phải nhập giải trình; Hội đồng trường xem xét.</p>
            )}
          </CardContent>
        </Card>
      )}
      <Dialog open={!!overFor} onOpenChange={(open) => { if (!open) { setOverFor(null); setOverReason(""); } }}>
        <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Đề nghị CSTĐCS vượt trần — {overFor?.name}</DialogTitle></DialogHeader>
          <p className="text-sm text-slate-600">Người này được trên 50% phiếu nhưng ngoài suất 15%. Lý do sẽ ghi vào hồ sơ để Hội đồng trường xem xét.</p>
          <div className="space-y-1.5">
            <Label htmlFor="over-reason">Lý do vượt trần <span className="text-red-600">*</span></Label>
            <Textarea id="over-reason" rows={3} value={overReason} onChange={e => setOverReason(e.target.value)}
              placeholder="VD: Thành tích nổi bật (chủ trì đề tài NCKH cấp Bộ, sáng kiến được công nhận)…" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOverFor(null); setOverReason(""); }}>Hủy</Button>
            <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={!overReason.trim() || overCeiling.isPending}
              onClick={() => overFor && overCeiling.mutate({ evaluationId: overFor.evaluationId, add: true, reason: overReason.trim() })}>Đề nghị vượt trần</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SectionHeader icon={Users} title={`Bình xét cá nhân (${declared.length})`} />
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc danh sách">
              {([
                ["ALL", "Tất cả", declared.length],
                ["FAILED", "Chưa đạt vòng 1", failedV1.length],
                ["CSTDCS", "Ứng viên CSTĐCS", declared.filter(e => wantsCstdcs(e) || vote2.has(e.id)).length],
              ] as const).map(([k, label, n]) => (
                <Button key={k} size="sm" variant={filter === k ? "default" : "outline"} aria-pressed={filter === k}
                  className={filter === k ? "bg-[#21409A] text-white hover:bg-[#1b347d]" : "text-slate-700"}
                  onClick={() => { setFilter(k); setPage(0); }}>
                  {label} <span className="tabular-nums opacity-80">{n}</span>
                </Button>
              ))}
            </div>
          </div>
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
                  {r2.data && <TableHead className="text-center">Vòng 2</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    {declared.length === 0 ? "Chưa có hồ sơ nào được trưởng đơn vị duyệt." : "Không có người nào trong mục này."}
                  </TableCell></TableRow>
                ) : pageRows.map((e, i) => {
                  const v1 = vote1.get(e.id);
                  const v2 = vote2.get(e.id);
                  const worker = e.formType === "MAU_02_NGUOI_LAO_DONG" || e.formType === "MAU_06_NGUOI_LAO_DONG";
                  return (
                    <TableRow key={e.id}>
                      <TableCell className="text-center text-slate-500">{safePage * PAGE_SIZE + i + 1}</TableCell>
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
                            <div className="text-sm font-semibold tabular-nums">{v1.agreeVotes} phiếu · {v1.voteRatio}%</div>
                            {v1.isPassed ? <Badge variant="success">Đồng ý</Badge> : <Badge variant="destructive">Chưa đạt</Badge>}
                          </div>
                        ) : <span className="text-slate-300">—</span>}
                      </TableCell>
                      <TableCell>
                        {e.unitRating ? (
                          <div className="space-y-0.5">
                            <div className="text-sm font-medium text-slate-900">{RATING_LABELS[e.unitRating]}</div>
                            {e.unitRatingNote && <div className="text-xs text-slate-500">Lý do: {e.unitRatingNote}</div>}
                          </div>
                        ) : null}
                        {needsRerate(e) && !r2.data && !readOnly && (
                          <Button size="sm" variant={e.unitRating ? "ghost" : "outline"} className="mt-1 h-8" onClick={() => setRerating(e)}>
                            {e.unitRating ? "Sửa xếp loại" : "Xếp loại lại"}
                          </Button>
                        )}
                        {!e.unitRating && !needsRerate(e) && <span className="text-slate-300">—</span>}
                      </TableCell>
                      {r2.data && (
                        <TableCell className="text-center">
                          {v2?.agreeVotes != null ? (
                            <div className="space-y-1">
                              <div className="text-sm font-semibold tabular-nums">{v2.agreeVotes} phiếu · {v2.voteRatio}% · hạng {ranks.get(e.id)}</div>
                              {v2.isPassed === true && <Badge variant="success">CSTĐCS</Badge>}
                              {v2.isPassed == null && closed(r2.data) && <Badge className="border-amber-200 bg-amber-50 text-amber-700">Bằng tỷ lệ</Badge>}
                            </div>
                          ) : v2 ? <span className="text-xs text-slate-500">Đang bầu</span> : <span className="text-slate-300">—</span>}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          {filtered.length > PAGE_SIZE && (
            <Pagination page={safePage} pageSize={PAGE_SIZE} totalElements={filtered.length} totalPages={totalPages} onPageChange={setPage} />
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" onClick={() => (elected.length > 0 ? setSigning(true) : complete.mutate(undefined))} disabled={!canFinish || readOnly || complete.isPending}>
          Hoàn thành & tiếp tục<ArrowRight className="h-4 w-4" />
        </Button>
      </div>
      <SignatureCaptureModal open={signing} onOpenChange={setSigning} onConfirm={(sig) => { setSigning(false); complete.mutate(sig); }}
        title="Ký Báo cáo thành tích CSTĐCS (Mẫu 6)"
        description={`Chữ ký Trưởng đơn vị được chèn vào Mẫu 6 của ${elected.length} người được bầu CSTĐCS. Chọn chữ ký trong Profile hoặc ký mới.`} />

      {rerating && <RerateDialog evaluation={rerating} vote={vote1.get(rerating.id)} cast={r1.data?.attendeeCount ?? r1.data?.totalParticipatedVoters ?? 0}
        onClose={() => setRerating(null)} onSaved={() => { setRerating(null); refresh(); }} />}
    </div>
  );
}

/** Quy tắc biểu quyết, gọn trong một nút ⓘ. */
function RulesHint() {
  return (
    <details className="relative">
      <summary className="flex h-9 cursor-pointer list-none items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-600 hover:bg-slate-50">
        <Info className="h-4 w-4" />Quy tắc
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-80 rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-600 shadow-lg">
        Mọi viên chức của đơn vị bỏ phiếu online trong thời gian của vòng. Đạt khi phiếu đồng ý từ 50% số người đã bỏ phiếu (vòng 1) hoặc trên 50% (vòng 2)
        (ứng viên không tự bầu: mẫu số trừ 1); không ai bỏ phiếu thì không ai đạt. Vòng 2 (CSTĐCS) xếp theo tỷ lệ, tối đa 15% số người đạt LĐTT (Trưởng khoa có thể đề nghị vượt trần người trên 50%, kèm lý do);
        bằng tỷ lệ ở suất cuối thì bầu lại ở vòng 3 (nếu bật), không thì Trưởng khoa chọn.
      </div>
    </details>
  );
}

/** Lịch 3 vòng do Trưởng khoa đặt: kết thúc sau bắt đầu (cùng ngày khác giờ được), nối tiếp nhau, trong giai đoạn bình xét; vòng đã mở khoá giờ. */
function ScheduleCard({ view, loading, error, onRetry, readOnly, periodId, departmentId, onSaved, started }: {
  view?: UnitVoteScheduleView; loading: boolean; error: unknown; onRetry: () => void; readOnly?: boolean;
  periodId: string; departmentId: string; onSaved: () => void; started: { r1: boolean; r2: boolean; r3: boolean };
}) {
  const [draft, setDraft] = useState<UnitVoteSchedule | null>(null);
  const [openedAt] = useState(() => Date.now());
  // chưa có lịch: gợi ý vòng 1 bắt đầu khi chốt danh sách (hoặc giờ tới), mỗi vòng 1 ngày, vòng 3 tắt
  const suggest = (): UnitVoteSchedule => {
    const hour = 60 * 60 * 1000;
    const start = Math.max(view?.windowStart ? new Date(view.windowStart).getTime() : 0, Math.ceil(openedAt / hour) * hour);
    const iso = (t: number) => new Date(t).toISOString();
    // mỗi vòng 1 ngày, giai đoạn ngắn hơn thì chia đều 3 phần để không vượt hạn nộp hồ sơ đơn vị
    const end = view?.windowEnd ? new Date(view.windowEnd).getTime() : Infinity;
    const step = Math.max(hour, Math.min(DAY_MS, Math.floor((end - start) / 3 / hour) * hour));
    return { round1Start: iso(start), round1End: iso(start + step), round2Start: iso(start + step), round2End: iso(start + 2 * step),
      round3Enabled: false, round3Start: iso(start + 2 * step), round3End: iso(start + 3 * step) };
  };
  const saved = view?.schedule ?? null;
  const [editing, setEditingState] = useState(false);
  const setEditing = (on: boolean) => { setEditingState(on); if (!on) setDraft(null); };
  const s = draft ?? saved ?? (view ? suggest() : null);
  const save = useMutation({
    mutationFn: () => meetingApi.saveSchedule(periodId, departmentId, s!),
    onSuccess: () => { toast.success("Đã lưu lịch bỏ phiếu."); setEditing(false); onSaved(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không lưu được lịch bỏ phiếu.")),
  });
  const canEdit = !readOnly && !!view?.editable;
  const formOpen = canEdit && (editing || !saved);
  const set = (k: keyof UnitVoteSchedule, v: string | boolean) => setDraft({ ...(s as UnitVoteSchedule), [k]: v });
  const hours = (a?: string | null, b?: string | null) => (a && b ? (new Date(b).getTime() - new Date(a).getTime()) / 3600000 : 0);
  // mọi vòng nằm trong giai đoạn bình xét: từ chốt danh sách tới hạn nộp hồ sơ đơn vị (backend kiểm lại khi lưu)
  const minLocal = toLocal(view?.windowStart), maxLocal = toLocal(view?.windowEnd);
  const outside = (iso?: string | null) => !!iso && ((!!view?.windowEnd && new Date(iso) > new Date(view.windowEnd))
    || (!!view?.windowStart && new Date(iso) < new Date(view.windowStart)));

  const rows: { key: string; label: string; start: keyof UnitVoteSchedule; end: keyof UnitVoteSchedule; locked: boolean; optional?: boolean }[] = [
    { key: "r1", label: "Vòng 1 · Biểu quyết xếp loại", start: "round1Start", end: "round1End", locked: started.r1 },
    { key: "r2", label: "Vòng 2 · Bầu CSTĐCS", start: "round2Start", end: "round2End", locked: started.r2 },
    { key: "r3", label: "Vòng 3 · Bầu lại khi bằng phiếu (tuỳ chọn)", start: "round3Start", end: "round3End", locked: started.r3, optional: true },
  ];

  return (
    <Card className="border border-slate-200 bg-white shadow-xs">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <SectionHeader icon={CalendarClock} title="Lịch bỏ phiếu" />
            <p className="mt-1 text-sm text-slate-500">
              Hệ thống tự mở và đóng từng vòng theo lịch. Giai đoạn bình xét: {when(view?.windowStart)} – {when(view?.windowEnd)}.
            </p>
          </div>
          {canEdit && saved && !editing && (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Sửa lịch</Button>
          )}
        </div>

        {loading && <PageLoading text="Đang tải lịch bỏ phiếu…" />}
        {!loading && !!error && (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-red-700">
            {getErrorMessage(error, "Không tải được lịch bỏ phiếu.")}
            <Button size="sm" variant="outline" onClick={onRetry}>Thử lại</Button>
          </div>
        )}
        {!loading && !error && !saved && !canEdit && (
          <p className="text-sm text-slate-500">Trưởng khoa chưa đặt lịch bỏ phiếu.</p>
        )}
        {!!view && view.pendingRerates > 0 && (
          <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-sm text-amber-800">
            Vòng 2 đang chờ xếp loại lại {view.pendingRerates} người. Xếp xong thì vòng 2 mở ngay; nếu đã quá giờ bắt đầu, giờ kết thúc vòng 2 (và vòng 3) lùi tương ứng.
          </p>
        )}

        {s && (saved || formOpen) && (
          <div className="space-y-2">
            {rows.map((r) => {
              const off = r.optional && !s.round3Enabled;
              const short = !off && hours(s[r.start] as string, s[r.end] as string) <= 0;
              const out = !off && !r.locked && (outside(s[r.start] as string) || outside(s[r.end] as string));
              return (
                <div key={r.key} className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
                  <div className="text-sm font-medium text-slate-900">
                    {r.optional && formOpen ? (
                      <label className="flex items-center gap-2">
                        <input type="checkbox" className="h-4 w-4 accent-[#21409A]" checked={s.round3Enabled} disabled={r.locked}
                          onChange={(e) => set("round3Enabled", e.target.checked)} />
                        {r.label}
                      </label>
                    ) : r.label}
                    {r.locked && <span className="ml-2 text-xs font-normal text-slate-500">(đã mở — giữ nguyên giờ)</span>}
                    {short && formOpen && !r.locked && <p className="text-xs font-normal text-rose-600">Giờ kết thúc phải sau giờ bắt đầu.</p>}
                    {out && formOpen && <p className="text-xs font-normal text-rose-600">Phải trong giai đoạn bình xét ({when(view?.windowStart)} – {when(view?.windowEnd)}), không quá hạn nộp hồ sơ đơn vị.</p>}
                  </div>
                  {off ? <p className="text-sm text-slate-500 sm:col-span-2">Không bật — bằng phiếu thì Trưởng khoa chọn.</p> : formOpen && !r.locked ? (
                    <>
                      <div className="space-y-1">
                        <Label htmlFor={`${r.key}-start`} className="text-xs">Bắt đầu</Label>
                        <Input id={`${r.key}-start`} type="datetime-local" className="h-9 bg-white" value={toLocal(s[r.start] as string)} min={minLocal || undefined} max={maxLocal || undefined}
                          onChange={(e) => set(r.start, fromLocal(e.target.value))} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`${r.key}-end`} className="text-xs">Kết thúc</Label>
                        <Input id={`${r.key}-end`} type="datetime-local" className="h-9 bg-white" value={toLocal(s[r.end] as string)} min={minLocal || undefined} max={maxLocal || undefined}
                          onChange={(e) => set(r.end, fromLocal(e.target.value))} />
                      </div>
                    </>
                  ) : (
                    <p className="text-sm tabular-nums text-slate-700 sm:col-span-2">{when(s[r.start] as string)} – {when(s[r.end] as string)}</p>
                  )}
                </div>
              );
            })}
            {formOpen && (
              <div className="flex justify-end gap-2">
                {saved && <Button variant="outline" onClick={() => setEditing(false)}>Hủy</Button>}
                <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" loading={save.isPending} onClick={() => save.mutate()}>Lưu lịch</Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Một vòng bỏ phiếu: chờ tới giờ / đang bỏ phiếu (tiến độ + đồng hồ) / đã đóng (tóm tắt). Không còn mở / đóng tay. */
function RoundCard({ kind, session, query, planned, waiting, onChanged, readOnly }: {
  kind: RoundKind;
  readOnly?: boolean;
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  session?: VoteSessionResponseDto | null;
  /** Giờ trong lịch [bắt đầu, kết thúc]. */
  planned: [string | null | undefined, string | null | undefined] | null;
  /** Lý do chưa mở (ngoài chờ tới giờ). */
  waiting?: string;
  onChanged: () => void;
}) {
  const open = session?.status === "OPENED";
  const left = useSecondsLeft(open ? session?.expiresAt : undefined);
  const [confirm, confirmDialog] = useConfirmDialog();
  const endNow = useMutation({
    mutationFn: () => meetingApi.close(session!.id),
    onSuccess: () => { toast.success("Đã kết thúc vòng và kiểm phiếu."); onChanged(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không kết thúc được vòng.")),
  });
  // tới giờ mở theo lịch: tải lại ngay (gọi lại lịch → máy chủ mở vòng), không cần F5
  const startAt = !session && planned?.[0] ? new Date(planned[0]).getTime() : 0;
  useEffect(() => {
    if (!startAt) return;
    const wait = startAt - Date.now();
    if (wait < 0 || wait > 24 * 3600_000) return;
    const t = setTimeout(onChanged, wait + 1500);
    return () => clearTimeout(t);
  }, [startAt]); // eslint-disable-line react-hooks/exhaustive-deps
  // máy chủ đóng vòng khi hết giờ (khi có người xem / mỗi 20 giây): hết giờ thì tải lại
  useEffect(() => {
    if (!open || left > 0) return;
    const t = setTimeout(onChanged, 1500);
    return () => clearTimeout(t);
  }, [open, left]); // eslint-disable-line react-hooks/exhaustive-deps

  const cast = session?.totalParticipatedVoters ?? 0;

  const passed = (session?.candidates ?? []).filter(c => c.isPassed === true).length;
  const failed = (session?.candidates ?? []).filter(c => c.isPassed === false).length;
  const status = !session ? <Badge variant="secondary">Chưa mở</Badge> : open ? <Badge className="border-amber-200 bg-amber-50 text-amber-700">Đang bỏ phiếu</Badge> : <Badge variant="success">Đã đóng</Badge>;

  return (
    <div className={`space-y-3 rounded-xl border p-4 ${open ? "border-amber-300 bg-amber-50/40" : closed(session) ? "border-emerald-200 bg-emerald-50/30" : "border-slate-200 bg-slate-50/50"}`}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-primary">{ROUND_TITLES[kind]}</h4>
        {status}
      </div>

      {session && !open && (
        <p className="text-sm text-slate-700">
          Đóng lúc {when(session.closedAt)} · <strong className="tabular-nums">{session.attendeeCount ?? cast}</strong> người đã bỏ phiếu ·{" "}
          <span className="text-emerald-700">{passed} đạt</span>
          {kind === "UNIT_RATING" && <> · <span className={failed ? "text-rose-600" : ""}>{failed} chưa đạt</span></>}
          {" "}/ {session.candidates.length} người được xét
        </p>
      )}

      {open && (
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            {/* tỷ lệ tính trên số người đã bỏ phiếu (không phải ai cũng bỏ phiếu) — chỉ hiện số đã bỏ phiếu */}
            <p className="text-sm text-slate-700">Đã bỏ phiếu: <strong className="tabular-nums text-slate-900">{cast}</strong> người</p>
            <p className="mt-1 text-xs text-slate-500">{session!.candidates.length} người được xét · kết thúc {when(session!.expiresAt)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-500">{left >= COUNTDOWN_SECONDS ? "Kết thúc lúc" : "Còn lại"}</p>
            <p className={`font-semibold tabular-nums text-slate-900 ${left >= COUNTDOWN_SECONDS ? "text-base" : "text-2xl"}`}>{timeLeftLabel(left, session?.expiresAt)}</p>
            {/* Trưởng khoa cũng là thành viên đơn vị: bỏ phiếu như mọi người */}
            <Button asChild size="sm" variant="outline" className="mt-2 bg-white"><Link to="/evaluation/unit-voting">Bỏ phiếu của tôi</Link></Button>
            {!readOnly && (
              <Button size="sm" variant="outline" className="mt-2 ml-2 border-red-200 bg-white text-red-700 hover:bg-red-50" loading={endNow.isPending}
                onClick={async () => {
                  if (await confirm({ title: "Kết thúc sớm vòng này?", destructive: false, confirmText: "Kết thúc & kiểm phiếu",
                    description: `Mới có ${cast} người bỏ phiếu. Kết quả tính trên ${cast} người đã bỏ phiếu${cast === 0 ? " — không ai bỏ phiếu thì không ai đạt" : ""}; vòng sau (nếu có) mở ngay, kết thúc theo lịch.` }))
                    endNow.mutate();
                }}>Kết thúc sớm</Button>
            )}
          </div>
        </div>
      )}

      {confirmDialog}
      {!session && query.isPending && <PageLoading text="Đang tải vòng bỏ phiếu…" />}
      {!session && query.isError && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-red-700">
          {getErrorMessage(query.error, "Không tải được vòng bỏ phiếu.")}
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Thử lại</Button>
        </div>
      )}
      {!session && !query.isPending && !query.isError && (
        <p className="text-sm text-slate-600">
          {waiting ?? (planned?.[0] ? `Tự mở lúc ${when(planned[0])}, kết thúc ${when(planned[1])}.` : "Chưa đặt giờ cho vòng này.")}
        </p>
      )}
    </div>
  );
}

/** Bằng tỷ lệ ở suất cuối (không bật vòng 3, hoặc vòng 3 vẫn bằng): Trưởng khoa chọn đủ số người, ghi lý do. */
function TiePick({ periodId, departmentId, tied, note, afterRound3, readOnly, onChanged }: {
  periodId: string; departmentId: string; tied: { evaluationId: string; fullName: string }[]; note?: string | null;
  afterRound3: boolean; readOnly?: boolean; onChanged: () => void;
}) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: () => meetingApi.pickTie(periodId, departmentId, chosen, reason.trim()),
    onSuccess: () => { toast.success("Đã chọn người lấy suất CSTĐCS."); onChanged(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không lưu được lựa chọn.")),
  });
  return (
    <div className="space-y-3">
      <p className="text-sm text-amber-800">
        {afterRound3 ? "Bầu lại ở vòng 3 vẫn bằng tỷ lệ." : "Bằng tỷ lệ ở suất cuối và không bật vòng 3."} <strong>Trưởng khoa chọn</strong> người lấy suất còn lại và ghi lý do.
        {note ? ` (${note})` : ""}
      </p>
      <ul className="space-y-1.5">
        {tied.map(t => (
          <li key={t.evaluationId}>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#21409A]" disabled={readOnly} checked={chosen.includes(t.evaluationId)}
                onChange={e => setChosen(c => e.target.checked ? [...c, t.evaluationId] : c.filter(x => x !== t.evaluationId))} />
              {t.fullName}
            </label>
          </li>
        ))}
      </ul>
      <div className="space-y-1.5">
        <Label htmlFor="tie-reason">Lý do chọn <span className="text-red-600">*</span></Label>
        <Textarea id="tie-reason" rows={2} value={reason} disabled={readOnly} onChange={e => setReason(e.target.value)}
          placeholder="VD: Thành tích nổi bật hơn trong năm học (đề tài NCKH cấp Trường)…" />
      </div>
      <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={readOnly || chosen.length === 0 || !reason.trim() || save.isPending}
        onClick={() => save.mutate()}>Xác nhận người lấy suất</Button>
    </div>
  );
}

/** Vòng 1 dưới 50% đồng ý: Trưởng khoa giữ nguyên hoặc hạ mức, luôn ghi lý do (đi ngược biểu quyết của đơn vị). */
function RerateDialog({ evaluation, vote, cast, onClose, onSaved }: {
  evaluation: PersonalEvaluationResponseDto; vote?: { agreeVotes?: number | null; disagreeVotes?: number | null; abstainVotes?: number | null; voteRatio?: number | string | null }; cast: number;
  onClose: () => void; onSaved: () => void;
}) {
  const [rating, setRating] = useState<AnnualEvaluationRating>(evaluation.unitRating ?? evaluation.selfRating);
  const [note, setNote] = useState(evaluation.unitRatingNote ?? "");
  const lowered = RATING_ORDER.indexOf(rating) >= 2;
  const save = useMutation({
    mutationFn: () => meetingApi.rerate(evaluation.id, rating, note.trim()),
    onSuccess: () => { toast.success("Đã lưu xếp loại."); onSaved(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không lưu được xếp loại.")),
  });
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Xếp loại lại · {evaluation.fullName}</DialogTitle></DialogHeader>
        <p className="text-sm text-slate-600">
          Tự xếp loại <strong>{RATING_LABELS[evaluation.selfRating]}</strong> — vòng 1 có {vote?.agreeVotes ?? 0}/{ballots(vote) || cast} phiếu đồng ý ({vote?.voteRatio ?? 0}%).
        </p>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Mức xếp loại</Label>
            <Select value={rating} onValueChange={v => setRating(v as AnnualEvaluationRating)}>
              <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>{RATING_ORDER.slice(RATING_ORDER.indexOf(evaluation.selfRating)).map(k => <SelectItem key={k} value={k}>{RATING_LABELS[k]}</SelectItem>)}</SelectContent>
            </Select>
            {lowered && <p className="text-xs text-amber-700">Mức này không đạt Lao động tiên tiến và không vào vòng bầu CSTĐCS.</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rerate-note">Lý do <span className="text-red-600">*</span></Label>
            <Textarea id="rerate-note" rows={3} value={note} onChange={e => setNote(e.target.value)}
              placeholder="VD: Giữ nguyên vì hoàn thành vượt khối lượng giảng dạy; hoặc hạ vì chưa hoàn thành nhiệm vụ NCKH…" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={save.isPending || !note.trim()} onClick={() => save.mutate()}>
            Lưu xếp loại
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
