import { useEffect, useState } from "react";
import { EvaluationStatusBadge, type StatusTone } from "@/components/evaluation/EvaluationStatusBadge";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { differenceInCalendarDays, format } from "date-fns";
import {
  AlertTriangle, ArrowRight, Award, BadgeCheck, Check, CheckCircle2, ClipboardCheck, Clock3, FileText, Layers, RefreshCw, Scale, Users, XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ProgressSteps } from "@/components/common/ProgressSteps";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { evaluationStageItems, inStage, stageOpensOn, stageReached } from "@/features/evaluation/stages";
import { schoolCouncilApi } from "@/features/evaluation/schoolCouncilApi";
import { DonutChart } from "@/features/dashboard/components/DonutChart";
import { useAuth } from "@/context/AuthContext";
import { NO_SCHOOL, SIMPLE_SCHOOL } from "@/features/evaluation/schoolMode";
import { StatKpiCard } from "@/features/dashboard/components/StatKpiCard";
import { evaluationApi, type EvaluationStatistics, type PartyStatRow } from "@/features/evaluation/api";
import { MonthlyRatingGrid } from "@/features/evaluation/components/MonthlyRatingGrid";
import { DOSSIER_STATUS_LABEL, dossierSteps, type MyJourney } from "@/features/evaluation/dossierSteps";
import { RATING_LABELS } from "@/features/evaluation/exportDossier";
import { declaresEvaluation, isEmulationCouncilMember, isPartyCellMember, isUnitOperator } from "@/lib/roleUtils";
import type { PeriodResponseDto, PersonalEvaluationResponseDto } from "@/services/evaluation.types";


const UNIT_STATUS: Record<string, string> = { DRAFT: "Đang soạn", SUBMITTED: "Đã nộp", APPRAISED: "Đã thẩm định", APPROVED: "Đã duyệt", RETURNED: "Bị trả về" };
const DOSSIER_STATUS: Record<string, string> = {
  DRAFT: "Đang soạn", SUBMITTED: NO_SCHOOL ? "Đơn vị đã duyệt" : "Đã nộp trường", PENDING_COUNCIL_EXCEPTION: "Chờ Hội đồng", COUNCIL_APPROVED: "Trường thông qua", RETURNED: "Trường trả về",
};
/** Màu trạng thái Mẫu 07 / hồ sơ thi đua của đơn vị: bị trả về đỏ, đã nộp trở đi xanh lá (đơn vị đã xong phần mình), chưa có xám. */
const unitTone = (s?: string | null): StatusTone => (s === "RETURNED" ? "danger" : s && s !== "DRAFT" ? "success" : "draft");
const TITLE_LABEL: Record<string, string> = { TITLE_LDTT_CN: "Lao động tiên tiến", TITLE_CSTDCS: "Chiến sĩ thi đua cơ sở" };
/** Nhóm người cần đôn đốc, theo thứ tự cần xử lý trước. */
const FOLLOW_UP: { keys: string[]; label: string; tone: string }[] = [
  { keys: ["RETURNED"], label: "Bị trả về, chờ sửa và nộp lại", tone: "text-rose-600" },
  { keys: ["NOT_STARTED"], label: "Chưa tạo hồ sơ", tone: "text-slate-700" },
  { keys: ["DRAFT"], label: "Đang soạn, chưa nộp", tone: "text-slate-700" },
  { keys: ["WAITING"], label: NO_SCHOOL ? "Đã nộp, chờ chi bộ nhận xét" : "Đã nộp, chờ đơn vị duyệt", tone: "text-[#21409A]" },
];
/** Quá hạn nộp: người chưa nộp thành "không nộp". */
const OVERDUE: { keys: string[]; label: string; tone: string }[] = [
  { keys: ["NOT_STARTED", "DRAFT"], label: "Không nộp hồ sơ", tone: "text-rose-600" },
  { keys: ["RETURNED"], label: "Bị trả về, chưa nộp lại", tone: "text-rose-600" },
  { keys: ["WAITING"], label: NO_SCHOOL ? "Đã nộp, chờ chi bộ nhận xét" : "Đã nộp, chờ đơn vị duyệt", tone: "text-[#21409A]" },
];
const COLLECTIVE_TITLE: Record<string, string> = {
  NONE: "Không đề nghị", TITLE_LDTT_TT: "Tập thể Lao động tiên tiến", TITLE_LDXS_TT: "Tập thể Lao động xuất sắc",
};
const SHORT_TITLE: Record<string, string> = { TITLE_LDTT_CN: "LĐTT", TITLE_CSTDCS: "CSTĐCS" };
/** Màu danh hiệu, cùng bảng màu trạng thái bên sáng kiến. */
const TITLE_COLOR: Record<string, string> = { TITLE_LDTT_CN: "#059669", TITLE_CSTDCS: "#E0A100" };
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const fmtDate = (iso?: string | null) => (iso ? format(new Date(iso), "dd/MM/yyyy") : "");
const daysLeft = (iso?: string | null) => (iso ? differenceInCalendarDays(new Date(iso), new Date()) : null);
const rating = (r?: string | null) => (r ? RATING_LABELS[r] ?? r : "—");

/** Kết quả gắn với khoá truy vấn: khoá đổi (đơn vị, làm mới) mà chưa có kết quả mới → đang tải. */
function useKeyedLoad<T>(key: string, load: () => Promise<T>) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: boolean }>({ key: "" });
  useEffect(() => {
    let alive = true;
    load().then((d) => alive && setResult({ key, data: d })).catch(() => alive && setResult({ key, error: true }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return result.key !== key ? { state: "loading" as const } : result.error ? { state: "error" as const } : { state: "ok" as const, data: result.data as T };
}

function ErrorBox({ onRetry, text = "Không thể tải dữ liệu. Kiểm tra kết nối rồi thử lại." }: { onRetry: () => void; text?: string }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      {text}
      <Button variant="outline" size="sm" onClick={onRetry}>Thử lại</Button>
    </div>
  );
}

function Skeleton() {
  return (
    <div role="status" aria-label="Đang tải" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => <div key={i} className="h-[132px] animate-pulse rounded-xl border border-slate-200 bg-slate-50" />)}
    </div>
  );
}

/** Bậc xanh có thứ tự (đã kiểm tra: một tông, sáng → tối đều, bậc nhạt nhất ≥ 2:1 trên nền trắng). */
const STAGE_RAMP = ["#86b6ef", "#5598e7", "#2a78d6", "#1c5cab", "#0d366b"];
const NEUTRAL = "#c3c2b7";
const CRITICAL = "#d03b3b";

interface Segment { key: string; label: string; value: number; color: string; note?: string }

/**
 * Tiến độ hồ sơ: một thanh 100% chia theo giai đoạn (trái → phải là đi tới), khe trắng 2px giữa các đoạn,
 * số in trong đoạn đủ rộng; chú giải bên dưới luôn có tên + số + %; rê / tab vào đoạn hiện chi tiết ở dòng trên thanh.
 */
