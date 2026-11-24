import { StatKpiCard } from "@/features/dashboard/components/StatKpiCard";
import { ActivePeriodLabel } from "@/components/evaluation/ActivePeriodLabel";
import { PageHeader } from "@/components/common/PageHeader";
import { ProgressSteps, type ProgressStep } from "@/components/common/ProgressSteps";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { evaluationApi, type SchoolUnitProgress } from "@/features/evaluation/api";
import { SchoolDossierReview } from "@/components/evaluation/SchoolDossierReview";
import { SchoolVotePanel } from "@/components/evaluation/SchoolVotePanel";
import type { CouncilAppraisalSummaryDto, DepartmentAppraisalItemDto, PeriodResponseDto } from "@/services/evaluation.types";
import { AlertTriangle, ArrowRight, Award, Building2, CheckCircle2, Clock3, Eye, FileSignature, ListChecks, RefreshCw, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { hasRole, ROLES } from "@/lib/roleUtils";
import { SIMPLE_SCHOOL } from "@/features/evaluation/schoolMode";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";

type UnitState = "PENDING" | "APPROVED" | "RETURNED" | "NOT_SUBMITTED";
interface UnitRow {
  departmentId: string;
  departmentName: string;
  state: UnitState;
  dept?: DepartmentAppraisalItemDto;
  progress?: SchoolUnitProgress;
}

const STATE_FILTERS: { key: UnitState | "ALL"; label: string }[] = [
  { key: "PENDING", label: "Chờ thẩm định" },
  { key: "APPROVED", label: "Đã thông qua" },
  { key: "RETURNED", label: "Trả về" },
  { key: "NOT_SUBMITTED", label: "Chưa nộp" },
  { key: "ALL", label: "Tất cả" },
];
const STATE_ORDER: Record<UnitState, number> = { PENDING: 0, RETURNED: 1, APPROVED: 2, NOT_SUBMITTED: 3 };

/** Trạng thái thẩm định của đơn vị: hồ sơ trả về quay lại nháp ở khoa nên nhận biết qua kết luận gần nhất của Nhà trường. */
function stateOf(dept?: DepartmentAppraisalItemDto, progress?: SchoolUnitProgress): UnitState {
  const status = dept?.status ?? progress?.status ?? null;
  if (status === "SUBMITTED" || status === "PENDING_COUNCIL_EXCEPTION") return "PENDING";
  if (status === "COUNCIL_APPROVED") return "APPROVED";
  if (dept?.councilReview?.reviewStatus === "RETURNED") return "RETURNED";
  return "NOT_SUBMITTED";
}

export default function CouncilAppraisalDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isChair = hasRole(user, ROLES.CHU_TICH_HD_TRUONG);

  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [summary, setSummary] = useState<CouncilAppraisalSummaryDto | null>(null);
  const [progress, setProgress] = useState<SchoolUnitProgress[]>([]);
  const [flow, setFlow] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [inspectDept, setInspectDept] = useState<DepartmentAppraisalItemDto | null>(null);
  const [filter, setFilter] = useState<UnitState | "ALL">("PENDING");
  const [viewStep, setViewStep] = useState<number | null>(null);
  const [rejectDept, setRejectDept] = useState<DepartmentAppraisalItemDto | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, confirmDialog] = useConfirmDialog();

  useEffect(() => {
    async function loadPeriods() {
      try {
        const periodList = await evaluationApi.getPeriods();
        setPeriods(periodList);
        const active = periodList.find((p) => p.status === "OPEN");
        if (active) setSelectedPeriodId(active.id);
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.evaluationPeriodsLoadFailed));
      }
    }
    loadPeriods();
  }, []);

  const loadData = async (periodId: string) => {
    setLoading(true);
    try {
      const [s, p, f] = await Promise.all([
        evaluationApi.getCouncilAppraisalSummary(periodId),
        evaluationApi.getSchoolReviewProgress(periodId).catch(() => [] as SchoolUnitProgress[]),
        evaluationApi.getWorkflowProgress(periodId).catch(() => ({} as Record<string, boolean>)),
      ]);
      setSummary(s);
      setProgress(p);
      setFlow(f);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.appraisalBoardLoadFailed));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPeriodId) void loadData(selectedPeriodId);
  }, [selectedPeriodId]);

  // ── đơn vị: hồ sơ đã có (summary) + đơn vị chưa nộp (progress) ──
  const progressOf = new Map(progress.map((p) => [p.departmentId, p]));
  const rows: UnitRow[] = [
    ...(summary?.departments ?? []).map((d) => ({
      departmentId: d.departmentId, departmentName: d.departmentName, dept: d, progress: progressOf.get(d.departmentId),
      state: stateOf(d, progressOf.get(d.departmentId)),
    })),
    ...progress.filter((p) => !(summary?.departments ?? []).some((d) => d.departmentId === p.departmentId))
      .map((p) => ({ departmentId: p.departmentId, departmentName: p.departmentName, progress: p, state: stateOf(undefined, p) })),
  ].sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || a.departmentName.localeCompare(b.departmentName));
  const count = (s: UnitState | "ALL") => (s === "ALL" ? rows.length : rows.filter((r) => r.state === s).length);
  const pending = rows.filter((r) => r.state === "PENDING");
  const approved = rows.filter((r) => r.state === "APPROVED");
  const notSubmitted = rows.filter((r) => r.state === "NOT_SUBMITTED" || r.state === "RETURNED");
  const shown = rows.filter((r) => filter === "ALL" || r.state === filter);

  // ── các bước của giai đoạn cấp trường ──
  const voteDone = !!flow.task_4_2;
  const decided = !!flow.task_5_1;
  const steps: ProgressStep[] = SIMPLE_SCHOOL ? [
    { key: "appraise", label: `Duyệt hồ sơ khoa (${approved.length}/${approved.length + pending.length})` },
    { key: "issue", label: "Ban hành quyết định" },
  ] : [
    { key: "appraise", label: `Thẩm định hồ sơ khoa (${approved.length}/${approved.length + pending.length})` },
    { key: "vote", label: "Họp Hội đồng trường" },
    { key: "issue", label: "Chốt danh sách & ban hành QĐ" },
  ];
  const issueIdx = steps.length - 1;
  const current = decided ? steps.length : pending.length > 0 || approved.length === 0 ? 0 : !SIMPLE_SCHOOL && !voteDone ? 1 : issueIdx;
  const shownStep = viewStep ?? Math.min(current, issueIdx);

  const approve = async (d: DepartmentAppraisalItemDto) => {
    if (!(await confirm({ title: `Duyệt hồ sơ ${d.departmentName}?`, description: "Giữ nguyên kết quả đơn vị đề nghị. Sau khi duyệt, đơn vị không sửa được hồ sơ.", confirmText: "Duyệt", destructive: false }))) return;
    setBusy(true);
    try { await evaluationApi.concludeSchoolReview(d.dossierId, true, ""); toast.success(`Đã duyệt hồ sơ ${d.departmentName}.`); void loadData(selectedPeriodId); }
    catch (e) { toast.error(getErrorMessage(e, "Không duyệt được.")); } finally { setBusy(false); }
  };
  const reject = async () => {
    if (!rejectDept || !rejectReason.trim()) return;
    setBusy(true);
    try {
      await evaluationApi.concludeSchoolReview(rejectDept.dossierId, false, rejectReason.trim());
      toast.success(`Đã trả hồ sơ ${rejectDept.departmentName} về đơn vị.`);
      setRejectDept(null); setRejectReason(""); void loadData(selectedPeriodId);
    } catch (e) { toast.error(getErrorMessage(e, "Không trả về được.")); } finally { setBusy(false); }
  };
  const firstPending = pending[0];

  const todo: { text: string; action?: { label: string; run: () => void } }[] = SIMPLE_SCHOOL ? (
    current === 0 ? [
      { text: pending.length > 0 ? `${pending.length} khoa chờ duyệt: ${pending.slice(0, 4).map((r) => r.departmentName).join(", ")}${pending.length > 4 ? "…" : ""}.` : "Chưa có khoa nào nộp hồ sơ lên trường. Chờ các khoa ký nộp." },
      ...(notSubmitted.length > 0 ? [{ text: `${notSubmitted.length} khoa chưa nộp hoặc đang sửa hồ sơ bị trả về.` }] : []),
    ] : current === 1 ? [{ text: "Mọi hồ sơ đã nộp đều đã duyệt. Nhập số quyết định để ban hành và kết thúc đợt.", action: { label: "Ban hành quyết định", run: () => navigate("/council/decision-issuance") } }]
      : [{ text: "Đã ban hành quyết định. Đợt thi đua đã kết thúc.", action: { label: "Xem quyết định", run: () => navigate("/council/decision-issuance") } }]
  ) : current === 0 ? [
      ...(pending.length > 0 ? [{
        text: `${pending.length} khoa chờ thẩm định: ${pending.slice(0, 4).map((r) => r.departmentName).join(", ")}${pending.length > 4 ? "…" : ""}.`,
        action: firstPending?.dept ? { label: `Thẩm định ${firstPending.departmentName}`, run: () => setInspectDept(firstPending.dept!) } : undefined,
      }] : [{ text: "Chưa có khoa nào nộp hồ sơ lên trường. Chờ các khoa ký nộp." }]),
      ...(notSubmitted.length > 0 ? [{ text: `${notSubmitted.length} khoa chưa nộp hoặc đang sửa hồ sơ bị trả về (chỉ theo dõi, không cần làm gì).` }] : []),
      { text: "Họp Hội đồng trường mở khi mọi hồ sơ đã nộp đều có kết luận (Thông qua hoặc Trả về)." },
    ]
      : current === 1 ? [{ text: "Mọi hồ sơ đã có kết luận. Tổ chức họp Hội đồng trường xét CSTĐCS nhóm B (nếu còn suất).", action: { label: "Đến họp Hội đồng", run: () => setViewStep(1) } }]
        : current === 2 ? [{
          text: isChair ? "Đã họp xong. Kiểm tra danh sách chốt rồi ký ban hành quyết định." : "Đã họp xong. TC-HC chuẩn bị số quyết định; Chủ tịch Hội đồng ký ban hành.",
          action: { label: isChair ? "Ký & ban hành quyết định" : "Xem danh sách chốt", run: () => navigate("/council/decision-issuance") },
        }]
          : [{ text: "Đã ban hành quyết định công nhận. Giai đoạn cấp trường hoàn tất.", action: { label: "Xem quyết định", run: () => navigate("/council/decision-issuance") } }];

  return (
    <div className="space-y-6 pb-12">
      <PageHeader title="Thẩm định hồ sơ thi đua" breadcrumbs={[{ label: "Thẩm định hồ sơ thi đua" }]} actions={
        <div className="flex items-center gap-3">
          <ActivePeriodLabel period={periods.find((p) => p.id === selectedPeriodId)} />
          <Button variant="outline" size="icon" onClick={() => selectedPeriodId && void loadData(selectedPeriodId)} disabled={loading} title="Tải lại dữ liệu">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      } />

      {/* các bước + việc cần làm ngay */}
      <Card className="border-slate-200 shadow-xs">
        <CardContent className="space-y-4 p-4">
          <ProgressSteps steps={steps} current={current} selected={shownStep} onSelect={setViewStep} className="overflow-x-auto" />
          <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-3">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary"><ListChecks className="h-4 w-4" />Việc cần làm ngay</p>
            <ul className="space-y-2">
              {todo.map((t) => (
                <li key={t.text} className="flex flex-col gap-2 text-sm text-slate-700 sm:flex-row sm:items-center sm:justify-between">
                  <span>• {t.text}</span>
                  {t.action && (
                    <Button size="sm" className="shrink-0 gap-1.5 bg-[#21409A] text-white hover:bg-[#1b347d]" onClick={t.action.run}>
                      {t.action.label}<ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatKpiCard compact title="Đơn vị đã nộp hồ sơ" value={`${summary.totalDossiersSubmitted} / ${rows.length || summary.totalDepartments}`}
            icon={Building2} colorTheme="blue"
            share={rows.length ? summary.totalDossiersSubmitted / rows.length : undefined} shareLabel="đơn vị" />
          {!SIMPLE_SCHOOL && <>
          <StatKpiCard compact title="Tổng LĐTT toàn trường" value={summary.totalEligibleLdttAllSchool} unit="người" icon={Users} colorTheme="emerald" />
          <StatKpiCard compact title="Trần CSTĐCS (20%)" value={summary.schoolCstdcsCeiling} unit="người tối đa" icon={Award} colorTheme="amber" />
          <StatKpiCard compact title="CSTĐCS đề xuất" value={summary.totalCstdcsNominatedAllSchool} unit="ứng viên" icon={AlertTriangle}
            colorTheme="cyan" alert={summary.isSchoolCeilingExceeded}
            subtitle={summary.isSchoolCeilingExceeded ? `Vượt trần ${summary.totalCstdcsNominatedAllSchool - summary.schoolCstdcsCeiling} người` : "Trong hạn mức trần 20%"} />
          </>}
        </div>
      )}

      {!SIMPLE_SCHOOL && summary?.isSchoolCeilingExceeded && (
        <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900 shadow-xs">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <p className="text-sm">
            Toàn trường đề xuất <strong>{summary.totalCstdcsNominatedAllSchool}</strong> CSTĐCS, vượt trần <strong>{summary.schoolCstdcsCeiling}</strong> người
            ({summary.totalEligibleLdttAllSchool} LĐTT × 20%). Hội đồng rà soát các đơn vị vượt trần trước khi ban hành quyết định.
          </p>
        </div>
      )}

      {/* ── Bước 1: thẩm định hồ sơ từng khoa ── */}
      {shownStep === 0 && (
        <Card className="border-slate-200 shadow-xs">
          <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-3 md:flex-row md:items-center md:justify-between">
            <CardTitle className="text-base font-semibold">Hồ sơ các khoa</CardTitle>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc đơn vị">
              {STATE_FILTERS.map((f) => (
                <Button key={f.key} size="sm" variant={filter === f.key ? "default" : "outline"} aria-pressed={filter === f.key}
                  className={filter === f.key ? "bg-[#21409A] text-white hover:bg-[#1b347d]" : "text-slate-700"} onClick={() => setFilter(f.key)}>
                  {f.label} <span className="tabular-nums opacity-80">{count(f.key)}</span>
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader className="bg-slate-50 text-sm">
                <TableRow>
                  <TableHead>Đơn vị</TableHead>
                  <TableHead className="text-center">LĐTT</TableHead>
                  <TableHead className="text-center">CSTĐCS (ĐX / chỉ tiêu)</TableHead>
                  {!SIMPLE_SCHOOL && <TableHead>Tiến độ thẩm định</TableHead>}
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.length === 0 && (
                  <TableRow><TableCell colSpan={SIMPLE_SCHOOL ? 5 : 6} className="py-8 text-center text-sm text-slate-500">Không có đơn vị nào trong mục này.</TableCell></TableRow>
                )}
                {shown.map((r) => {
                  const d = r.dept;
                  const p = r.progress;
                  const submitted = r.state === "PENDING" || r.state === "APPROVED";
                  const started = !!p && (p.withComment > 0 || p.groupAReviewed > 0 || p.collectiveDone);
                  return (
                    <TableRow key={r.departmentId} className={d?.isCeilingExceeded && submitted ? "bg-red-50/60" : undefined}>
                      <TableCell>
                        <div className="font-medium text-slate-900">{r.departmentName}</div>
                        {d && submitted && <div className="text-xs text-slate-500">Tờ trình {d.proposalNumber || "—"} · {d.nominations.length} đề xuất</div>}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">{submitted ? d?.totalEligibleLdtt ?? "—" : "—"}</TableCell>
                      <TableCell className="text-center">
                        {submitted && d ? (
                          <div>
                            <span className={`tabular-nums ${d.isCeilingExceeded ? "font-semibold text-red-700" : "text-slate-800"}`}>{d.cstdcsNominatedCount} / {d.cstdcsQuota}</span>
                            {d.isCeilingExceeded && <div className="text-xs text-red-700">Vượt {d.cstdcsNominatedCount - d.cstdcsQuota}{d.hasExceptionExplanation ? " · có giải trình" : ""}</div>}
                          </div>
                        ) : "—"}
                      </TableCell>
                      {!SIMPLE_SCHOOL && <TableCell>
                        {submitted && p ? (
                          <div className="space-y-0.5 text-xs text-slate-600">
                            <div>Mục IV: <span className={p.withComment === p.people ? "text-emerald-700" : "font-medium text-slate-900"}>{p.withComment}/{p.people}</span></div>
                            {p.groupA > 0 && <div>Hồ sơ CSTĐCS đã xem: <span className={p.groupAReviewed === p.groupA ? "text-emerald-700" : "font-medium text-slate-900"}>{p.groupAReviewed}/{p.groupA}</span></div>}
                            <div>Tập thể: {p.collectiveDone ? <span className="text-emerald-700">đã chấm</span> : <span className="font-medium text-slate-900">chưa chấm</span>}</div>
                          </div>
                        ) : <span className="text-xs text-slate-400">—</span>}
                      </TableCell>}
                      <TableCell>
                        {r.state === "APPROVED" ? <Badge variant="success" className="gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Đã thông qua</Badge>
                          : r.state === "PENDING" ? <Badge className="gap-1 border-amber-200 bg-amber-50 text-amber-700"><Clock3 className="h-3.5 w-3.5" />{d?.status === "PENDING_COUNCIL_EXCEPTION" ? "Chờ xét đặc cách" : "Chờ thẩm định"}</Badge>
                            : r.state === "RETURNED" ? <Badge variant="destructive">Trả về, chờ khoa nộp lại</Badge>
                              : <Badge variant="outline">Chưa nộp</Badge>}
                      </TableCell>
                      <TableCell className="text-right">
                        {SIMPLE_SCHOOL ? (d && r.state === "PENDING" && !decided && (
                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="outline" disabled={busy} className="text-red-700" onClick={() => { setRejectDept(d); setRejectReason(""); }}>Không duyệt</Button>
                            <Button size="sm" disabled={busy} className="gap-1.5 bg-[#21409A] text-white hover:bg-[#1b347d]" onClick={() => void approve(d)}>
                              <CheckCircle2 className="h-4 w-4" />Duyệt
                            </Button>
                          </div>
                        )) : d && submitted && (
                          <Button size="sm" variant={r.state === "PENDING" ? "default" : "outline"} onClick={() => setInspectDept(d)}
                            className={r.state === "PENDING" ? "gap-1.5 bg-[#21409A] text-white hover:bg-[#1b347d]" : "gap-1.5"}>
                            {r.state === "PENDING" ? <>{started ? "Tiếp tục" : "Bắt đầu"} thẩm định<ArrowRight className="h-4 w-4" /></> : <><Eye className="h-4 w-4" />Xem lại</>}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* ── Bước 2: họp Hội đồng trường ── */}
      {!SIMPLE_SCHOOL && shownStep === 1 && <SchoolVotePanel periodId={selectedPeriodId} />}

      {/* ── Bước 3: chốt danh sách & ban hành ── */}
      {shownStep === issueIdx && (
        <Card className="border-slate-200 shadow-xs">
          <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#21409A]"><FileSignature className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-slate-900">{decided ? "Đã ban hành quyết định công nhận" : "Chốt danh sách & ban hành quyết định"}</p>
              <p className="text-sm text-slate-600">
                {decided ? "Kết quả đã gửi tới các cá nhân và đơn vị."
                  : SIMPLE_SCHOOL ? (current < issueIdx ? "Mở sau khi mọi hồ sơ đã nộp đều được duyệt. Có thể xem trước danh sách dự kiến." : "Nhập số quyết định và người ký để ban hành, kết thúc đợt.")
                  : current < 2 ? "Mở sau khi thẩm định xong mọi hồ sơ và họp Hội đồng trường. Có thể xem trước danh sách dự kiến."
                    : isChair ? "Kiểm tra danh sách LĐTT, CSTĐCS, tập thể rồi ký ban hành bằng chữ ký trong Profile."
                      : "TC-HC chuẩn bị số quyết định và kiểm tra dự thảo; chỉ Chủ tịch Hội đồng trường ký ban hành."}
              </p>
            </div>
            <Button onClick={() => navigate("/council/decision-issuance")} className="shrink-0 gap-1.5 bg-[#21409A] text-white hover:bg-[#1b347d]">
              {decided ? "Xem quyết định" : SIMPLE_SCHOOL ? (current === issueIdx ? "Ban hành quyết định" : "Xem danh sách dự kiến") : isChair && current === 2 ? "Ký & ban hành quyết định" : "Xem danh sách chốt"}<ArrowRight className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Không duyệt: lý do trả về ── */}
      <Dialog open={!!rejectDept} onOpenChange={(open) => !open && setRejectDept(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Không duyệt hồ sơ {rejectDept?.departmentName}</DialogTitle>
            <DialogDescription>Hồ sơ trả về đơn vị để sửa và nộp lại. Lý do được gửi tới trưởng đơn vị.</DialogDescription>
          </DialogHeader>
          <label htmlFor="reject-reason" className="text-sm font-medium text-slate-700">Lý do <span className="text-red-600">*</span></label>
          <textarea id="reject-reason" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={4}
            className="w-full rounded-md border border-slate-300 p-2 text-sm" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDept(null)}>Huỷ</Button>
            <Button variant="destructive" disabled={busy || !rejectReason.trim()} onClick={() => void reject()}>Trả về đơn vị</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {confirmDialog}

      {/* ── Hồ sơ một khoa ── */}
      <Dialog open={!!inspectDept} onOpenChange={(open) => !open && setInspectDept(null)}>
        <DialogContent className="max-h-[90vh] max-w-6xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between text-lg font-bold text-slate-900">
              <span>Thẩm định hồ sơ: {inspectDept?.departmentName}</span>
              {inspectDept?.isCeilingExceeded && <Badge className="bg-red-600 text-xs text-white">Vượt chỉ tiêu CSTĐCS</Badge>}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Làm lần lượt: xem tờ trình & biên bản → ghi mục IV cho cá nhân → chấm tập thể → kết luận Thông qua hoặc Trả về.
            </DialogDescription>
          </DialogHeader>
          {inspectDept && (
            <SchoolDossierReview periodId={selectedPeriodId} departmentId={inspectDept.departmentId}
              dossierId={inspectDept.dossierId} departmentName={inspectDept.departmentName}
              collectiveDone={progressOf.get(inspectDept.departmentId)?.collectiveDone}
              onConcluded={() => { setInspectDept(null); void loadData(selectedPeriodId); }} />
          )}
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => { setInspectDept(null); void loadData(selectedPeriodId); }}>Đóng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
