import { PhaseTimeline } from "@/components/common/PhaseTimeline";
import { evaluationProgress, evaluationStageItems } from "@/features/evaluation/stages";
import { StatKpiCard } from "@/features/dashboard/components/StatKpiCard";
import { useState, useEffect, useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { DataTableCard } from "@/components/common/DataTableCard";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { DataTable, type ColumnDef } from "@/components/common/DataTable";
import { TableActions } from "@/components/common/TableActions";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  Clock,
  Lock,
  Unlock,
  FastForward,
  Pencil,
  RotateCcw,
  CheckCircle2,
  Plus,
  Layers,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto } from "@/services/evaluation.types";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn, getErrorMessage } from "@/lib/utils";
import { EVALUATION_ADMIN_MESSAGES as MSG } from "@/constants/messages-evaluation-admin";
import { GuidanceFields, MilestoneFields, PhaseFields } from "@/features/evaluation/periodForm";
import { NO_SCHOOL } from "@/features/evaluation/schoolMode";
import { defaultPhases } from "@/features/evaluation/stages";
import { PeriodCreateWizard } from "@/features/evaluation/PeriodCreateWizard";
import type { PeriodPhase } from "@/services/evaluation.types";
import { useEvaluationDevTools } from "@/features/evaluation/useEvaluationDevTools";
import { EMPTY_MILESTONES, dayToIso, guidanceErrors, isoToDay, milestonesValid, normalizeAcademicYear, type Milestones } from "@/features/evaluation/periodMilestones";

// 5 Giai đoạn chuẩn theo quy chế IUH