function StageBar({ segments, total, unit = "hồ sơ" }: { segments: Segment[]; total: number; unit?: string }) {
  const [active, setActive] = useState<string | null>(null);
  const visible = segments.filter((s) => s.value > 0);
  const cur = segments.find((s) => s.key === active);
  const share = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
  return (
    <div className="space-y-4">
      <p className="h-5 text-sm text-slate-600" aria-live="polite">
        <motion.span key={cur?.key ?? "total"} className="inline-block" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {cur ? <><span className="font-semibold" style={{ color: cur.color }}>{cur.label}</span>: {cur.value} {unit} · {share(cur.value)}%{cur.note ? ` — ${cur.note}` : ""}</>
          : <>Tổng <span className="font-semibold text-slate-900">{total}</span> {unit}.</>}
        </motion.span>
      </p>
      {total === 0 ? (
        <div className="flex h-10 items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500">Chưa có dữ liệu</div>
      ) : (
        <div className="bar-reveal flex h-12 items-center gap-0.5" onMouseLeave={() => setActive(null)} role="img" aria-label={segments.map((s) => `${s.label} ${s.value}`).join(", ")}>
          {visible.map((s, i) => {
            const pctValue = (s.value / total) * 100;
            const dark = STAGE_RAMP.indexOf(s.color) >= 2 || s.color === CRITICAL;
            return (
              <motion.button key={s.key} type="button" aria-label={`${s.label}: ${s.value} ${unit}`}
                onMouseEnter={() => setActive(s.key)} onFocus={() => setActive(s.key)} onBlur={() => setActive(null)}
                className={`relative flex min-w-[6px] items-center justify-center text-xs font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#21409A]
                  ${i === 0 ? "rounded-l-md" : ""} ${i === visible.length - 1 ? "rounded-r-md" : ""} ${active === s.key ? "z-10" : ""}`}
                style={{ width: `${pctValue}%`, background: s.color, color: dark ? "#ffffff" : "#0b0b0b" }}
                // same feel as the donut: spring on a size property (not transform, which reduced-motion skips), short fade for the others
                initial={false}
                animate={{ height: active === s.key ? 48 : 40, opacity: active && active !== s.key ? 0.35 : 1,
                  boxShadow: active === s.key ? `0 6px 16px ${s.color}66` : `0 0 0 ${s.color}00` }}
                transition={{ height: { type: "spring", stiffness: 320, damping: 22 }, opacity: { duration: 0.2 }, boxShadow: { duration: 0.2 } }}>
                {pctValue >= 8 ? s.value : ""}
              </motion.button>
            );
          })}
        </div>
      )}
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
        {segments.map((s) => (
          <li key={s.key} className={`flex items-center gap-2 rounded-md px-1 text-sm transition-[opacity,background-color] duration-200 ${active && active !== s.key ? "opacity-50" : ""} ${active === s.key ? "bg-slate-50" : ""}`}
            onMouseEnter={() => s.value > 0 && setActive(s.key)} onMouseLeave={() => setActive(null)}>
            <span className={`h-3 w-3 shrink-0 rounded-sm transition-transform duration-200 ${active === s.key ? "scale-125" : ""}`} style={{ background: s.color }} aria-hidden />
            <span className={s.value ? "text-slate-700" : "text-slate-400"}>{s.label}</span>
            <span className={`font-semibold tabular-nums ${s.value ? "text-slate-900" : "text-slate-400"}`}>{s.value}</span>
            {s.value > 0 && <span className="tabular-nums text-slate-500">· {share(s.value)}%</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Xếp loại: donut giống trang sáng kiến; màu theo nghĩa của mức (xuất sắc → không hoàn thành). */
const RATING_ORDER: [string, string][] = [
  ["HOAN_THANH_XUAT_SAC_NHIEM_VU", "#059669"], ["HOAN_THANH_TOT_NHIEM_VU", "#21409A"],
  ["HOAN_THANH_NHIEM_VU", "#E0A100"], ["KHONG_HOAN_THANH_NHIEM_VU", "#DC2626"],
];
function RatingDonut({ ratings }: { ratings: Record<string, number> }) {
  return <DonutChart centerLabel="hồ sơ đã nộp" emptyText="Chưa có hồ sơ nộp."
    items={RATING_ORDER.map(([k, color]) => ({ key: k, label: RATING_LABELS[k], count: ratings[k] ?? 0, color }))} />;
}

/** Trái → phải theo đường đi của hồ sơ; "bị trả về" màu cảnh báo, "chưa tạo" màu trung tính. Dùng chung tab Toàn trường và Đơn vị. */
function stageSegments(data: EvaluationStatistics): Segment[] {
  const s = data.byStatus;
  return [
    { key: "none", label: "Chưa tạo hồ sơ", value: data.notStarted, color: NEUTRAL },
    { key: "returned", label: "Bị trả về", value: s.RETURNED ?? 0, color: CRITICAL, note: "chờ cán bộ sửa và nộp lại" },
    { key: "draft", label: "Đang soạn", value: s.DRAFT ?? 0, color: STAGE_RAMP[0] },
    { key: "waiting", label: NO_SCHOOL ? "Chờ chi bộ nhận xét" : "Chờ đơn vị duyệt", value: (s.SUBMITTED ?? 0) + (s.PARTY_REVIEWED ?? 0), color: STAGE_RAMP[1] },
    { key: "approved", label: NO_SCHOOL ? "Trong danh sách bình xét" : "Đơn vị đã duyệt", value: s.UNIT_APPROVED ?? 0, color: STAGE_RAMP[2] },
    { key: "reviewed", label: NO_SCHOOL ? "Đơn vị đã duyệt" : "Đã bình xét", value: s.UNIT_REVIEWED ?? 0, color: STAGE_RAMP[3] },
    ...(NO_SCHOOL ? [] : [{ key: "final", label: "Trường công nhận", value: s.FINAL_APPROVED ?? 0, color: STAGE_RAMP[4] }]),
  ];
}

function counts(data: EvaluationStatistics) {
  const s = data.byStatus;
  const submitted = (s.SUBMITTED ?? 0) + (s.PARTY_REVIEWED ?? 0) + (s.UNIT_APPROVED ?? 0) + (s.UNIT_REVIEWED ?? 0) + (s.FINAL_APPROVED ?? 0);
  const approved = (s.UNIT_APPROVED ?? 0) + (s.UNIT_REVIEWED ?? 0) + (s.FINAL_APPROVED ?? 0);
  const reviewed = (s.UNIT_REVIEWED ?? 0) + (s.FINAL_APPROVED ?? 0);
  return { s, submitted, approved, reviewed };
}

function RatingAndTitles({ data }: { data: EvaluationStatistics }) {
  return <><RatingCard data={data} /><TitlesCard data={data} /></>;
}

function RatingCard({ data }: { data: EvaluationStatistics }) {
  return (
    <Card className="border border-slate-200 shadow-2xs">
      <CardHeader className="pb-2"><CardTitle className="text-base">Xếp loại</CardTitle></CardHeader>
      <CardContent><RatingDonut ratings={data.ratings} /></CardContent>
    </Card>
  );
}

function TitlesCard({ data }: { data: EvaluationStatistics }) {
  const submitted = counts(data).submitted;
  return (
      <Card className="border border-slate-200 shadow-2xs">
        <CardHeader className="pb-2"><CardTitle className="text-base">Danh hiệu đăng ký</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          {Object.keys(TITLE_LABEL).map((k) => {
            const v = data.titles[k] ?? 0;
            return (
              <div key={k} className="space-y-2 rounded-xl border p-3 transition-shadow hover:shadow-md"
                style={{ borderColor: `${TITLE_COLOR[k]}40`, background: `${TITLE_COLOR[k]}0f` }}>
                <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full text-white" style={{ background: TITLE_COLOR[k] }}><Award className="h-4 w-4" /></span>
                  {TITLE_LABEL[k]}
                </p>
                <p className="text-3xl font-bold tabular-nums" style={{ color: TITLE_COLOR[k] }}>{v}<span className="ml-1 text-sm font-normal text-slate-500">/ {submitted}</span></p>
                <div className="h-2 rounded-full bg-white" role="progressbar" aria-label={`${TITLE_LABEL[k]} trên hồ sơ đã nộp`} aria-valuenow={pct(v, submitted)} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-2 rounded-full" style={{ width: `${pct(v, submitted)}%`, background: TITLE_COLOR[k] }} />
                </div>
                <p className="text-xs text-slate-600">{pct(v, submitted)}% hồ sơ đã nộp</p>
              </div>
            );
          })}
        </CardContent>
      </Card>
  );
}

// ─── Toàn trường ─────────────────────────────────────────────────────────────

/** GĐ4 Công bố: TC-HC lập Hội đồng trường; thành viên bỏ phiếu duyệt các khoa. Ngoài GĐ4 không hiện. */
function SchoolCouncilTasks({ period, manager = true }: { period: PeriodResponseDto; manager?: boolean }) {
  const navigate = useNavigate();
  const on = inStage(period, "STAGE_4_COUNCIL_APPRAISAL");
  // viên chức: chỉ hỏi chi tiết khi mình là thành viên Hội đồng trường của đợt này
  const history = useQuery({ queryKey: ["school-council", "my-history"], queryFn: schoolCouncilApi.myHistory, enabled: on && !manager });
  const member = !!history.data?.some((h) => h.periodId === period.id);
  const q = useQuery({ queryKey: ["school-council", period.id], queryFn: () => schoolCouncilApi.view(period.id), enabled: on && (manager || member) });
  if (!on || !q.data) return null;
  const toVote = q.data.units.filter((u) => u.canVote).length;
  const tasks = [
    ...(q.data.canCreate ? [{ text: "Lập Hội đồng trường (chọn thành viên) để bỏ phiếu duyệt hồ sơ các khoa", action: "Lập hội đồng" }] : []),
    ...(toVote > 0 ? [{ text: `Bỏ phiếu duyệt hồ sơ ${toVote} khoa (hạn ${fmtDate(period.endDate)})`, action: "Bỏ phiếu" }] : []),
  ];
  if (tasks.length === 0) return null;
  const card = <UnitTasks tasks={tasks.map((t) => ({ ...t, go: () => navigate("/evaluation/school-council") }))} />;
  return manager ? card : <div className="mb-5">{card}</div>;
}

function SchoolView({ period }: { period: PeriodResponseDto }) {
  const [departmentId, setDepartmentId] = useState("ALL");
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [nonce, setNonce] = useState(0);
  const res = useKeyedLoad(`${departmentId}|${nonce}`, () =>
    evaluationApi.getStatistics(period.id, departmentId !== "ALL" ? departmentId : undefined).then((d) => {
      if (departmentId === "ALL") setDepartments(d.units.map((u) => ({ id: u.id, name: u.name })));
      return d;
    }));
  const reload = () => setNonce((n) => n + 1);

  return (
    <div className="space-y-5">
      <SchoolCouncilTasks period={period} />
      <div className="flex flex-wrap items-center gap-3">
        <Select value={departmentId} onValueChange={setDepartmentId}>
          <SelectTrigger className="w-full bg-white sm:w-72" aria-label="Đơn vị"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả đơn vị</SelectItem>
            {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={reload} disabled={res.state === "loading"}><RefreshCw className="h-4 w-4" />Làm mới</Button>
      </div>
      {res.state === "error" ? <ErrorBox onRetry={reload} /> : res.state === "loading" ? <Skeleton /> : (() => {
        const data = res.data;
        const { s, submitted, approved, reviewed } = counts(data);
        const staff = data.staff;
        // trái → phải theo đường đi của hồ sơ; "bị trả về" tách màu cảnh báo, "chưa tạo" màu trung tính
        const segments = stageSegments(data);
        // đơn vị chậm nhất lên đầu
        const units = [...data.units].sort((a, b) => pct(a.submitted, a.staff) - pct(b.submitted, b.staff) || a.name.localeCompare(b.name));
        const q = data.quota;
        return (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatKpiCard index={0} title="Cán bộ phải kê khai" value={staff} icon={Users} colorTheme="blue" subtitle={`${data.notStarted} người chưa tạo hồ sơ`} />
              <StatKpiCard index={1} title="Đã nộp hồ sơ" value={submitted} icon={FileText} colorTheme="cyan" share={staff ? submitted / staff : 0} shareLabel="cán bộ" />
              <StatKpiCard index={2} title={NO_SCHOOL ? "Vào danh sách bình xét" : "Đơn vị đã duyệt"} value={approved} icon={ClipboardCheck} colorTheme="amber" share={staff ? approved / staff : 0} shareLabel="cán bộ" />
              <StatKpiCard index={3} title={NO_SCHOOL ? "Đơn vị đã duyệt" : "Đã bình xét"} value={reviewed} icon={BadgeCheck} colorTheme="emerald" share={staff ? reviewed / staff : 0} shareLabel="cán bộ" subtitle={NO_SCHOOL ? undefined : `${s.FINAL_APPROVED ?? 0} trường đã công nhận`} />
            </div>

            {q && !SIMPLE_SCHOOL && (
              <Card className={`border shadow-2xs ${q.groupA > q.ceiling ? "border-rose-200 bg-rose-50/50" : "border-slate-200"}`}>
                <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#21409A]"><Scale className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-semibold text-slate-900">Trần Chiến sĩ thi đua cơ sở toàn trường</p>
                    {q.ldtt === 0 ? (
                      <p className="text-sm text-slate-600">Chưa có hồ sơ khoa nào được Hội đồng thông qua, chưa tính được trần (20% số LĐTT được công nhận).</p>
                    ) : <p className="text-sm text-slate-600">
                      Tối đa 20% số LĐTT được công nhận ({q.ldtt} người) = <strong>{q.ceiling}</strong> CSTĐCS. Các khoa đã đề nghị <strong>{q.groupA}</strong>
                      {q.groupA > q.ceiling ? <span className="font-medium text-rose-600"> (vượt trần {q.groupA - q.ceiling})</span> : <>, còn <strong>{q.ceiling - q.groupA}</strong> suất cho Hội đồng xét thêm</>}.
                      {!q.ready && " Số liệu tạm tính: còn hồ sơ khoa chưa thẩm định xong."}
                    </p>}
                  </div>
                  <div className="w-full md:w-56">
                    <div className="h-2.5 rounded-full bg-slate-100" role="progressbar" aria-label="Đã dùng trần CSTĐCS" aria-valuenow={pct(q.groupA, q.ceiling)} aria-valuemin={0} aria-valuemax={100}>
                      <div className={`h-2.5 rounded-full ${q.groupA > q.ceiling ? "bg-rose-500" : "bg-[#21409A]"}`} style={{ width: `${Math.min(100, pct(q.groupA, q.ceiling))}%` }} />
                    </div>
                    <p className="mt-1 text-right text-sm tabular-nums text-slate-600">{q.groupA}/{q.ceiling}</p>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-5 xl:grid-cols-3">
              <Card className="border border-slate-200 shadow-2xs xl:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Tiến độ hồ sơ</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <StageBar segments={segments} total={staff} />
                  <div className="border-t border-slate-100 pt-4">
                    <p className="mb-2 text-sm font-semibold text-slate-900">Theo đơn vị</p>
                    {/* many units: scroll inside the card (header pinned) instead of stretching the page */}
                    <div className="max-h-[26rem] overflow-auto rounded-lg border border-slate-100">
                    <Table containerClassName="overflow-visible" className="[&_td]:px-2.5 [&_th]:px-2.5">
                      <TableHeader className="sticky top-0 z-10 bg-slate-50 shadow-[0_1px_0_#e2e8f0]">
                        <TableRow>
                          <TableHead>Đơn vị</TableHead>
                          <TableHead className="min-w-28">Đã nộp</TableHead>
                          <TableHead className="text-right">Duyệt</TableHead>
                          <TableHead className="text-right">Bình xét</TableHead>
                          <TableHead>Mẫu 07 · Hồ sơ thi đua</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {units.length === 0 && <TableRow><TableCell colSpan={5} className="py-8 text-center text-sm text-slate-500">Chưa có dữ liệu.</TableCell></TableRow>}
                        {units.map((u) => (
                          <TableRow key={u.id}>
                            <TableCell className="min-w-28 font-medium text-slate-900">{u.name}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <div className="h-2 min-w-12 flex-1 rounded-full bg-slate-100" role="progressbar" aria-label={`${u.name} đã nộp`} aria-valuenow={pct(u.submitted, u.staff)} aria-valuemin={0} aria-valuemax={100}>
                                  <div className="h-2 rounded-full bg-[#21409A]" style={{ width: `${pct(u.submitted, u.staff)}%` }} />
                                </div>
                                <span className="w-14 shrink-0 text-right text-sm tabular-nums text-slate-700">{u.submitted}/{u.staff}</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{u.approved}</TableCell>
                            <TableCell className="text-right tabular-nums">{u.reviewed}</TableCell>
                            <TableCell>
                              <div className="flex flex-col items-start gap-1 whitespace-nowrap">
                                <EvaluationStatusBadge title="Mẫu 07" tone={unitTone(u.unitEvaluationStatus)}>07: {UNIT_STATUS[u.unitEvaluationStatus ?? ""] ?? "Chưa có"}</EvaluationStatusBadge>
                                <EvaluationStatusBadge title="Hồ sơ thi đua" tone={unitTone(u.dossierStatus)}>HS: {DOSSIER_STATUS[u.dossierStatus ?? ""] ?? "Chưa có"}</EvaluationStatusBadge>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <div className="space-y-5"><RatingAndTitles data={data} /></div>
            </div>
          </>
        );
      })()}
    </div>
  );
}

// ─── Đơn vị ──────────────────────────────────────────────────────────────────

const STATUS_FILTER: { key: string; label: string; match: (s: string) => boolean }[] = [
  { key: "ALL", label: "Tất cả", match: () => true },
  { key: "WAITING", label: "Chờ duyệt", match: (s) => s === "SUBMITTED" || s === "PARTY_REVIEWED" },
  { key: "APPROVED", label: "Đã duyệt", match: (s) => s === "UNIT_APPROVED" },
  { key: "REVIEWED", label: "Đã bình xét", match: (s) => s === "UNIT_REVIEWED" },
  { key: "FINAL", label: "Trường công nhận", match: (s) => s === "FINAL_APPROVED" },
];

/** Danh sách hồ sơ đã nộp của đơn vị: tự xếp / danh hiệu / đơn vị xếp / trường xếp / trạng thái, lọc theo trạng thái. */
function SubmittedTable({ rows }: { rows: EvaluationStatistics["submittedList"] }) {
  const [filter, setFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const f = STATUS_FILTER.find((x) => x.key === filter) ?? STATUS_FILTER[0];
  const needle = q.trim().toLowerCase();
  const list = rows.filter((r) => f.match(r.status) && (!needle || r.fullName.toLowerCase().includes(needle) || (r.personalId ?? "").toLowerCase().includes(needle)));
  const changed = (a?: string | null, b?: string | null) => !!a && !!b && a !== b;
  return (
    <Card className="border border-slate-200 shadow-2xs">
      <CardHeader className="flex flex-col gap-3 pb-2 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="text-base">Hồ sơ đã nộp ({rows.length})</CardTitle>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo trạng thái">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên hoặc mã…" aria-label="Tìm hồ sơ" className="h-8 w-full sm:w-48" />
          {STATUS_FILTER.map((x) => {
            const n = rows.filter((r) => x.match(r.status)).length;
            return (
              <Button key={x.key} size="sm" variant={filter === x.key ? "default" : "outline"} aria-pressed={filter === x.key}
                onClick={() => setFilter(x.key)} className={filter === x.key ? "bg-[#21409A] text-white hover:bg-[#1b347d]" : "text-slate-700"}>
                {x.label} <span className="tabular-nums opacity-80">{n}</span>
              </Button>
            );
          })}
        </div>
      </CardHeader>
      <CardContent>
        {/* long lists scroll inside the card, header pinned */}
        <div className="max-h-80 overflow-auto rounded-lg border border-slate-100">
        <Table containerClassName="overflow-visible">
          <TableHeader className="sticky top-0 z-10 bg-slate-50 shadow-[0_1px_0_#e2e8f0]">
            <TableRow>
              <TableHead>Họ tên</TableHead>
              <TableHead>Tự xếp loại</TableHead>
              <TableHead>Danh hiệu đăng ký</TableHead>
              <TableHead>Đơn vị xếp loại</TableHead>
              {!SIMPLE_SCHOOL && <TableHead>Trường xếp loại</TableHead>}
              <TableHead>Trạng thái</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.length === 0 && <TableRow><TableCell colSpan={SIMPLE_SCHOOL ? 5 : 6} className="py-8 text-center text-sm text-slate-500">Không có hồ sơ.</TableCell></TableRow>}
            {list.map((r) => (
              <TableRow key={r.personalId ?? r.fullName}>
                <TableCell className="font-medium text-slate-900">{r.fullName}<span className="block text-xs font-normal text-slate-500">{r.personalId}</span></TableCell>
                <TableCell className="text-sm">{rating(r.selfRating)}</TableCell>
                <TableCell>
                  {r.titles.length === 0 ? <span className="text-sm text-slate-500">—</span>
                    : <div className="flex flex-wrap gap-1">{r.titles.map((t) => <Badge key={t} variant="outline" className="text-xs font-semibold" style={TITLE_COLOR[t] ? { color: TITLE_COLOR[t], borderColor: `${TITLE_COLOR[t]}66`, background: `${TITLE_COLOR[t]}14` } : undefined}>{SHORT_TITLE[t] ?? t}</Badge>)}</div>}
                </TableCell>
                <TableCell className={`text-sm ${changed(r.selfRating, r.unitRating) ? "font-medium text-amber-700" : ""}`}>{rating(r.unitRating)}</TableCell>
                {!SIMPLE_SCHOOL && <TableCell className={`text-sm ${changed(r.unitRating ?? r.selfRating, r.schoolRating) ? "font-medium text-amber-700" : ""}`}>{rating(r.schoolRating)}</TableCell>}
                <TableCell><EvaluationStatusBadge status={r.status}>{DOSSIER_STATUS_LABEL[r.status] ?? r.status}</EvaluationStatusBadge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
        <p className="pt-2 text-xs text-slate-500">Chữ màu cam: mức xếp loại khác với cấp trước (bị nâng hoặc hạ).</p>
      </CardContent>
    </Card>
  );
}

/** Kết quả của đơn vị: đề xuất → trường duyệt, badge màu theo trạng thái. */
function ResultTile({ label, proposed, school, changed }: { label: string; proposed: string; school: string | null; changed: boolean }) {
  const tone = !school ? "border-amber-200 bg-amber-50 text-amber-800" : changed ? "border-orange-200 bg-orange-50 text-orange-700" : "border-emerald-200 bg-emerald-50 text-emerald-700";
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-sm font-medium text-slate-800">{proposed}</span>
        <ArrowRight className="h-4 w-4 text-slate-400" aria-label="Trường duyệt" />
        <span className={`rounded-md border px-2 py-1 text-sm font-semibold ${tone}`}>{school ?? "Chờ Trường duyệt"}</span>
      </div>
    </div>
  );
}

/** Việc của đơn vị chưa xong: chưa có, đang soạn hoặc bị trả về. */
const pendingUnit = (s?: string | null) => !s || s === "DRAFT" || s === "RETURNED";

/** Thẻ "Việc cần làm" đầu trang đơn vị: mỗi việc một nút đi thẳng tới chỗ làm. */
function UnitTasks({ tasks }: { tasks: { text: string; action: string; go: () => void }[] }) {
  return (
    <Card className={`border shadow-2xs ${tasks.length ? "border-[#21409A]/30 bg-blue-50/40" : "border-slate-200"}`}>
      <CardContent className="space-y-3 p-5">
        <h2 className="text-base font-semibold text-primary">Việc cần làm</h2>
        {tasks.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" />Đơn vị không còn việc nào đang chờ trong đợt này.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {tasks.map((t) => (
              <li key={t.action} className="flex flex-col gap-2 py-2 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm text-slate-800">{t.text}</span>
                <Button size="sm" onClick={t.go} className="shrink-0 gap-1.5 bg-[#21409A] text-white hover:bg-[#1b347d]">{t.action}<ArrowRight className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function UnitView({ period }: { period: PeriodResponseDto }) {
  const navigate = useNavigate();
  const [nonce, setNonce] = useState(0);
  const res = useKeyedLoad(`${nonce}`, () => Promise.all([
    evaluationApi.getStatistics(period.id),
    // điểm tháng của khoa đã ban hành chưa (việc cần làm đầu tiên của Trưởng khoa); lỗi tra cứu = không nhắc
    evaluationApi.listMonthlyRatingBatches(period.id).then((b) => b.some((x) => x.status === "PUBLISHED")).catch(() => true),
  ]));
  const reload = () => setNonce((n) => n + 1);
  if (res.state === "error") return <ErrorBox onRetry={reload} />;
  if (res.state === "loading") return <Skeleton />;

  const [data, ratingsPublished] = res.data;
  const unit = data.units[0];
  const { submitted, approved, reviewed } = counts(data);
  const staff = data.staff;
  const left = daysLeft(period.personalDeadline);
  const open = (path: string) => navigate(`${path}${path.includes("?") ? "&" : "?"}periodId=${period.id}`);
  const overdue = left != null && left < 0;
  const groups = overdue ? OVERDUE : FOLLOW_UP;
  const r = data.unitResult;
  // cấp Trường rút gọn: không ghi kết quả riêng — duyệt hồ sơ là giữ nguyên kết quả của khoa
  const kept = SIMPLE_SCHOOL && r?.dossierStatus === "COUNCIL_APPROVED";
  const s = data.byStatus;
  const lateTone = left != null && left <= 3 && submitted < staff;

  return (
    <div className="space-y-5">
      {/* đầu trang một dòng: đơn vị · hạn · Mẫu 07 / hồ sơ thi đua · làm mới */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <p className="text-base font-semibold text-slate-900">{unit?.name ?? "Đơn vị của tôi"}</p>
        {period.personalDeadline && (
          <p className={`flex items-center gap-1.5 text-sm ${lateTone ? "text-rose-600" : "text-slate-600"}`}>
            <Clock3 className="h-4 w-4" />Hạn nộp {fmtDate(period.personalDeadline)}
            {left != null && (left > 0 ? `, còn ${left} ngày` : left === 0 ? ", hết hạn hôm nay" : ", đã quá hạn")}
          </p>
        )}
        {unit && <>
          <span className="flex items-center gap-1.5 text-sm text-slate-600">Mẫu 07 <EvaluationStatusBadge tone={unitTone(unit.unitEvaluationStatus)}>{UNIT_STATUS[unit.unitEvaluationStatus ?? ""] ?? "Chưa có"}</EvaluationStatusBadge></span>
          <span className="flex items-center gap-1.5 text-sm text-slate-600">Hồ sơ thi đua <EvaluationStatusBadge tone={unitTone(unit.dossierStatus)}>{DOSSIER_STATUS[unit.dossierStatus ?? ""] ?? "Chưa có"}</EvaluationStatusBadge></span>
        </>}
        <Button variant="outline" size="sm" onClick={reload} className="ml-auto"><RefreshCw className="h-4 w-4" />Làm mới</Button>
      </div>

      <UnitTasks tasks={[
        // việc theo giai đoạn: chỉ hiện việc của giai đoạn đang diễn ra
        ...(period.status !== "ARCHIVED" && period.status !== "CLOSED" && !stageReached(period, "STAGE_3_UNIT_MEETING") && !ratingsPublished
          ? [{ text: "Nạp và ban hành điểm xếp loại tháng của khoa (cần trước khi xét danh hiệu)", action: "Nạp điểm tháng", go: () => open("/admin/monthly-ratings") }] : []),
        ...(stageReached(period, "STAGE_1_INDIVIDUAL") && !stageReached(period, "STAGE_3_UNIT_MEETING") && data.followUps.length > 0 ? [{ text: `${data.followUps.length} cán bộ cần đôn đốc (chưa nộp, bị trả về hoặc đang chờ xử lý)`, action: "Xem hồ sơ viên chức", go: () => open("/unit/staff-evaluations") }] : []),
        ...(inStage(period, "STAGE_3_UNIT_MEETING") && unit && pendingUnit(unit.dossierStatus) ? [{ text: "Bình xét thi đua cá nhân: đặt lịch và theo dõi 3 vòng bỏ phiếu", action: "Mở bình xét", go: () => open("/unit/quality-evaluation?tab=meeting_individual") }] : []),
        ...(inStage(period, "STAGE_3_UNIT_MEETING") && unit && pendingUnit(unit.unitEvaluationStatus) ? [{ text: `Đánh giá tập thể khoa (Mẫu 07): ${UNIT_STATUS[unit.unitEvaluationStatus ?? ""] ?? "chưa có"}`, action: "Mở Mẫu 07", go: () => open("/unit/quality-evaluation?tab=collective") }] : []),
        ...(inStage(period, "STAGE_3_UNIT_MEETING") && unit && pendingUnit(unit.dossierStatus) ? [{ text: `Tổng hợp, ký & nộp lên Trường: ${DOSSIER_STATUS[unit.dossierStatus ?? ""] ?? "chưa có"}`, action: "Mở tổng hợp", go: () => open("/unit/quality-evaluation?tab=proposal") }] : []),
      ]} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatKpiCard index={0} title="Cán bộ phải kê khai" value={staff} icon={Users} colorTheme="blue" subtitle={`${data.notStarted} người chưa tạo hồ sơ`} />
        <StatKpiCard index={1} title="Đã nộp hồ sơ" value={submitted} icon={FileText} colorTheme="cyan" share={staff ? submitted / staff : 0} shareLabel="cán bộ" />
        <StatKpiCard index={2} title={NO_SCHOOL ? "Vào danh sách bình xét" : "Đơn vị đã duyệt"} value={approved} icon={ClipboardCheck} colorTheme="amber" share={staff ? approved / staff : 0} shareLabel="cán bộ" />
        <StatKpiCard index={3} title={NO_SCHOOL ? "Đơn vị đã duyệt" : "Đã bình xét"} value={reviewed} icon={BadgeCheck} colorTheme="emerald" share={staff ? reviewed / staff : 0} shareLabel="cán bộ" subtitle={NO_SCHOOL ? undefined : `${s.FINAL_APPROVED ?? 0} trường đã công nhận`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
      {r && !NO_SCHOOL && (
        <div className="space-y-4">
          <ResultTile label="Mức độ hoàn thành" proposed={rating(r.proposedRating)} school={kept ? rating(r.proposedRating) : r.schoolRating ? rating(r.schoolRating) : null} changed={!kept && !!r.schoolRating && r.schoolRating !== r.proposedRating} />
          <ResultTile label="Danh hiệu tập thể" proposed={COLLECTIVE_TITLE[r.titleProposed ?? "NONE"] ?? r.titleProposed ?? "—"}
            school={kept ? COLLECTIVE_TITLE[r.titleProposed ?? "NONE"] ?? r.titleProposed ?? "—" : r.schoolTitle ? COLLECTIVE_TITLE[r.schoolTitle] ?? r.schoolTitle : null} changed={!kept && !!r.schoolTitle && r.schoolTitle !== (r.titleProposed ?? "NONE")} />
        </div>
      )}
        <div className={r && !NO_SCHOOL ? "lg:col-span-2" : "lg:col-span-3"}><TitlesCard data={data} /></div>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="border border-slate-200 shadow-2xs xl:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-base">Tiến độ hồ sơ</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <StageBar segments={stageSegments(data)} total={staff} />
            <div className="border-t border-slate-100 pt-4">
              <p className="mb-2 text-sm font-semibold text-slate-900">{overdue ? "Danh sách không nộp" : "Cần đôn đốc"} ({data.followUps.length})</p>
              {data.followUps.length === 0 ? (
                <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" />Tất cả cán bộ đã nộp và được duyệt.</p>
              ) : (
                <div className="max-h-56 space-y-3 overflow-y-auto pr-1">
                  {groups.map((g) => {
                    const people = data.followUps.filter((p) => g.keys.includes(p.category));
                    if (people.length === 0) return null;
                    return (
                      <div key={g.label}>
                        <p className={`mb-1 text-sm font-semibold ${g.tone}`}>{g.label} ({people.length})</p>
                        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                          {people.map((p) => (
                            <li key={p.userId} className="flex flex-col gap-1 px-3 py-2 sm:flex-row sm:items-center sm:gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-slate-900">{p.fullName} <span className="font-normal text-slate-500">· {p.personalId}</span></p>
                                {p.note && <p className="text-sm text-slate-500">Lý do trả về: {p.note}</p>}
                              </div>
                              {p.evaluationId && (
                                <Button size="sm" variant="ghost" className="shrink-0 text-[#21409A]" onClick={() => open("/unit/staff-evaluations")}>{p.category === "WAITING" ? "Duyệt" : "Xem hồ sơ"}</Button>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
        <RatingCard data={data} />
      </div>

      <SubmittedTable rows={data.submittedList} />
    </div>
  );
}

// ─── Chi bộ ──────────────────────────────────────────────────────────────────

function PartyView({ period }: { period: PeriodResponseDto }) {
  const navigate = useNavigate();
  const [nonce, setNonce] = useState(0);
  const res = useKeyedLoad(`${nonce}`, () => evaluationApi.getPartyStatistics(period.id));
  const reload = () => setNonce((n) => n + 1);
  if (res.state === "error") return <ErrorBox onRetry={reload} text="Không tải được danh sách Chi bộ (có thể bạn chưa được gán phụ trách chi bộ nào)." />;
  if (res.state === "loading") return <Skeleton />;

  const rows: PartyStatRow[] = res.data;
  const done = rows.filter((r) => r.reviewed).length;
  const waiting = rows.filter((r) => r.submitted && !r.reviewed).length;
  return (
    <div className="space-y-5">
      <Card className="border border-slate-200 shadow-2xs">
        <CardContent className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-base font-semibold text-slate-900">Đã nhận xét {done}/{rows.length} Đảng viên quản lý (Mẫu 03)</p>
              <p className="text-sm text-slate-600">{waiting > 0 ? `${waiting} hồ sơ đã nộp đang chờ Chi bộ nhận xét.` : "Không còn hồ sơ nào chờ nhận xét."}</p>
            </div>
            <Button size="sm" onClick={() => navigate(`/party/evaluation-reviews?periodId=${period.id}`)} className="gap-1.5 bg-[#21409A] text-white hover:bg-[#1b347d]">
              Đi tới nhận xét<ArrowRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="h-2 rounded-full bg-slate-100" role="progressbar" aria-label="Đã nhận xét" aria-valuenow={pct(done, rows.length)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${pct(done, rows.length)}%` }} />
          </div>
        </CardContent>
      </Card>
      <Card className="border border-slate-200 shadow-2xs">
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Đảng viên</TableHead><TableHead>Đơn vị</TableHead><TableHead>Trạng thái</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && <TableRow><TableCell colSpan={3} className="py-8 text-center text-sm text-slate-500">Chi bộ không có Đảng viên quản lý cần nhận xét.</TableCell></TableRow>}
              {rows.map((r) => (
                <TableRow key={r.evaluationId}>
                  <TableCell className="font-medium text-slate-900">{r.fullName} <span className="font-normal text-slate-500">· {r.personalId}</span></TableCell>
                  <TableCell className="text-slate-600">{r.departmentName ?? "—"}</TableCell>
                  <TableCell>
                    {r.reviewed ? <Badge variant="success" className="gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Đã nhận xét</Badge>
                      : r.submitted ? <Badge variant="default">Chờ nhận xét</Badge>
                        : <Badge variant="outline">Chưa nộp hồ sơ</Badge>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Cá nhân ─────────────────────────────────────────────────────────────────

function PersonalView({ period }: { period: PeriodResponseDto }) {
  const navigate = useNavigate();
  const res = useKeyedLoad(period.id, () =>
    Promise.allSettled([evaluationApi.getMyEvaluation(period.id), evaluationApi.getMyJourney(period.id)]).then(([e, j]) => ({
      ev: e.status === "fulfilled" ? e.value ?? null : null as PersonalEvaluationResponseDto | null,
      journey: j.status === "fulfilled" ? j.value : null as MyJourney | null,
    })));
  if (res.state !== "ok") return <div role="status" aria-label="Đang tải hồ sơ" className="h-48 animate-pulse rounded-xl border border-slate-200 bg-slate-50" />;

  const { ev, journey } = res.data;
  const toDossier = () => navigate(`/evaluation/my-dossier?periodId=${period.id}`);
  if (!ev && !stageReached(period, "STAGE_1_INDIVIDUAL")) {
    return (
      <Card className="border border-dashed border-slate-300 shadow-none">
        <CardContent className="p-8 text-center text-sm text-slate-600">
          Kê khai tự đánh giá mở từ ngày {stageOpensOn(period, "STAGE_1_INDIVIDUAL") || "bắt đầu đợt"}.
        </CardContent>
      </Card>
    );
  }
  if (!ev && stageReached(period, "STAGE_2_PARTY_REVIEW")) {
    return (
      <Card className="border border-dashed border-slate-300 shadow-none">
        <CardContent className="p-8 text-center text-sm text-slate-600">Bạn không nộp hồ sơ tự đánh giá trong đợt này (đã hết hạn kê khai).</CardContent>
      </Card>
    );
  }
  if (!ev) {
    const left = daysLeft(period.personalDeadline);
    return (
      <Card className="border border-dashed border-slate-300 shadow-none">
        <CardContent className="space-y-3 p-8 text-center">
          <p className="text-sm text-slate-600">Bạn chưa có hồ sơ tự đánh giá trong đợt này.</p>
          {period.personalDeadline && <p className="text-sm text-slate-500">Hạn nộp {fmtDate(period.personalDeadline)}{left != null && left >= 0 ? `, còn ${left} ngày` : ""}.</p>}
          <Button onClick={toDossier} className="bg-[#21409A] text-white hover:bg-[#1b347d]">Bắt đầu kê khai</Button>
        </CardContent>
      </Card>
    );
  }

  const track = dossierSteps(ev.status, ev.history, !!ev.isManager && !!ev.isPartyMember, journey);
  const returned = ev.status === "RETURNED";
  // còn việc: nháp trong giai đoạn kê khai, hoặc bị trả về
  const editing = (ev.status === "DRAFT" && inStage(period, "STAGE_1_INDIVIDUAL")) || returned;
  const now = track.current >= track.steps.length ? null : track.steps[track.current];
  const deadline = returned ? ev.reviewDeadline : ev.status === "DRAFT" ? period.personalDeadline : null;
  const left = daysLeft(deadline);
  const titles = [
    { key: "TITLE_LDTT_CN", r: ev.ldttResult },
    { key: "TITLE_CSTDCS", r: ev.cstdcsResult },
  ];

  return (
    <div>
      <div className="space-y-5">
        {/* việc cần làm ngay + hạn */}
        <Card className={`border shadow-2xs ${returned ? "border-rose-200 bg-rose-50/50" : editing ? "border-[#21409A]/30 bg-blue-50/40" : "border-slate-200"}`}>
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-primary">{editing ? "Việc cần làm" : "Hồ sơ của bạn"}</h2>
                  <EvaluationStatusBadge status={ev.status}>{DOSSIER_STATUS_LABEL[ev.status] ?? ev.status}</EvaluationStatusBadge>
                </div>
                <p className={`mt-1 text-sm ${returned ? "text-rose-700" : "text-slate-700"}`}>
                  {returned
                    ? `Hồ sơ bị trả về${ev.returnReason ? `: ${ev.returnReason}` : ""}. Sửa rồi ký và nộp lại.`
                    : ev.status === "DRAFT" ? "Hoàn thành kê khai, sau đó ký và nộp hồ sơ."
                      : now ? `Bạn không cần làm gì thêm. Hồ sơ đang ở bước "${now.label}": ${now.waiting ?? "đang thực hiện"}.`
                        : "Đã hoàn tất: Trường đã ban hành quyết định công nhận."}
                </p>
                {deadline && (
                  <p className={`mt-1 flex items-center gap-1.5 text-sm font-medium ${left != null && left <= 3 ? "text-rose-600" : "text-slate-700"}`}>
                    <Clock3 className="h-4 w-4" />
                    Hạn {returned ? "nộp lại" : "nộp"}: {fmtDate(deadline)}{left != null && (left > 0 ? `, còn ${left} ngày` : left === 0 ? ", hết hạn hôm nay" : ", đã quá hạn")}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button size="sm" onClick={toDossier} className="gap-1.5 bg-[#21409A] text-white hover:bg-[#1b347d]">
                  {editing ? "Tiếp tục kê khai" : "Mở hồ sơ"}<ArrowRight className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => navigate(`/evaluation/workflow?periodId=${period.id}`)} className="gap-1.5 bg-white">
                  <Layers className="h-4 w-4" />Lộ trình
                </Button>
              </div>
            </div>
            <ProgressSteps steps={track.steps} current={track.current} error={returned} className="overflow-x-auto" />
          </CardContent>
        </Card>

        <div className={`grid gap-4 ${SIMPLE_SCHOOL ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
          {[
            { label: "Tự xếp loại", value: ev.status === "DRAFT" ? "—" : rating(ev.selfRating) }, // nháp: BE gán sẵn HTT mặc định, chưa phải mức tự xếp loại đã nộp
            { label: "Đơn vị xếp loại", value: rating(ev.unitRating) },
            ...(SIMPLE_SCHOOL ? [] : [{ label: "Trường xếp loại", value: rating(ev.schoolRating) }]),
          ].map((x) => (
            <Card key={x.label} className="border border-slate-200 shadow-2xs">
              <CardContent className="p-4">
                <p className="text-sm text-slate-500">{x.label}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{x.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="border border-slate-200 shadow-2xs">
          <CardHeader className="pb-2"><CardTitle className="text-base">Điều kiện danh hiệu</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {titles.map(({ key, r }) => {
              const registered = (ev.registeredTitles ?? []).includes(key);
              const reasons = r ? [...(r.failedReasons ?? []), ...(r.pendingReasons ?? [])] : [];
              return (
                <div key={key} className="flex gap-3">
                  {!r ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    : r.eligible ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {TITLE_LABEL[key]}: {!r ? "chưa có kết quả kiểm tra" : r.eligible ? "đủ điều kiện" : "chưa đủ điều kiện"}
                      {registered && <Badge variant="outline" className="ml-2 text-xs">Đã đăng ký</Badge>}
                    </p>
                    {!r?.eligible && reasons.length > 0 && <p className="text-sm text-slate-500">{reasons[0]}{reasons.length > 1 ? ` (+${reasons.length - 1} lý do khác)` : ""}</p>}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {(ev.monthlyRatings?.length ?? 0) > 0 && (
          <Card className="border border-slate-200 shadow-2xs">
            <CardHeader className="pb-2"><CardTitle className="text-base">Xếp loại 12 tháng</CardTitle></CardHeader>
            <CardContent><MonthlyRatingGrid months={ev.monthlyRatings} /></CardContent>
          </Card>
        )}
      </div>

    </div>
  );
}

// ─── Trang ───────────────────────────────────────────────────────────────────

/** Stepper of the period's stages, shown on every tab; the running stage pulses. */
function StageStrip({ period }: { period: PeriodResponseDto }) {
  const journey = useQuery({ queryKey: ["my-journey", period.id], queryFn: () => evaluationApi.getMyJourney(period.id), staleTime: 60_000 });
  const unitDone = !!journey.data?.dossierStatus && journey.data.dossierStatus !== "DRAFT" && journey.data.dossierStatus !== "RETURNED";
  // giai đoạn đi theo thời gian của đợt (chung mọi khoa): khoa nộp sớm vẫn ở bình xét tới hết hạn nộp hồ sơ đơn vị
  const items = evaluationStageItems(period).map((s) => ({ ...s, finishedEarly: unitDone && s.key === "STAGE_3_UNIT_MEETING" && s.status === "ACTIVE" }));
  return (
    <div className="mb-5 space-y-1.5">
    <ol aria-label="Các giai đoạn của đợt" className={`grid gap-3 rounded-xl border border-slate-200 bg-white px-4 py-4 md:gap-0 ${items.length === 4 ? "md:grid-cols-4" : items.length === 3 ? "md:grid-cols-3" : "md:grid-cols-5"}`}>
      {items.map((s, i) => {
        const done = s.status === "COMPLETED", active = s.status === "ACTIVE";
        return (
          <li key={s.key} aria-current={active ? "step" : undefined} className="relative flex gap-3 md:flex-col md:items-center md:text-center">
            {i < items.length - 1 && (
              <span aria-hidden className={`absolute left-[calc(50%+1.25rem)] right-[calc(-50%+1.25rem)] top-4 hidden h-0.5 rounded-full md:block ${done ? "bg-emerald-500" : "bg-slate-200"}`} />
            )}
            <span className="relative flex size-8 shrink-0 items-center justify-center">
              {active && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-[#21409A]/35 motion-reduce:hidden" />}
              <span className={`relative flex size-8 items-center justify-center rounded-full text-sm font-semibold ${done ? "bg-emerald-500 text-white" : active ? "stage-pulse bg-[#21409A] text-white" : "border-2 border-slate-200 bg-white text-slate-400"}`}>
                {done ? <Check className="size-4" /> : i + 1}
              </span>
            </span>
            <div className="min-w-0 md:mt-2 md:px-2">
              <p className={`text-sm font-semibold ${active ? "text-[#21409A]" : done ? "text-slate-900" : "text-slate-500"}`}>{s.title}</p>
              <p className="text-xs tabular-nums text-slate-500">{s.dateText}</p>
              {active && <p className="mt-0.5 text-xs font-medium text-[#21409A]">Đang diễn ra</p>}
              {s.finishedEarly && <p className="mt-0.5 text-xs font-medium text-emerald-700">Khoa đã nộp — chờ hết hạn nộp hồ sơ đơn vị</p>}
            </div>
          </li>
        );
      })}
    </ol>
    {/* trang Lộ trình không còn trên menu: vào từ đây */}
    <div className="text-right">
      <Link to={`/evaluation/workflow?periodId=${period.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-[#21409A] hover:underline">
        Xem chi tiết quy trình<ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
    </div>
  );
}

export default function EvaluationDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const school = isEmulationCouncilMember(user);
  const unit = !school && isUnitOperator(user);
  const party = isPartyCellMember(user);
  const declares = declaresEvaluation(user);
  // xem được mọi đợt đã phát hành; mặc định đợt đang mở, không có thì đợt mới nhất
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [period, setPeriod] = useState<PeriodResponseDto | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [selectedTab, setTab] = useState<string>();
  const tab = selectedTab ?? (school ? "school" : unit ? "unit" : party && !declares ? "party" : "personal");

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((list) => {
        const shown = (list ?? []).filter((p) => p.status !== "DRAFT")
          .sort((a, b) => (b.startDate ?? b.createdAt ?? "").localeCompare(a.startDate ?? a.createdAt ?? ""));
        setPeriods(shown);
        setPeriod(shown.find((p) => p.status === "OPEN") ?? shown[0] ?? null);
      })
      .catch(() => setPeriod(null))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <div className="eval-dashboard mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-12">
      <PageHeader title="Tổng quan đánh giá & thi đua" breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Tổng quan" }]} />
      {!loaded ? <Skeleton /> : !period ? (
        <div className="space-y-3 rounded-xl border border-dashed border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
          <p>Chưa có đợt đánh giá nào.</p>
          <Button variant="outline" onClick={() => navigate("/evaluation/submitted-dossiers")}>Xem hồ sơ đã nộp các đợt trước</Button>
        </div>
      ) : (
        <>
        <Tabs value={tab} onValueChange={setTab}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              {school && <TabsTrigger value="school">Toàn trường</TabsTrigger>}
              {unit && <TabsTrigger value="unit">Đơn vị của tôi</TabsTrigger>}
              {party && <TabsTrigger value="party">Chi bộ</TabsTrigger>}
              {declares && <TabsTrigger value="personal">Cá nhân</TabsTrigger>}
            </TabsList>
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <span>Đợt:</span>
              <Select value={period.id} onValueChange={(id) => setPeriod(periods.find((p) => p.id === id) ?? period)}>
                <SelectTrigger aria-label="Chọn đợt" className="h-9 w-[260px] bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {periods.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}{p.status === "OPEN" ? " (đang diễn ra)" : p.status === "ARCHIVED" || p.status === "CLOSED" ? " (đã kết thúc)" : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <StageStrip key={`stage-${period.id}`} period={period} />
          {/* thành viên Hội đồng trường (tạm thời theo đợt, không phải TC-HC): việc bỏ phiếu GĐ4 */}
          {!school && <SchoolCouncilTasks key={`council-${period.id}`} period={period} manager={false} />}
          {school && <TabsContent value="school"><SchoolView key={period.id} period={period} /></TabsContent>}
          {unit && <TabsContent value="unit"><UnitView key={period.id} period={period} /></TabsContent>}
          {party && <TabsContent value="party"><PartyView key={period.id} period={period} /></TabsContent>}
          {declares && <TabsContent value="personal"><PersonalView key={period.id} period={period} /></TabsContent>}
        </Tabs>
        </>
      )}
    </div>
  );
}
