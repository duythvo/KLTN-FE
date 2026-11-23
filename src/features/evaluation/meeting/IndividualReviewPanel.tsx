import { PageLoading } from "@/components/common/PageLoading";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Award, CheckCircle2, ClipboardList, FileDown, Info,  Lock, PlayCircle, QrCode, RotateCcw, StopCircle, TimerReset, Users } from "lucide-react";
import { Pagination } from "@/components/common/Pagination";
import { ProgressSteps, type ProgressStep } from "@/components/common/ProgressSteps";
import { VotingQrDialog } from "@/components/evaluation/VotingQrDialog";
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
import { meetingApi, mmss, ROUND_TITLES, useSecondsLeft, type CstdcsPreviewItem, type RoundKind } from "./api";

const DURATIONS = [5, 10, 15, 30, 60];
const PAGE_SIZE = 10;
const GOOD: AnnualEvaluationRating[] = ["HOAN_THANH_XUAT_SAC_NHIEM_VU", "HOAN_THANH_TOT_NHIEM_VU"];
/** Cao → thấp; xếp loại lại chỉ được giữ hoặc hạ so với mức tự đánh giá (PHASE-12 H7). */
const RATING_ORDER: AnnualEvaluationRating[] = ["HOAN_THANH_XUAT_SAC_NHIEM_VU", "HOAN_THANH_TOT_NHIEM_VU", "HOAN_THANH_NHIEM_VU", "KHONG_HOAN_THANH_NHIEM_VU"];
const closed = (s?: VoteSessionResponseDto | null) => !!s && s.status !== "OPENED" && s.status !== "CREATED";
const wantsCstdcs = (e: PersonalEvaluationResponseDto) => (e.registeredTitles ?? []).includes("TITLE_CSTDCS");