export default function EvaluationPeriodsPage() {
  const navigate = useNavigate();
  // công cụ kiểm thử (dời mốc nhảy giai đoạn): chỉ khi bật APP_TEST_TOOLS_ENABLED
  const devTools = useEvaluationDevTools();

  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [, setLoading] = useState(false);
  // tạo đợt: trang wizard (giống tạo đợt sáng kiến) thay cho danh sách
  const [creating, setCreating] = useState(false);
  // sửa đợt nháp: mở lại wizard tạo đợt, điền sẵn dữ liệu đã lưu
  const [editingPeriod, setEditingPeriod] = useState<PeriodResponseDto | null>(null);
  const [confirm, confirmDialog] = useConfirmDialog();

  // Filters & Views
  // management table: searched, filtered and paged by the server (newest first)
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "DRAFT" | "OPEN" | "CLOSED">("ALL");
  const [tablePage, setTablePage] = useState(0);
  const [tablePageSize, setTablePageSize] = useState(10);
  const table = useQuery({
    queryKey: ["evaluation-periods-page", keyword, statusFilter, tablePage, tablePageSize],
    queryFn: () => evaluationApi.searchPeriods({ keyword: keyword || undefined, status: statusFilter === "ALL" ? undefined : statusFilter, page: tablePage, size: tablePageSize }),
    placeholderData: keepPreviousData,
  });

  // Stage Control & Deadline Edit State
  const [stageDialogOpen, setStageDialogOpen] = useState(false);
  const [selectedPeriodForStage, setSelectedPeriodForStage] = useState<PeriodResponseDto | null>(null);
  const [executingStageAction, setExecutingStageAction] = useState(false);
  const [activeStageDialogTab, setActiveStageDialogTab] = useState<"stages" | "deadlines">("stages");
  const [editOriginal, setEditOriginal] = useState<Milestones>(EMPTY_MILESTONES);
  // thẻ giai đoạn (tên, mô tả) — deploy_v6
  const [editPhases, setEditPhases] = useState<PeriodPhase[]>(defaultPhases);
  const phasesValid = (list: PeriodPhase[]) => !NO_SCHOOL || list.every((p) => p.name.trim());
  /** Hạn nạp điểm không còn nhập (NO_SCHOOL): không gửi, backend tự đặt. */
  const ratingIso = (day: string) => (NO_SCHOOL || !day ? undefined : dayToIso("ratingDeadline", day));
  const [editDeadlinesData, setEditDeadlinesData] = useState({
    academicYear: "",
    name: "",
    guidanceDocNumber: "",
    guidanceDocDate: "",
    ratingDeadline: "",
    startDate: "",
    personalDeadline: "",
    reviewDeadline: "",
    unitDeadline: "",
    endDate: "",
  });

  const pickMilestones = (d: Milestones): Milestones => ({
    ratingDeadline: d.ratingDeadline, startDate: d.startDate, personalDeadline: d.personalDeadline,
    reviewDeadline: d.reviewDeadline, unitDeadline: d.unitDeadline, endDate: d.endDate,
  });
  const periodName = (year: string) => `Đánh giá, phân loại viên chức và xét thi đua năm học ${year}`;

  const loadPeriods = async () => {
    setLoading(true);
    try {
      const data = await evaluationApi.getPeriods();
      setPeriods(data || []);
      void table.refetch();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.loadPeriodsFailed));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPeriods();
  }, []);

  // Chỉ lấy đợt thực sự đang mở (OPEN), KHÔNG fallback sang đợt đã đóng để tránh nhầm lẫn
  const activePeriod = useMemo(() => {
    return periods.find((p) => p.status === "OPEN") || null;
  }, [periods]);


  // Thông tin giai đoạn hiển thị
  const getStageInfo = (p: PeriodResponseDto) => {
    if (p.status === "CLOSED" || p.status === "ARCHIVED") {
      return {
        label: NO_SCHOOL ? "Đã kết thúc" : "GĐ 5: Đã hoàn tất",
        step: NO_SCHOOL ? 4 : 5,
        badgeClass: "bg-slate-50 text-slate-700 border-slate-200",
        indicatorClass: "bg-slate-400",
        color: "slate",
      };
    }
    if (p.status === "DRAFT" || p.status === "PREPARING") {
      return {
        label: p.status === "DRAFT" ? "Chưa phát hành" : NO_SCHOOL ? "Chờ ngày bắt đầu" : "GĐ 0: Nạp điểm tháng",
        step: 0,
        badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
        indicatorClass: "bg-amber-400",
        color: "amber",
      };
    }
    const stage = p.activeStage || "STAGE_1_INDIVIDUAL";
    switch (stage) {
      case "STAGE_1_INDIVIDUAL":
        return {
          label: "GĐ 1: Cá nhân kê khai",
          step: 1,
          badgeClass: "bg-blue-50 text-[#21409A] border-blue-200",
          indicatorClass: "bg-[#21409A]",
          color: "blue",
        };
      case "STAGE_2_PARTY_REVIEW":
        return {
          label: "GĐ 2: Chi bộ nhận xét & duyệt hồ sơ",
          step: 2,
          badgeClass: "bg-blue-50 text-[#21409A] border-blue-200",
          indicatorClass: "bg-[#21409A]",
          color: "purple",
        };
      case "STAGE_3_UNIT_MEETING":
        return {
          label: "GĐ 3: Đơn vị họp bình xét",
          step: 3,
          badgeClass: "bg-blue-50 text-[#21409A] border-blue-200",
          indicatorClass: "bg-[#21409A]",
          color: "amber",
        };
      case "STAGE_4_COUNCIL_APPRAISAL":
        return {
          label: NO_SCHOOL ? "GĐ 4: Công bố" : "GĐ 4: Hội đồng trường",
          step: 4,
          badgeClass: "bg-blue-50 text-[#21409A] border-blue-200",
          indicatorClass: "bg-[#21409A]",
          color: "indigo",
        };
      case "STAGE_5_DECISION_ARCHIVE":
        return {
          label: "GĐ 5: Quyết định khen thưởng",
          step: 5,
          badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
          indicatorClass: "bg-emerald-600",
          color: "emerald",
        };
      default:
        return {
          label: stage,
          step: 1,
          badgeClass: "bg-slate-50 text-slate-700 border-slate-200",
          indicatorClass: "bg-slate-500",
          color: "slate",
        };
    }
  };

  // Tính số ngày còn lại đến hạn chót kế tiếp
  const getNextDeadlineInfo = (p?: PeriodResponseDto | null) => {
    if (!p) return { label: "Chưa thiết lập", diffDays: 0, isPassed: true };
    const now = new Date();
    const personalDl = p.personalDeadline ? new Date(p.personalDeadline) : null;
    const reviewDl = p.reviewDeadline ? new Date(p.reviewDeadline) : null;
    const unitDl = p.unitDeadline ? new Date(p.unitDeadline) : null;

    let targetDate: Date | null = null;
    let targetLabel = "";

    if (personalDl && now <= personalDl) {
      targetDate = personalDl;
      targetLabel = "Hạn nộp Cá nhân";
    } else if (reviewDl && now <= reviewDl) {
      targetDate = reviewDl;
      targetLabel = "Hạn duyệt hồ sơ (chốt DS bình xét)";
    } else if (unitDl && now <= unitDl) {
      targetDate = unitDl;
      targetLabel = "Hạn nộp Đơn vị";
    } else {
      return { label: "Giai đoạn cấp Trường", diffDays: 0, isPassed: true, targetDate: null };
    }

    const diffMs = targetDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return {
      label: targetLabel,
      diffDays,
      isPassed: false,
      targetDate,
    };
  };

  const handleOpenStageDialog = (p: PeriodResponseDto, initialTab: "stages" | "deadlines" = "stages") => {
    setSelectedPeriodForStage(p);
    const toDateInputFormat = (dStr?: string) => {
      if (!dStr) return "";
      const d = new Date(dStr);
      return d.toISOString().slice(0, 10);
    };

    const saved: Milestones = {
      ratingDeadline: isoToDay(p.ratingDeadline),
      startDate: isoToDay(p.startDate),
      personalDeadline: isoToDay(p.personalDeadline),
      reviewDeadline: isoToDay(p.reviewDeadline),
      unitDeadline: isoToDay(p.unitDeadline),
      endDate: isoToDay(p.endDate),
    };
    setEditOriginal(saved);
    setEditPhases(defaultPhases().map((d) => ({ ...d, ...(p.phases ?? []).find((x) => x.key === d.key) })));
    setEditDeadlinesData({
      academicYear: p.academicYear || "",
      name: p.name || "",
      guidanceDocNumber: p.guidanceDocNumber || "",
      guidanceDocDate: toDateInputFormat(p.guidanceDocDate),
      ...saved,
    });
    setActiveStageDialogTab(p.status === "DRAFT" ? "deadlines" : initialTab === "deadlines" ? "stages" : initialTab);
    setStageDialogOpen(true);
  };

  const handleExecuteStageAction = async (stage: string, action = "END_STAGE", note = "") => {
    if (!selectedPeriodForStage) return;
    // GĐ4 là giai đoạn cuối: kết thúc = đóng đợt — luôn hỏi lại
    if (stage === "STAGE_4_COUNCIL_APPRAISAL" && action === "END_STAGE" && !(await confirm({
      title: "Kết thúc đợt ngay?",
      description: "Chốt ngay mọi khoa còn chờ Hội đồng trường (chưa đủ phiếu theo quy tắc ≥ 50%, 0 phiếu = Trường từ chối) và kết thúc đợt. Không mở lại được.",
      confirmText: "Kết thúc đợt",
      destructive: true,
    }))) return;
    setExecutingStageAction(true);
    try {
      await evaluationApi.endStageEarly(selectedPeriodForStage.id, {
        stage,
        action: action as any,
        note,
      });
      toast.success(MSG.updateStageSuccess);
      setStageDialogOpen(false);
      await loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.updateStageFailed));
    } finally {
      setExecutingStageAction(false);
    }
  };

  const handleSaveDeadlines = async () => {
    if (!selectedPeriodForStage) return;
    setExecutingStageAction(true);
    try {
      // chỉ đợt nháp sửa được (đã phát hành thì lịch cố định)
      await evaluationApi.updatePeriod(selectedPeriodForStage.id, {
        academicYear: normalizeAcademicYear(editDeadlinesData.academicYear) ?? (editDeadlinesData.academicYear.trim() || undefined),
        name: editDeadlinesData.name.trim() || undefined,
        guidanceDocNumber: editDeadlinesData.guidanceDocNumber.trim() || undefined,
        guidanceDocDate: editDeadlinesData.guidanceDocDate ? new Date(editDeadlinesData.guidanceDocDate).toISOString() : undefined,
        ratingDeadline: ratingIso(editDeadlinesData.ratingDeadline),
        phases: NO_SCHOOL ? editPhases.map((p) => ({ ...p, name: p.name.trim(), description: p.description.trim() })) : undefined,
        startDate: editDeadlinesData.startDate ? dayToIso("startDate", editDeadlinesData.startDate) : undefined,
        personalDeadline: editDeadlinesData.personalDeadline ? dayToIso("personalDeadline", editDeadlinesData.personalDeadline) : undefined,
        reviewDeadline: editDeadlinesData.reviewDeadline ? dayToIso("reviewDeadline", editDeadlinesData.reviewDeadline) : undefined,
        unitDeadline: editDeadlinesData.unitDeadline ? dayToIso("unitDeadline", editDeadlinesData.unitDeadline) : undefined,
        endDate: editDeadlinesData.endDate ? dayToIso("endDate", editDeadlinesData.endDate) : undefined,
      });
      toast.success(MSG.saveDeadlinesSuccess);
      setStageDialogOpen(false);
      await loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.saveDeadlinesFailed));
    } finally {
      setExecutingStageAction(false);
    }
  };

  const yearValid = (y: string) => normalizeAcademicYear(y) !== null;
  const editIsDraft = selectedPeriodForStage?.status === "DRAFT";
  const editValid = editIsDraft && milestonesValid(pickMilestones(editDeadlinesData), editOriginal) && phasesValid(editPhases)
    && yearValid(editDeadlinesData.academicYear) && !!editDeadlinesData.name.trim()
    && Object.keys(guidanceErrors(editDeadlinesData.guidanceDocNumber, editDeadlinesData.guidanceDocDate)).length === 0;
  const openCreateDialog = () => setCreating(true);

  const fmtDateTime = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "—");

  const handlePublish = async (period: PeriodResponseDto) => {
    // cảnh báo (không chặn): đơn vị không có người duyệt, Đảng viên quản lý không có người nhận xét chi bộ
    const gaps = await evaluationApi.getPeriodReadiness().catch(() => [] as string[]);
    const ok = await confirm({
      title: "Phát hành đợt đánh giá?",
      description: (
        <div className="space-y-3">
          <p className="font-medium text-slate-900">{period.name} <span className="font-normal text-slate-500">· {period.academicYear}</span></p>
          <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {([
              // NO_SCHOOL: nạp điểm tháng không còn là giai đoạn — hạn nạp điểm do backend tự đặt, không hiển thị
              ...(NO_SCHOOL ? [] : [["Hạn nạp điểm tháng", fmtDateTime(period.ratingDeadline)]] as const),
              ["Bắt đầu", fmtDateTime(period.startDate)],
              ["Hạn nộp cá nhân", fmtDateTime(period.personalDeadline)],
              ["Hạn duyệt hồ sơ", fmtDateTime(period.reviewDeadline)],
              ["Hạn nộp hồ sơ đơn vị", fmtDateTime(period.unitDeadline)],
            ] as const).map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3 px-3 py-1.5">
                <dt className="text-slate-600">{label}</dt>
                <dd className="font-medium tabular-nums text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p>{NO_SCHOOL ? "Đợt tự mở cho viên chức kê khai vào ngày bắt đầu." : "Thư ký các đơn vị được báo nạp điểm tháng ngay sau khi phát hành."}</p>
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
            Sau khi phát hành <strong>không sửa được</strong> năm học, tên, công văn, lịch và biểu mẫu của đợt.
          </p>
          {gaps.length > 0 && (
            <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
              <p className="font-semibold">Cần xử lý trước hạn duyệt hồ sơ (nếu không hồ sơ sẽ bị treo):</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">{gaps.map((g) => <li key={g}>{g}</li>)}</ul>
            </div>
          )}
        </div>
      ),
      confirmText: "Phát hành",
      destructive: false,
    });
    if (!ok) return;
    try {
      await evaluationApi.updatePeriodStatus(period.id, "PREPARING");
      toast.success(NO_SCHOOL ? "Đã phát hành — đợt tự mở vào ngày bắt đầu." : "Đã phát hành — đang chờ các đơn vị nạp điểm tháng.");
      await loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.updatePeriodStatusFailed));
    }
  };

  const nextDeadline = getNextDeadlineInfo(activePeriod);

  const periodColumns: ColumnDef<PeriodResponseDto>[] = [
    { header: "Năm học", cell: p => <span className="whitespace-nowrap font-semibold text-[#21409A]">{p.academicYear}</span> },
    { header: "Tên đợt", className: "max-w-xs", cell: p => (
      <div>
        <div className="truncate font-medium text-slate-900" title={p.name}>{p.name}</div>
        <div className="text-xs text-slate-500">Bắt đầu {new Date(p.startDate).toLocaleDateString("vi-VN")}</div>
      </div>
    ) },
    { header: "Trạng thái", cell: p => (
      <Badge variant={p.status === "OPEN" ? "success" : p.status === "DRAFT" ? "secondary" : "outline"} className={cn("whitespace-nowrap text-xs", p.status === "PREPARING" && "border-amber-200 bg-amber-50 text-amber-700")}>
        {p.status === "OPEN" ? "Đang mở" : p.status === "DRAFT" ? "Bản nháp" : p.status === "PREPARING" ? (NO_SCHOOL ? "Chờ mở" : "Chuẩn bị (nạp điểm)") : "Đã kết thúc"}
      </Badge>
    ) },
    { header: "Giai đoạn", cell: p => { const info = getStageInfo(p); return <Badge variant="outline" className={cn("whitespace-nowrap text-xs", info.badgeClass)}>{info.label}</Badge>; } },
    { header: "Hạn cá nhân", cell: p => <span className="whitespace-nowrap text-xs">{new Date(p.personalDeadline).toLocaleDateString("vi-VN")}</span> },
    { header: "Hạn duyệt", cell: p => <span className="whitespace-nowrap text-xs">{p.reviewDeadline ? new Date(p.reviewDeadline).toLocaleDateString("vi-VN") : "—"}</span> },
    { header: "Hạn đơn vị", cell: p => <span className="whitespace-nowrap text-xs">{new Date(p.unitDeadline).toLocaleDateString("vi-VN")}</span> },
    { header: "Thao tác", align: "right", cell: p => (
        <TableActions>
          {p.status === "DRAFT" ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => setEditingPeriod(p)} className="text-slate-600" title="Sửa đợt nháp" aria-label="Sửa đợt nháp">
                <Pencil className="h-4 w-4" />
              </Button>
              <Button size="sm" onClick={() => handlePublish(p)} className="gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-700">
                <Unlock className="h-4 w-4" />Phát hành
              </Button>
            </>
          ) : (
            <>
              {devTools && (p.status === "PREPARING" || p.status === "OPEN") && (
                <Button variant="ghost" size="sm" onClick={() => handleOpenStageDialog(p, "stages")} className="text-[#21409A]" title="Chuyển giai đoạn (kiểm thử)" aria-label="Chuyển giai đoạn (kiểm thử)">
                  <FastForward className="h-4 w-4" />
                </Button>
              )}
              {p.status === "PREPARING" && (
                <span className="whitespace-nowrap text-xs text-slate-500" title="Tự mở lúc 00:00 ngày bắt đầu">
                  Mở {new Date(p.startDate).toLocaleDateString("vi-VN")}
                </span>
              )}
            </>
          )}
        </TableActions>
    ) },
  ];

  const openCount = periods.filter((p) => p.status === "OPEN").length;
  const closedCount = periods.filter((p) => p.status === "CLOSED" || p.status === "ARCHIVED").length;
  const draftCount = periods.filter((p) => p.status === "DRAFT").length;

  if (creating || editingPeriod) {
    const close = () => { setCreating(false); setEditingPeriod(null); };
    return (
      <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-4 pb-16">
        <PeriodCreateWizard key={editingPeriod?.id ?? "new"} editing={editingPeriod ?? undefined}
          onCancel={close} onCreated={() => { close(); void loadPeriods(); }} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Đợt đánh giá" }]}
        title="Quản lý đợt đánh giá"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate("/evaluation/workflow")} className="gap-1.5 text-slate-700">
              <Layers className="h-4 w-4" />
              Xem quy trình
            </Button>
            <Button size="sm" onClick={() => openCreateDialog()} className="gap-1.5 bg-[#21409A] hover:bg-[#1b347d] text-white">
              <Plus className="h-4 w-4" />
              Tạo đợt
            </Button>
          </>
        }
      />

      {/* ─── Metric Cards ────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatKpiCard compact title="Đợt đang mở" value={activePeriod ? activePeriod.academicYear : "Không có"} icon={Calendar} colorTheme="blue"
          subtitle={activePeriod?.name} />
        <StatKpiCard compact title="Giai đoạn hiện tại" value={activePeriod ? getStageInfo(activePeriod).label : "—"} icon={FastForward} colorTheme="cyan" />
        <StatKpiCard compact title="Mốc hạn kế tiếp" value={activePeriod ? nextDeadline.label : "—"} icon={Clock} colorTheme="amber"
          alert={!!activePeriod && !!nextDeadline.targetDate && !nextDeadline.isPassed && nextDeadline.diffDays <= 3}
          subtitle={activePeriod && nextDeadline.targetDate
            ? `${nextDeadline.isPassed ? "Đã qua" : `Còn ${nextDeadline.diffDays} ngày`} · ${new Date(nextDeadline.targetDate).toLocaleDateString("vi-VN")}`
            : undefined} />
        <StatKpiCard compact title="Tổng số đợt" value={periods.length} icon={Layers} colorTheme="slate"
          subtitle={`${openCount} đang mở · ${draftCount} nháp · ${closedCount} đã đóng`} />
      </div>

      {/* ─── Active Period ────────────────────────── */}
      {activePeriod ? (
        <Card className="border border-slate-200 bg-white shadow-xs overflow-hidden">
          <CardHeader className="border-b border-slate-200 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2">
                  <Badge variant="iuh" className="text-xs">
                    Năm học {activePeriod.academicYear}
                  </Badge>
                  <Badge variant="success" className="text-xs">
                    Đang mở
                  </Badge>
                </div>
                <CardTitle className="text-base font-semibold">{activePeriod.name}</CardTitle>
                <p className="text-xs text-slate-500">
                  Bắt đầu {new Date(activePeriod.startDate).toLocaleDateString("vi-VN")} · kết thúc khi ban hành quyết định khen thưởng
                </p>
              </div>

              {devTools && <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => handleOpenStageDialog(activePeriod, "stages")}
                  className="gap-1.5 bg-[#21409A] hover:bg-[#1b347d] text-white"
                >
                  <FastForward className="h-4 w-4" />
                  Chuyển giai đoạn (kiểm thử)
                </Button>
              </div>}
            </div>
          </CardHeader>

        </Card>
      ) : null}
      {activePeriod && <PhaseTimeline items={evaluationStageItems(activePeriod)} progress={evaluationProgress(activePeriod)} />}
      {activePeriod ? null : (
        <Card className="border border-slate-200 bg-slate-50 shadow-xs">
          <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-semibold text-sm text-slate-900">Chưa có đợt đánh giá đang mở</h3>
                <p className="text-xs text-slate-500">
                  Bấm "Tạo đợt" ở đầu trang, hoặc phát hành một đợt nháp trong danh sách bên dưới.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <DataTableCard
        title="Danh sách đợt đánh giá"
        icon={Layers}
        totalCount={table.data?.totalElements ?? 0}
        toolbar={
          <DataTableToolbar
            searchPlaceholder="Tìm năm học hoặc tên đợt…"
            searchValue={keyword}
            onSearch={(value: string) => { setKeyword(value); setTablePage(0); }}
            hasActiveFilters={!!keyword || statusFilter !== "ALL"}
            onReset={() => { setKeyword(""); setStatusFilter("ALL"); setTablePage(0); }}
            filters={
              <Select value={statusFilter} onValueChange={v => { setStatusFilter(v as typeof statusFilter); setTablePage(0); }}>
                <SelectTrigger className="h-9 w-full bg-white text-xs sm:w-44" aria-label="Trạng thái đợt"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">Tất cả trạng thái</SelectItem>
                  <SelectItem value="DRAFT" className="text-xs">Bản nháp</SelectItem>
                  <SelectItem value="OPEN" className="text-xs">Đang mở</SelectItem>
                  <SelectItem value="CLOSED" className="text-xs">Đã kết thúc</SelectItem>
                </SelectContent>
              </Select>
            }
          />
        }
      >
        <DataTable
          columns={periodColumns}
          data={table.data?.content ?? []}
          keyExtractor={p => p.id}
          isLoading={table.isLoading}
          isError={table.isError}
          emptyMessage={keyword || statusFilter !== "ALL" ? "Không có đợt phù hợp với bộ lọc" : "Chưa có đợt đánh giá nào"}
          pagination={{
            page: tablePage,
            totalPages: table.data?.totalPages ?? 0,
            totalElements: table.data?.totalElements ?? 0,
            pageSize: tablePageSize,
            onPageChange: setTablePage,
            onPageSizeChange: size => { setTablePageSize(size); setTablePage(0); },
            pageSizeOptions: [5, 10, 20, 50],
          }}
        />
      </DataTableCard>

      {/* ─── Modal: Điều Phối Giai Đoạn & Sửa Mốc Thời Gian ────────────────── */}
      <Dialog open={stageDialogOpen} onOpenChange={setStageDialogOpen}>
        <DialogContent className="sm:max-w-[650px]" aria-describedby={undefined}>
          {selectedPeriodForStage && (
            <div className="space-y-4">
              <DialogHeader>
                <div className="flex items-center justify-between gap-2 pr-6">
                  <DialogTitle className="text-base font-semibold text-slate-900">Điều phối đợt đánh giá</DialogTitle>
                  <Badge variant="iuh" className="text-xs shrink-0">
                    Năm học {selectedPeriodForStage.academicYear}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 line-clamp-1">{selectedPeriodForStage.name}</p>
              </DialogHeader>

              <div className="flex items-center gap-2 text-xs text-slate-600">
                Giai đoạn hiện tại:
                <Badge variant="outline" className={cn("text-xs", getStageInfo(selectedPeriodForStage).badgeClass)}>
                  {getStageInfo(selectedPeriodForStage).label}
                </Badge>
              </div>

              <Tabs
                value={activeStageDialogTab}
                onValueChange={(v) => setActiveStageDialogTab(v as "stages" | "deadlines")}
              >
                <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-lg">
                  {editIsDraft ? (
                    <TabsTrigger value="deadlines" className="rounded-md text-xs font-semibold">
                      Sửa đợt nháp
                    </TabsTrigger>
                  ) : (
                    <TabsTrigger value="stages" className="rounded-md text-xs font-semibold">
                      Chuyển giai đoạn (kiểm thử)
                    </TabsTrigger>
                  )}
                </TabsList>

                <TabsContent value="stages" className="mt-4 max-h-[55vh] overflow-y-auto space-y-4">
                  <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    Công cụ kiểm thử: dời mốc để nhảy / mở lại giai đoạn. Nghiệp vụ thật không sửa được lịch sau khi phát hành — sẽ ẩn khi lên production.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 border border-slate-200 rounded-lg bg-white space-y-2 shadow-2xs">
                      <div className="font-semibold text-sm text-slate-900">Cá nhân kê khai</div>
                      <p className="text-xs text-slate-500">Chốt hạn nộp Mẫu 01/02, chuyển sang Chi bộ & đơn vị rà soát.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_1_INDIVIDUAL", "END_STAGE", "Kết thúc sớm GĐ 1")}
                        className="w-full gap-1.5"
                      >
                        <FastForward className="h-4 w-4" />
                        Chuyển sang GĐ 2
                      </Button>
                    </div>

                    <div className="p-3.5 border border-slate-200 rounded-lg bg-white space-y-2 shadow-2xs">
                      <div className="font-semibold text-sm text-slate-900">Chi bộ nhận xét &amp; duyệt hồ sơ</div>
                      <p className="text-xs text-slate-500">Chốt danh sách bình xét (chỉ hồ sơ đã duyệt), chuyển sang đơn vị họp bỏ phiếu.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_2_PARTY_REVIEW", "END_STAGE", "Kết thúc sớm GĐ 2")}
                        className="w-full gap-1.5"
                      >
                        <FastForward className="h-4 w-4" />
                        Chuyển sang GĐ 3
                      </Button>
                    </div>

                    <div className="p-3.5 border border-slate-200 rounded-lg bg-white space-y-2 shadow-2xs">
                      <div className="font-semibold text-sm text-slate-900">Đơn vị bình xét</div>
                      <p className="text-xs text-slate-500">Chốt hồ sơ cấp khoa/phòng, chuyển lên Hội đồng trường.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_3_UNIT_MEETING", "END_STAGE", "Kết thúc sớm GĐ 3")}
                        className="w-full gap-1.5"
                      >
                        <FastForward className="h-4 w-4" />
                        Chuyển sang GĐ 4
                      </Button>
                    </div>

                    <div className="p-3.5 border border-slate-200 rounded-lg bg-white space-y-2 shadow-2xs">
                      <div className="font-semibold text-sm text-slate-900">Hội đồng trường</div>
                      <p className="text-xs text-slate-500">Kết thúc sớm Công bố: chốt các khoa còn lại (chưa đủ phiếu theo quy tắc ≥ 50%, 0 phiếu = Trường từ chối) và đóng đợt.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_4_COUNCIL_APPRAISAL", "END_STAGE", "Hoàn tất toàn đợt")}
                        className="w-full gap-1.5 border-red-300 text-red-700 hover:bg-red-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Kết thúc đợt
                      </Button>
                    </div>
                  </div>

                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                    <div className="text-sm font-semibold text-amber-700">Mở lại giai đoạn</div>
                    <p className="text-xs text-amber-700">Mở lại sẽ gia hạn để nộp bổ sung (GĐ 1, GĐ 3: 7 ngày; GĐ 2: 5 ngày — mở lại danh sách bình xét).</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_1_INDIVIDUAL", "REOPEN_STAGE", "Mở lại GĐ 1")}
                        className="gap-1.5 bg-white text-slate-700"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Mở lại GĐ 1
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_2_PARTY_REVIEW", "REOPEN_STAGE", "Mở lại GĐ 2")}
                        className="gap-1.5 bg-white text-slate-700"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Mở lại GĐ 2
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_3_UNIT_MEETING", "REOPEN_STAGE", "Mở lại GĐ 3")}
                        className="gap-1.5 bg-white text-slate-700"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Mở lại GĐ 3
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="deadlines" className="mt-4 max-h-[55vh] overflow-y-auto space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="editYear" className="text-xs font-semibold text-slate-700">Năm học</Label>
                      <Input id="editYear" value={editDeadlinesData.academicYear} placeholder="VD: 2026-2027"
                        onBlur={(e) => { const y = normalizeAcademicYear(e.target.value); if (y) setEditDeadlinesData((d) => ({ ...d, academicYear: y, name: periodName(y) })); }}
                        onChange={(e) => setEditDeadlinesData({ ...editDeadlinesData, academicYear: e.target.value, name: periodName(e.target.value) })}
                        className="text-xs" />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="editName" className="text-xs font-semibold text-slate-700">Tên đợt</Label>
                      <Input id="editName" value={editDeadlinesData.name}
                        onChange={(e) => setEditDeadlinesData({ ...editDeadlinesData, name: e.target.value })}
                        className="text-xs" />
                    </div>
                  </div>
                  {editDeadlinesData.academicYear.trim() && !yearValid(editDeadlinesData.academicYear) && (
                    <p role="alert" className="text-xs text-red-600">Năm học gồm hai năm liền nhau, ví dụ 2026-2027.</p>
                  )}
                  <GuidanceFields idPrefix="edit-guidance" number={editDeadlinesData.guidanceDocNumber} date={editDeadlinesData.guidanceDocDate}
                    onChange={(g) => setEditDeadlinesData({ ...editDeadlinesData, guidanceDocNumber: g.number, guidanceDocDate: g.date })} />
                  {NO_SCHOOL ? (
                    <PhaseFields idPrefix="edit" value={pickMilestones(editDeadlinesData)} original={editOriginal} sequential={false}
                      onChange={(m) => setEditDeadlinesData({ ...editDeadlinesData, ...m })} phases={editPhases} onPhasesChange={setEditPhases} />
                  ) : (
                    <MilestoneFields idPrefix="edit" value={pickMilestones(editDeadlinesData)}
                      original={editOriginal} sequential={false}
                      onChange={(m) => setEditDeadlinesData({ ...editDeadlinesData, ...m })} />
                  )}

                  <div className="pt-2 flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSaveDeadlines}
                      disabled={executingStageAction || !editValid}
                      className="bg-[#21409A] hover:bg-[#1b347d] text-white font-semibold"
                    >
                      {executingStageAction ? "Đang lưu..." : "Lưu thay đổi"}
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStageDialogOpen(false)}
                  disabled={executingStageAction}
                >
                  Đóng
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {confirmDialog}
    </div>
  );
}
