import { StepperBar } from "@/components/common/StepperBar";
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
import { PeriodTemplatePicker } from "@/features/evaluation/PeriodTemplatePicker";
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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [createStep, setCreateStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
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
  const [createPhases, setCreatePhases] = useState<PeriodPhase[]>(defaultPhases);
  const [createTemplates, setCreateTemplates] = useState<Record<string, string>>({});
  // bước của wizard tạo đợt: Thông tin → Giai đoạn → Biểu mẫu → Xem lại
  const LAST_CREATE_STEP = 4;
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
  });

  // Form State cho Tạo Đợt Mới
  const [formData, setFormData] = useState({
    academicYear: "",
    name: "",
    guidanceDocNumber: "",
    guidanceDocDate: "",
    ...EMPTY_MILESTONES,
  });
  const pickMilestones = (d: Milestones): Milestones => ({
    ratingDeadline: d.ratingDeadline, startDate: d.startDate, personalDeadline: d.personalDeadline,
    reviewDeadline: d.reviewDeadline, unitDeadline: d.unitDeadline,
  });
  const periodName = (year: string) => `Đánh giá, phân loại viên chức và xét thi đua năm học ${year}`;

  // Tự động sinh tên đợt khi đổi năm học
  const handleAcademicYearChange = (year: string) => {
    setFormData((prev) => ({
      ...prev,
      academicYear: year,
      name: periodName(year),
    }));
  };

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
        label: "GĐ 5: Đã hoàn tất",
        step: 5,
        badgeClass: "bg-slate-50 text-slate-700 border-slate-200",
        indicatorClass: "bg-slate-400",
        color: "slate",
      };
    }
    if (p.status === "DRAFT" || p.status === "PREPARING") {
      return {
        label: p.status === "DRAFT" ? "Chưa phát hành" : "GĐ 0: Nạp điểm tháng",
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
          label: "GĐ 4: Hội đồng trường",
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
  const createStep1Valid = yearValid(formData.academicYear) && !!formData.name.trim()
    && Object.keys(guidanceErrors(formData.guidanceDocNumber, formData.guidanceDocDate)).length === 0;
  // Hạn nạp điểm < Bắt đầu < Hạn cá nhân < Hạn duyệt < Hạn đơn vị, khác ngày nhau, từ hôm nay (backend kiểm tra lại)
  const createStep2Valid = milestonesValid(pickMilestones(formData)) && phasesValid(createPhases);
  const editIsDraft = selectedPeriodForStage?.status === "DRAFT";
  const editValid = editIsDraft && milestonesValid(pickMilestones(editDeadlinesData), editOriginal) && phasesValid(editPhases)
    && yearValid(editDeadlinesData.academicYear) && !!editDeadlinesData.name.trim()
    && Object.keys(guidanceErrors(editDeadlinesData.guidanceDocNumber, editDeadlinesData.guidanceDocDate)).length === 0;
  const openCreateDialog = () => { setCreateStep(1); setCreatePhases(defaultPhases()); setCreateTemplates({}); setDialogOpen(true); };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createStep < LAST_CREATE_STEP) {
      if ((createStep === 1 && createStep1Valid) || (createStep === 2 && createStep2Valid) || createStep === 3) setCreateStep(createStep + 1);
      else toast.error(createStep === 1 ? "Nhập năm học (vd 2026-2027), tên đợt, số và ngày công văn." : "Nhập đủ 5 mốc (theo thứ tự, không trùng ngày) và sửa các mốc đang báo lỗi.");
      return;
    }
    if (!formData.academicYear || !formData.name) {
      toast.error(MSG.periodRequiredFields);
      return;
    }

    setSubmitting(true);
    try {
      await evaluationApi.createPeriod({
        academicYear: normalizeAcademicYear(formData.academicYear) ?? formData.academicYear,
        name: formData.name,
        guidanceDocNumber: formData.guidanceDocNumber.trim(),
        guidanceDocDate: new Date(formData.guidanceDocDate).toISOString(),
        ratingDeadline: ratingIso(formData.ratingDeadline),
        phases: NO_SCHOOL ? createPhases.map((p) => ({ ...p, name: p.name.trim(), description: p.description.trim() })) : undefined,
        templates: createTemplates,
        startDate: dayToIso("startDate", formData.startDate),
        personalDeadline: dayToIso("personalDeadline", formData.personalDeadline),
        reviewDeadline: dayToIso("reviewDeadline", formData.reviewDeadline),
        unitDeadline: dayToIso("unitDeadline", formData.unitDeadline),
      });
      toast.success(MSG.createPeriodSuccess);
      setDialogOpen(false);
      await loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.createPeriodFailed));
    } finally {
      setSubmitting(false);
    }
  };

  const fmtDateTime = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "—");

  const handlePublish = async (period: PeriodResponseDto) => {
    // cảnh báo (không chặn): đơn vị không có người duyệt, Đảng viên quản lý không có người nhận xét chi bộ
    const gaps = await evaluationApi.getPeriodReadiness().catch(() => [] as string[]);
    const ok = await confirm({
      title: "Phát hành đợt đánh giá?",
      description: `Hạn nạp điểm tháng: ${fmtDateTime(period.ratingDeadline)} · Bắt đầu: ${new Date(period.startDate).toLocaleDateString("vi-VN")} · `
        + `Hạn nộp cá nhân: ${fmtDateTime(period.personalDeadline)} · Hạn duyệt hồ sơ: ${fmtDateTime(period.reviewDeadline)} · `
        + `Hạn nộp đơn vị: ${fmtDateTime(period.unitDeadline)}. Thư ký các đơn vị được báo nạp điểm tháng ngay. `
        + `SAU KHI PHÁT HÀNH KHÔNG SỬA ĐƯỢC năm học, tên, công văn và lịch của đợt.`
        + (gaps.length ? ` ⚠ CẦN XỬ LÝ TRƯỚC HẠN DUYỆT (nếu không hồ sơ sẽ bị treo): ${gaps.join(" • ")}` : ""),
      confirmText: "Phát hành",
      destructive: false,
    });
    if (!ok) return;
    try {
      await evaluationApi.updatePeriodStatus(period.id, "PREPARING");
      toast.success("Đã phát hành — đang chờ các đơn vị nạp điểm tháng.");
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
        {p.status === "OPEN" ? "Đang mở" : p.status === "DRAFT" ? "Bản nháp" : p.status === "PREPARING" ? "Chuẩn bị (nạp điểm)" : "Đã kết thúc"}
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
              <Button variant="ghost" size="sm" onClick={() => handleOpenStageDialog(p, "deadlines")} className="text-slate-600" title="Sửa đợt nháp" aria-label="Sửa đợt nháp">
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
                  Tạo đợt mới, hoặc phát hành một đợt nháp trong danh sách bên dưới.
                </p>
              </div>
            </div>

            <Button
              onClick={() => openCreateDialog()}
              size="sm"
              className="gap-1.5 bg-[#21409A] hover:bg-[#1b347d] text-white shrink-0"
            >
              <Plus className="h-4 w-4" />
              Tạo đợt
            </Button>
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

      {/* ─── Modal: Tạo Đợt Đánh Giá Mới ───────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[680px]" aria-describedby={undefined}>
          <form onSubmit={handleCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-slate-900">Tạo đợt đánh giá</DialogTitle>
            </DialogHeader>
            <StepperBar steps={["Thông tin đợt", NO_SCHOOL ? "Giai đoạn & thời gian" : "Mốc thời gian", "Biểu mẫu", "Xem lại"]} current={createStep} onStep={setCreateStep}
              canGoTo={step => step === 1 || (step === 2 && createStep1Valid) || (step >= 3 && createStep1Valid && createStep2Valid)} />

            <div className="space-y-4 max-h-[60vh] overflow-y-auto">
              {createStep === 1 && <div className="space-y-3">

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="academicYear" className="text-xs font-semibold text-slate-700">
                      Năm học <span className="text-red-600">*</span>
                    </Label>
                    <Input
                      id="academicYear"
                      value={formData.academicYear}
                      onChange={(e) => handleAcademicYearChange(e.target.value)}
                      onBlur={(e) => { const y = normalizeAcademicYear(e.target.value); if (y) handleAcademicYearChange(y); }}
                      placeholder="VD: 2026-2027"
                      className="text-xs mt-1"
                      required
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <Label htmlFor="name" className="text-xs font-semibold text-slate-700">
                      Tên đợt <span className="text-red-600">*</span>
                    </Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Đánh giá, phân loại viên chức năm học..."
                      className="text-xs mt-1"
                      required
                    />
                  </div>
                </div>
                {formData.academicYear.trim() && !yearValid(formData.academicYear) && (
                  <p role="alert" className="text-xs text-red-600">Năm học gồm hai năm liền nhau, ví dụ 2026-2027.</p>
                )}
                <GuidanceFields idPrefix="create-guidance" number={formData.guidanceDocNumber} date={formData.guidanceDocDate}
                  showErrors={!!(formData.guidanceDocNumber || formData.guidanceDocDate)}
                  onChange={(g) => setFormData({ ...formData, guidanceDocNumber: g.number, guidanceDocDate: g.date })} />
                <p className="text-xs text-slate-500">In vào Tờ trình (Mẫu 1) của các đơn vị: "Thực hiện Công văn số … ngày …".</p>
              </div>}

              {createStep === 2 && <div className="space-y-3">
                <p className="text-xs text-slate-500">Chọn lần lượt từng ngày (từ hôm nay trở đi, ngày sau phải sau ngày trước); hạn tính đến hết ngày đó.</p>
                {NO_SCHOOL ? (
                  <PhaseFields idPrefix="create" value={pickMilestones(formData)} onChange={(m) => setFormData({ ...formData, ...m })}
                    phases={createPhases} onPhasesChange={setCreatePhases} />
                ) : (
                  <MilestoneFields idPrefix="create" value={pickMilestones(formData)}
                    onChange={(m) => setFormData({ ...formData, ...m })} />
                )}
              </div>}

              {createStep === 3 && <PeriodTemplatePicker value={createTemplates} onChange={setCreateTemplates} />}

              {createStep === 4 && (
                <div className="space-y-3">
                  <dl className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-2">
                    <div><dt className="text-xs text-slate-500">Năm học</dt><dd className="font-semibold text-[#21409A]">{formData.academicYear}</dd></div>
                    <div><dt className="text-xs text-slate-500">Tên đợt</dt><dd className="font-medium text-slate-900">{formData.name}</dd></div>
                    <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Công văn hướng dẫn</dt>
                      <dd className="font-medium text-slate-900">Số {formData.guidanceDocNumber} ngày {formData.guidanceDocDate ? new Date(formData.guidanceDocDate).toLocaleDateString("vi-VN") : ""}</dd></div>
                  </dl>
                  <PhaseTimeline title="Các giai đoạn" progress={0} items={evaluationStageItems({
                    id: "new", academicYear: formData.academicYear, name: formData.name, status: "DRAFT", createdAt: "",
                    ratingDeadline: formData.ratingDeadline, startDate: formData.startDate, personalDeadline: formData.personalDeadline, reviewDeadline: formData.reviewDeadline, unitDeadline: formData.unitDeadline,
                    phases: NO_SCHOOL ? createPhases : null,
                  })} />
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => (createStep > 1 ? setCreateStep(createStep - 1) : setDialogOpen(false))}>
                {createStep > 1 ? "Quay lại" : "Hủy"}
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                loading={submitting}
                size="sm"
                className="bg-[#21409A] hover:bg-[#1b347d] text-white font-semibold"
              >
                {createStep < LAST_CREATE_STEP ? "Tiếp theo" : submitting ? "Đang lưu..." : "Tạo đợt"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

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
                      <p className="text-xs text-slate-500">Ra quyết định khen thưởng và đóng đợt đánh giá.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_4_COUNCIL_APPRAISAL", "END_STAGE", "Hoàn tất toàn đợt")}
                        className="w-full gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Hoàn tất & đóng đợt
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