/**
 * "Họp & bình xét cá nhân" (sau khi chốt danh sách): vòng 1 biểu quyết xếp loại — đạt khi > 50% **số người dự họp** đồng ý (PHASE-10 S2-D2);
 * người không đạt được đơn vị xếp loại lại; người còn đủ điều kiện CSTĐCS sau họp (mức đơn vị chốt + điểm tháng thật) vào vòng 2
 * (> 50%, xếp theo tỷ lệ, tối đa 15% số người đạt LĐTT — CV 882 tr.5; bằng tỷ lệ ở suất cuối thì bầu lại — PHASE-12).
 * Họp trực tiếp bằng phiếu giấy: nhập tay kết quả (S2-D3). Số người dự họp ≥ 2/3 thành viên; ứng viên có mặt không tự bầu (mẫu số − 1).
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
  const r3 = useQuery(round("UNIT_CSTDCS_TIE"));
  const preview = useQuery({
    queryKey: ["unit-meeting", periodId, departmentId, "cstdcs-preview"],
    queryFn: () => meetingApi.cstdcsPreview(periodId, departmentId),
    enabled: ready && closed(r1.data),
  });
  const refresh = () => { void cache.invalidateQueries({ queryKey: ["unit-meeting", periodId, departmentId] }); onChanged(); };

  // Số người dự họp: nhập một lần cho cả buổi họp; vòng sau tự điền theo vòng trước (vẫn sửa được)
  const [attendeesInput, setAttendeesInput] = useState<string | null>(null);
  const known = r3.data?.attendeeCount ?? r2.data?.attendeeCount ?? r1.data?.attendeeCount;
  const attendees = attendeesInput ?? (known != null ? String(known) : "");

  // Danh sách bình xét = hồ sơ đã được trưởng đơn vị duyệt; hồ sơ chờ duyệt / bị trả về bị loại khi chốt danh sách
  const declared = evaluations.filter(e => e.status === "UNIT_APPROVED" || e.status === "UNIT_REVIEWED" || e.status === "FINAL_APPROVED");
  const notApproved = evaluations.filter(e => e.status === "SUBMITTED" || e.status === "PARTY_REVIEWED" || e.status === "RETURNED");
  const reviewDeadline = evaluations.find(e => e.reviewDeadline)?.reviewDeadline;
  const listFrozen = !reviewDeadline || new Date() >= new Date(reviewDeadline);
  const deadlineText = reviewDeadline ? new Date(reviewDeadline).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "";
  const vote1 = new Map((r1.data?.candidates ?? []).map(c => [c.evaluationId, c]));
  const vote2 = new Map((r2.data?.candidates ?? []).map(c => [c.evaluationId, c]));
  const needsRerate = (e: PersonalEvaluationResponseDto) => closed(r1.data) && vote1.get(e.id)?.isPassed === false;
  const failedV1 = declared.filter(needsRerate);
  const pending = failedV1.filter(e => !e.unitRating).length;
  // Vòng 2: chỉ người còn đủ điều kiện CSTĐCS sau họp (backend xét lại bằng engine CV 882)
  const previewItems: CstdcsPreviewItem[] = preview.data ?? [];
  const cstdcsReady = previewItems.filter(p => p.eligible).length;
  const elected = (r2.data?.candidates ?? []).filter(c => c.isPassed === true);
  const tied = closed(r2.data) ? (r2.data?.candidates ?? []).filter(c => c.isPassed == null) : [];
  const tieNeeded = tied.length > 0 || r3.data?.status === "OPENED";
  const ranked = [...(r2.data?.candidates ?? [])].sort((a, b) => Number(b.voteRatio ?? 0) - Number(a.voteRatio ?? 0));
  const ranks = new Map(ranked.map((c, i) => [c.evaluationId, i + 1]));
  const canFinish = closed(r1.data) && pending === 0 && !(cstdcsReady > 0 && !closed(r2.data)) && tied.length === 0;

  // ── các bước của buổi họp ──
  const steps: ProgressStep[] = [
    { key: "r1", label: "Vòng 1 · Xếp loại", at: closed(r1.data) ? r1.data?.closedAt : undefined },
    ...(failedV1.length > 0 ? [{ key: "rerate", label: `Xếp loại lại (${failedV1.length})` }] : []),
    { key: "r2", label: "Vòng 2 · CSTĐCS", at: closed(r2.data) ? r2.data?.closedAt : undefined },
    ...(tieNeeded ? [{ key: "tie", label: "Bầu lại" }] : []),
  ];
  const currentKey = !closed(r1.data) ? "r1" : pending > 0 ? "rerate"
    : preview.isPending || (cstdcsReady > 0 && !closed(r2.data)) ? "r2" : tieNeeded ? "tie" : "done";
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
  // Hoàn thành họp: chép chữ ký Trưởng đơn vị vào Mẫu 6 của người được bầu CSTĐCS (chưa có chữ ký → backend báo + chặn)
  const complete = useMutation({
    mutationFn: () => meetingApi.complete(periodId, departmentId),
    onSuccess: (msg) => { toast.success(msg); onDone(); },
    onError: (e) => toast.error(getErrorMessage(e, "Chưa hoàn thành được cuộc họp.")),
  });
  const roundProps = { readOnly, periodId, departmentId, attendees, onAttendees: setAttendeesInput, onChanged: refresh, confirm };

  return (
    <div className="space-y-6">
      {!listFrozen ? (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-[#21409A]">
          <Lock className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <strong className="block font-semibold">Danh sách bình xét chưa chốt</strong>
            <p className="mt-0.5 text-xs text-slate-700">
              Trưởng đơn vị còn duyệt / trả về hồ sơ đến {deadlineText}. Mở bỏ phiếu sau mốc này để danh sách không thay đổi trong lúc họp.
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

      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardContent className="space-y-4 p-4">
          {/* buổi họp: số người dự họp nhập một lần */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-primary">Họp bình xét cá nhân</h3>
              <p className="text-sm text-slate-500">{declared.length} người trong danh sách bình xét</p>
            </div>
            <div className="flex items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="meeting-attendees" className="text-xs">Số người dự họp (cả buổi) <span className="text-red-600">*</span></Label>
                <Input id="meeting-attendees" type="number" min={1} className="h-9 w-32 bg-white" value={attendees} disabled={readOnly}
                  onChange={e => setAttendeesInput(e.target.value)} placeholder="VD: 25" />
              </div>
              <RulesHint />
            </div>
          </div>

          <ProgressSteps steps={steps} current={current} className="overflow-x-auto border-t border-slate-100 pt-4"
            onSelect={i => setViewKey(steps[i].key)} canSelect={i => i <= current} selected={steps.findIndex(s => s.key === shownKey)} />

          {/* khung của bước đang xem */}
          <div className="border-t border-slate-100 pt-4">
            {shownKey === "r1" && (
              <RoundCard kind="UNIT_RATING" session={r1.data} query={r1} canCancel={!r2.data} {...roundProps}
                paperCandidates={declared.map(e => ({ evaluationId: e.id, fullName: e.fullName }))}
                blockedReason={!listFrozen ? `Mở sau khi chốt danh sách (${deadlineText}).`
                  : declared.length === 0 ? "Chưa có hồ sơ nào được duyệt." : undefined} />
            )}

            {shownKey === "rerate" && (
              <div className="space-y-2">
                <p className="text-sm text-slate-600">
                  Người chưa đạt vòng 1 được đơn vị xếp loại lại (chỉ giữ hoặc hạ so với mức tự đánh giá). Còn <strong>{pending}</strong> người chưa xếp loại lại.
                </p>
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {failedV1.map(e => (
                    <li key={e.id} className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900">{e.fullName} <span className="font-normal text-slate-500">· {vote1.get(e.id)?.voteRatio ?? 0}% đồng ý</span></p>
                        <p className="text-sm text-slate-500">
                          Tự xếp loại: {RATING_LABELS[e.selfRating]}{e.unitRating ? ` → Đơn vị: ${RATING_LABELS[e.unitRating]}` : ""}
                        </p>
                      </div>
                      {!readOnly && !r2.data && (
                        <Button size="sm" variant={e.unitRating ? "ghost" : "outline"} onClick={() => setRerating(e)}>
                          {e.unitRating ? "Sửa xếp loại" : "Xếp loại lại"}
                        </Button>
                      )}
                      {e.unitRating && <Badge variant="success" className="w-fit">Đã xếp loại</Badge>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {shownKey === "r2" && (
              <div className="space-y-4">
                {!r2.data && previewItems.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm text-slate-600">
                      Ứng viên CSTĐCS sau họp (theo mức xếp loại đơn vị chốt và điểm tháng thật). Chỉ người đủ điều kiện vào vòng bầu.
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
                <RoundCard kind="UNIT_CSTDCS" session={r2.data} query={r2} canCancel={!r3.data || r3.data.status !== "OPENED"} {...roundProps}
                  paperCandidates={previewItems.filter(p => p.eligible).map(p => ({ evaluationId: p.evaluationId, fullName: p.fullName }))}
                  blockedReason={!closed(r1.data) ? "Mở sau khi đóng vòng 1." : pending > 0 ? `Còn ${pending} người cần xếp loại lại.`
                    : preview.isPending ? "Đang xét lại điều kiện CSTĐCS…"
                    : cstdcsReady === 0 ? "Không có ai đủ điều kiện CSTĐCS — không cần vòng 2, bấm \"Hoàn thành & tiếp tục\"." : undefined} />
              </div>
            )}

            {shownKey === "tie" && (closed(r3.data) && tied.length > 0 ? (
              <TiePick periodId={periodId} departmentId={departmentId} readOnly={readOnly} note={r3.data?.note}
                tied={tied.map(c => ({ evaluationId: c.evaluationId!, fullName: c.nomineeName }))} onChanged={refresh} />
            ) : (
              <RoundCard kind="UNIT_CSTDCS_TIE" session={r3.data?.status === "OPENED" ? r3.data : null} query={r3} {...roundProps}
                paperCandidates={tied.map(c => ({ evaluationId: c.evaluationId!, fullName: c.nomineeName }))} />
            ))}

            {shownKey === "done" && (
              <p className="flex items-center gap-2 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />Đã họp xong: {declared.length - failedV1.length} người đạt vòng 1, {failedV1.length} người được xếp loại lại, {elected.length} CSTĐCS.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {closed(r2.data) && (
        <Card className="border border-emerald-200 bg-emerald-50/40 shadow-xs">
          <CardContent className="space-y-3 p-4">
            <SectionHeader icon={Award} title={`Kết quả bầu Chiến sĩ thi đua cơ sở (${elected.length} người đạt)`} />
            {r2.data?.note && <p className="text-sm text-slate-600">{r2.data.note}</p>}
            {tied.length > 0 && <p className="text-sm text-amber-800">Còn {tied.length} người bằng tỷ lệ ở suất cuối — {closed(r3.data) ? "chủ trì chọn" : "bầu lại"} ở bước "Bầu lại".</p>}
            <ol className="overflow-hidden rounded-lg border border-emerald-200 bg-white">
              {ranked.map((c, i) => (
                <li key={c.id}>
                  {i === elected.length && elected.length > 0 && (
                    <div className="flex items-center gap-2 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-500">
                      <span className="h-px flex-1 bg-slate-300" />Hết suất CSTĐCS<span className="h-px flex-1 bg-slate-300" />
                    </div>
                  )}
                  <div className={`flex items-center gap-3 border-t border-slate-100 px-3 py-2 first:border-t-0 ${c.isPassed ? "" : "text-slate-500"}`}>
                    <span className="w-6 text-right text-sm font-semibold tabular-nums">{i + 1}.</span>
                    <span className={`flex-1 text-sm ${c.isPassed ? "font-medium text-slate-900" : ""}`}>{c.nomineeName}</span>
                    <span className="text-sm tabular-nums">{c.agreeVotes ?? 0} phiếu · {c.voteRatio ?? 0}%</span>
                    {c.isPassed === true && <Badge variant="success">CSTĐCS</Badge>}
                    {c.isPassed == null && <Badge className="border-amber-200 bg-amber-50 text-amber-700">Bằng tỷ lệ – bầu lại</Badge>}
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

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
                      {r2.data && (
                        <TableCell className="text-center">
                          {v2?.agreeVotes != null ? (
                            <div className="space-y-1">
                              <div className="text-sm font-semibold tabular-nums">{v2.agreeVotes} phiếu · {v2.voteRatio}% · hạng {ranks.get(e.id)}</div>
                              {v2.isPassed === true && <Badge variant="success">CSTĐCS</Badge>}
                              {v2.isPassed == null && closed(r2.data) && <Badge className="border-amber-200 bg-amber-50 text-amber-700">Bằng tỷ lệ – bầu lại</Badge>}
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
        <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" onClick={() => complete.mutate()} disabled={!canFinish || readOnly || complete.isPending}>
          Hoàn thành & tiếp tục<ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      {rerating && <RerateDialog evaluation={rerating} onClose={() => setRerating(null)} onSaved={() => { setRerating(null); refresh(); }} />}
      {confirmDialog}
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
        Số người dự họp tối thiểu 2/3 thành viên đơn vị. Đạt khi phiếu đồng ý &gt; 50% số người dự họp (ứng viên có mặt không tự bầu: mẫu số trừ 1).
        Vòng 2 (CSTĐCS) xếp theo tỷ lệ, tối đa 15% số người đạt LĐTT; bằng tỷ lệ ở suất cuối thì bầu lại.
      </div>
    </details>
  );
}

function RoundCard({ kind, session, query, readOnly, periodId, departmentId, attendees, onAttendees, paperCandidates, blockedReason, canCancel = true, onChanged, confirm }: {
  kind: RoundKind;
  /** Trạng thái tải vòng: đang tải / lỗi thì KHÔNG hiện nút mở vòng (F5 giữa phiên từng hiện nhầm "chưa mở"). */
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  /** Chỉ huỷ được vòng gần nhất (vòng 1 khi chưa có vòng 2). */
  canCancel?: boolean;
  session?: VoteSessionResponseDto | null;
  readOnly?: boolean;
  periodId: string;
  departmentId: string;
  /** Số người dự họp của cả buổi (nhập ở đầu khung họp). */
  attendees: string;
  onAttendees: (v: string) => void;
  /** Người được xét ở vòng này (để nhập kết quả phiếu giấy). */
  paperCandidates: { evaluationId: string; fullName: string }[];
  blockedReason?: string;
  onChanged: () => void;
  confirm: ReturnType<typeof useConfirmDialog>[0];
}) {
  const [duration, setDuration] = useState(15);
  const [mode, setMode] = useState<"ELECTRONIC" | "PAPER">("ELECTRONIC");
  const [paperOpen, setPaperOpen] = useState(false);
  const attendeeCount = Number(attendees);
  // Giới hạn trên (số viên chức của đơn vị) do backend kiểm tra — người dự họp có thể nhiều hơn số người có hồ sơ
  const attendeesValid = Number.isInteger(attendeeCount) && attendeeCount >= 1;
  const open = session?.status === "OPENED";
  const left = useSecondsLeft(open ? session?.expiresAt : undefined);
  const fail = (fallback: string) => (e: unknown) => toast.error(getErrorMessage(e, fallback));
  const start = useMutation({ mutationFn: () => meetingApi.start(periodId, departmentId, kind, duration, attendeeCount),
    onSuccess: () => { toast.success("Đã mở bỏ phiếu."); onChanged(); }, onError: fail("Không mở được bỏ phiếu.") });
  const extend = useMutation({ mutationFn: () => meetingApi.extend(session!.id, 5),
    onSuccess: () => { toast.success("Đã gia hạn 5 phút."); onChanged(); }, onError: fail("Không gia hạn được.") });
  const updateAttendees = useMutation({ mutationFn: (n: number) => meetingApi.updateAttendees(session!.id, n),
    onSuccess: (_d, n) => { toast.success("Đã cập nhật số người dự họp."); onAttendees(String(n)); onChanged(); }, onError: fail("Không cập nhật được số người dự họp.") });
  const close = useMutation({ mutationFn: () => meetingApi.close(session!.id),
    onSuccess: () => { toast.success("Đã đóng hòm phiếu."); onChanged(); }, onError: fail("Không đóng được.") });
  const [cancelOpen, setCancelOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const cancel = useMutation({ mutationFn: () => meetingApi.cancel(session!.id, cancelReason.trim()),
    onSuccess: () => { toast.success("Đã huỷ vòng — có thể mở lại."); setCancelOpen(false); setCancelReason(""); onChanged(); },
    onError: fail("Không huỷ được vòng.") });
  // the server closes a timed-out round lazily; refetch once the countdown ends
  useEffect(() => {
    if (!open || left > 0) return;
    const t = setTimeout(onChanged, 1000);
    return () => clearTimeout(t);
  }, [open, left]); // eslint-disable-line react-hooks/exhaustive-deps

  const cast = session?.totalParticipatedVoters ?? 0;
  const att = session?.attendeeCount ?? session?.totalEligibleVoters ?? 0;
  const passed = (session?.candidates ?? []).filter(c => c.isPassed === true).length;
  const failed = (session?.candidates ?? []).filter(c => c.isPassed === false).length;
  const status = !session ? <Badge variant="secondary">Chưa mở</Badge> : open ? <Badge className="border-amber-200 bg-amber-50 text-amber-700">Đang bỏ phiếu</Badge> : <Badge variant="success">Đã đóng</Badge>;

  return (
    <div className={`space-y-3 rounded-xl border p-4 ${open ? "border-amber-300 bg-amber-50/40" : closed(session) ? "border-emerald-200 bg-emerald-50/30" : "border-slate-200 bg-slate-50/50"}`}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-primary">{ROUND_TITLES[kind]}</h4>
        {status}
      </div>

      {/* đã đóng: tóm tắt kết quả */}
      {session && !open && (
        <p className="text-sm text-slate-700">
          {session.mode === "PAPER" ? "Phiếu giấy" : `Đã bỏ phiếu ${cast}/${att}`} · Dự họp <strong className="tabular-nums">{session.attendeeCount ?? "—"}</strong> ·
          {" "}<span className="text-emerald-700">{passed} đạt</span>
          {kind === "UNIT_RATING" && <> · <span className={failed ? "text-rose-600" : ""}>{failed} chưa đạt</span></>}
          {" "}/ {session.candidates.length} người được xét
        </p>
      )}

      {/* đang bỏ phiếu: tiến độ + đồng hồ lớn */}
      {open && (
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-slate-700">{session!.mode === "PAPER" ? "Phiếu giấy" : "Đã bỏ phiếu"}</span>
              <span className="font-semibold tabular-nums text-slate-900">{cast}/{att} người dự họp</span>
            </div>
            <div className="h-3 rounded-full bg-white ring-1 ring-amber-200" role="progressbar" aria-label="Đã bỏ phiếu" aria-valuenow={att ? Math.round((cast / att) * 100) : 0} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-3 rounded-full bg-amber-500" style={{ width: `${att ? Math.min(100, (cast / att) * 100) : 0}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-500">{session!.candidates.length} người được xét</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-500">Còn lại</p>
            <p className="text-3xl font-semibold tabular-nums text-slate-900">{mmss(left)}</p>
          </div>
        </div>
      )}

      {!session && query.isPending && <PageLoading text="Đang tải vòng bỏ phiếu…" />}
      {!session && query.isError && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-red-700">
          {getErrorMessage(query.error, "Không tải được vòng bỏ phiếu.")}
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Thử lại</Button>
        </div>
      )}

      {/* chưa mở: chọn hình thức rồi mở */}
      {!readOnly && !session && !query.isPending && !query.isError && (blockedReason ? <p className="text-sm text-slate-500">{blockedReason}</p> : (
        <div className="space-y-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5" role="radiogroup" aria-label="Hình thức bỏ phiếu">
            {(["ELECTRONIC", "PAPER"] as const).map(m => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${mode === m ? "bg-[#21409A] text-white" : "text-slate-600 hover:bg-slate-50"}`}>
                {m === "ELECTRONIC" ? "Bỏ phiếu điện tử" : "Phiếu giấy"}
              </button>
            ))}
          </div>
          {!attendeesValid && <p className="text-sm text-amber-700">Nhập số người dự họp ở đầu khung trước khi mở vòng.</p>}
          {mode === "ELECTRONIC" ? (
            <div className="flex flex-wrap items-center gap-2">
              <Select value={String(duration)} onValueChange={v => setDuration(Number(v))}>
                <SelectTrigger className="w-28 bg-white" aria-label="Thời lượng"><SelectValue /></SelectTrigger>
                <SelectContent>{DURATIONS.map(m => <SelectItem key={m} value={String(m)}>{m} phút</SelectItem>)}</SelectContent>
              </Select>
              <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={!attendeesValid} loading={start.isPending} onClick={() => start.mutate()}>
                {!start.isPending && <PlayCircle className="h-4 w-4" />}Mở bỏ phiếu với {attendeesValid ? attendeeCount : "…"} người dự họp
              </Button>
            </div>
          ) : (
            <Button variant="outline" className="bg-white" disabled={!attendeesValid || paperCandidates.length === 0} onClick={() => setPaperOpen(true)}>
              <ClipboardList className="h-4 w-4" />Nhập kết quả phiếu giấy ({paperCandidates.length} người)
            </Button>
          )}
        </div>
      ))}

      {!readOnly && open && (
        <div className="flex flex-wrap gap-2">
          {session!.mode !== "PAPER" && (
            <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" onClick={() => setQrOpen(true)}>
              <QrCode className="h-4 w-4" />Chiếu mã QR
            </Button>
          )}
          {/* người điều hành cũng bỏ phiếu: mở phòng (kèm mã của vòng) ở tab mới, màn hình chiếu QR giữ nguyên */}
          {session!.mode !== "PAPER" && session!.joinCode && (
            <Button variant="outline" className="bg-white" asChild>
              <a href={`/evaluation/unit-voting?code=${encodeURIComponent(session!.joinCode)}`} target="_blank" rel="noopener noreferrer">
                Bỏ phiếu của tôi
              </a>
            </Button>
          )}
          <Button variant="outline" className="border-red-200 bg-white text-red-700 hover:bg-red-50" disabled={close.isPending}
            onClick={async () => {
              if (await confirm({ title: "Đóng hòm phiếu?", description: cast < att
                  ? `Mới có ${cast}/${att} phiếu. Người chưa bỏ phiếu không tính vào biểu quyết: kết quả tính trên ${cast} người đã bỏ phiếu (cần ít nhất 2/3 thành viên đơn vị).`
                  : `${cast}/${att} người dự họp đã bỏ phiếu. Sau khi đóng sẽ kiểm phiếu ngay.`, confirmText: "Đóng hòm phiếu" }))
                close.mutate();
            }}>
            <StopCircle className="h-4 w-4" />Đóng hòm phiếu
          </Button>
          <Button variant="ghost" disabled={extend.isPending} onClick={() => extend.mutate()}><TimerReset className="h-4 w-4" />Gia hạn 5 phút</Button>
          <Button variant="ghost" loading={updateAttendees.isPending}
            onClick={() => {
              const v = window.prompt("Số người dự họp", String(session!.attendeeCount ?? ""));
              const n = Number(v);
              if (v != null && Number.isInteger(n) && n >= 1) updateAttendees.mutate(n);
            }}>
            <Users className="h-4 w-4" />Sửa số người dự họp
          </Button>
        </div>
      )}
      {!readOnly && session && canCancel && (
        <Button variant="ghost" size="sm" className="text-slate-500 hover:text-red-700" onClick={() => setCancelOpen(true)}>
          <RotateCcw className="h-4 w-4" />Huỷ vòng để làm lại
        </Button>
      )}
      {qrOpen && session && (
        <VotingQrDialog open onOpenChange={setQrOpen} periodId={periodId} departmentId={departmentId} joinCode={session.joinCode}
          periodName={ROUND_TITLES[kind]} attendeeCount={session.attendeeCount ?? undefined} />
      )}
      {cancelOpen && (
        <Dialog open onOpenChange={o => !o && setCancelOpen(false)}>
          <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
            <DialogHeader><DialogTitle>Huỷ {ROUND_TITLES[kind]}?</DialogTitle></DialogHeader>
            <p className="text-sm text-slate-600">
              Kết quả của vòng này bị huỷ để làm lại{kind === "UNIT_RATING" ? " — các mức xếp loại đơn vị đã chốt (kể cả đã xếp loại lại) sẽ bị xoá" : ""}.
            </p>
            <Textarea rows={3} placeholder="Lý do huỷ (bắt buộc)" value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
            <DialogFooter>
              <Button variant="outline" onClick={() => setCancelOpen(false)}>Đóng</Button>
              <Button variant="destructive" disabled={!cancelReason.trim()} loading={cancel.isPending} onClick={() => cancel.mutate()}>Huỷ vòng</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {paperOpen && (
        <PaperDialog kind={kind} periodId={periodId} departmentId={departmentId} attendeeCount={attendeeCount} candidates={paperCandidates}
          onClose={() => setPaperOpen(false)} onSaved={() => { setPaperOpen(false); onChanged(); }} />
      )}
    </div>
  );
}

/** Họp trực tiếp bằng phiếu giấy (S2-D3): nhập số phiếu đồng ý của từng người; ứng viên có mặt không tự bầu (tối đa số dự họp − 1). */
/** Đã bầu lại 1 lần mà vẫn bằng tỷ lệ ở suất cuối: chủ trì chọn đủ số người (lý do ghi vào biên bản). */
function TiePick({ periodId, departmentId, tied, note, readOnly, onChanged }: {
  periodId: string; departmentId: string; tied: { evaluationId: string; fullName: string }[]; note?: string | null;
  readOnly?: boolean; onChanged: () => void;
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
        Đã bầu lại 1 lần mà vẫn bằng tỷ lệ — không bầu lại nữa. <strong>Chủ trì chọn</strong> người lấy suất còn lại và ghi lý do (đưa vào biên bản).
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

function PaperDialog({ kind, periodId, departmentId, attendeeCount, candidates, onClose, onSaved }: {
  kind: RoundKind; periodId: string; departmentId: string; attendeeCount: number;
  candidates: { evaluationId: string; fullName: string }[]; onClose: () => void; onSaved: () => void;
}) {
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [absent, setAbsent] = useState<Record<string, boolean>>({});
  const max = (id: string) => (absent[id] ? attendeeCount : attendeeCount - 1);
  const parsed = Object.fromEntries(candidates.map(c => [c.evaluationId, Number(votes[c.evaluationId])]));
  const valid = candidates.every(c => votes[c.evaluationId] !== undefined && votes[c.evaluationId] !== ""
    && Number.isInteger(parsed[c.evaluationId]) && parsed[c.evaluationId] >= 0 && parsed[c.evaluationId] <= max(c.evaluationId));
  const save = useMutation({
    mutationFn: () => meetingApi.recordPaper(periodId, departmentId, kind, attendeeCount, parsed,
      candidates.filter(c => !absent[c.evaluationId]).map(c => c.evaluationId)),
    onSuccess: () => { toast.success("Đã ghi kết quả phiếu giấy."); onSaved(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không ghi được kết quả.")),
  });
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Nhập kết quả phiếu giấy · {ROUND_TITLES[kind]}</DialogTitle></DialogHeader>
        <p className="text-sm text-slate-600">
          Số người dự họp: <strong>{attendeeCount}</strong>. Nhập số phiếu <strong>đồng ý</strong> của từng người. Ứng viên có mặt không tự bầu
          (tối đa {attendeeCount - 1}); bỏ chọn "Có mặt" nếu ứng viên vắng.
        </p>
        {/* thường gần như đồng thuận: điền sẵn tối đa rồi chỉ sửa vài người */}
        <Button type="button" size="sm" variant="outline" className="w-fit"
          onClick={() => setVotes(Object.fromEntries(candidates.map(c => [c.evaluationId, String(max(c.evaluationId))])))}>
          Tất cả đồng ý
        </Button>
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {candidates.map(c => (
            <div key={c.evaluationId} className="flex items-center justify-between gap-3">
              <Label htmlFor={`paper-${c.evaluationId}`} className="flex-1 text-sm font-normal">{c.fullName}</Label>
              <label className="flex items-center gap-1 text-xs text-slate-600">
                <input type="checkbox" className="h-4 w-4 accent-[#21409A]" checked={!absent[c.evaluationId]}
                  onChange={e => {
                    const present = e.target.checked;
                    setVotes(v => v[c.evaluationId] === String(max(c.evaluationId))
                      ? { ...v, [c.evaluationId]: String(present ? attendeeCount - 1 : attendeeCount) } : v);
                    setAbsent(a => ({ ...a, [c.evaluationId]: !present }));
                  }} />
                Có mặt
              </label>
              <Input id={`paper-${c.evaluationId}`} type="number" min={0} max={max(c.evaluationId)} className="h-9 w-24"
                value={votes[c.evaluationId] ?? ""} onChange={e => setVotes(v => ({ ...v, [c.evaluationId]: e.target.value }))} />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={!valid} loading={save.isPending} onClick={() => save.mutate()}>
            Ghi kết quả
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
              <SelectContent>{RATING_ORDER.slice(RATING_ORDER.indexOf(evaluation.selfRating)).map(k => <SelectItem key={k} value={k}>{RATING_LABELS[k]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rerate-note">Ghi chú lý do{noteRequired && <span className="text-red-600"> *</span>}</Label>
            <Textarea id="rerate-note" rows={3} value={note} onChange={e => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={save.isPending || (noteRequired && !note.trim())} onClick={() => save.mutate()}>
            Lưu xếp loại
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
