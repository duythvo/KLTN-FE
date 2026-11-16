import { useState, useEffect, useMemo } from "react";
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
  Search,
  LayoutGrid,
  Table as TableIcon,
  ShieldCheck,
  Award,
  Users,
  FileText,
  Layers,
  CheckCircle,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, PeriodStatus } from "@/services/evaluation.types";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn, getErrorMessage } from "@/lib/utils";
import { EVALUATION_ADMIN_MESSAGES as MSG } from "@/constants/messages-evaluation-admin";

// 5 Giai đoạn chuẩn theo quy chế IUH
const WORKFLOW_STAGES = [
  {
    id: "STAGE_1_INDIVIDUAL",
    step: 1,
    name: "Cá nhân kê khai",
    shortName: "GĐ 1: Cá nhân",
    desc: "Viên chức nộp Mẫu 01/02 & bổ sung lý lịch Mẫu 09/10",
    icon: FileText,
    color: "blue",
  },
  {
    id: "STAGE_2_PARTY_REVIEW",
    step: 2,
    name: "Chi bộ nhận xét",
    shortName: "GĐ 2: Chi bộ",
    desc: "Cấp ủy nhận xét Đảng viên & đơn vị sơ duyệt hồ sơ",
    icon: ShieldCheck,
    color: "purple",
  },
  {
    id: "STAGE_3_UNIT_MEETING",
    step: 3,
    name: "Đơn vị bình xét",
    shortName: "GĐ 3: Đơn vị",
    desc: "Khoa họp, bỏ phiếu kín CSTĐCS & xuất trọn bộ tờ trình",
    icon: Users,
    color: "amber",
  },
  {
    id: "STAGE_4_COUNCIL_APPRAISAL",
    step: 4,
    name: "Hội đồng trường",
    shortName: "GĐ 4: Hội đồng",
    desc: "Thẩm định trần 20% & bỏ phiếu tín nhiệm điện tử",
    icon: Award,
    color: "indigo",
  },
  {
    id: "STAGE_5_DECISION_ARCHIVE",
    step: 5,
    name: "Quyết định & Lưu trữ",
    shortName: "GĐ 5: Hoàn tất",
    desc: "Ban hành Quyết định khen thưởng và lưu hồ sơ",
    icon: CheckCircle2,
    color: "emerald",
  },
];

export default function EvaluationPeriodsPage() {
  const navigate = useNavigate();

  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirm, confirmDialog] = useConfirmDialog();

  // Filters & Views
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN" | "CLOSED">("ALL");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  // Stage Control & Deadline Edit State
  const [stageDialogOpen, setStageDialogOpen] = useState(false);
  const [selectedPeriodForStage, setSelectedPeriodForStage] = useState<PeriodResponseDto | null>(null);
  const [executingStageAction, setExecutingStageAction] = useState(false);
  const [activeStageDialogTab, setActiveStageDialogTab] = useState<"stages" | "deadlines">("stages");
  const [editDeadlinesData, setEditDeadlinesData] = useState({
    name: "",
    startDate: "",
    personalDeadline: "",
    unitDeadline: "",
    endDate: "",
  });

  // Form State cho Tạo Đợt Mới
  const [formData, setFormData] = useState({
    academicYear: "2026-2027",
    name: "Đánh giá, phân loại viên chức và xét thi đua năm học 2026-2027",
    startDate: "2027-06-01",
    personalDeadline: "2027-07-10T17:00",
    unitDeadline: "2027-07-20T16:00",
    endDate: "2027-07-31T23:59",
  });

  // Tự động sinh tên đợt khi đổi năm học
  const handleAcademicYearChange = (year: string) => {
    setFormData((prev) => ({
      ...prev,
      academicYear: year,
      name: `Đánh giá, phân loại viên chức và xét thi đua năm học ${year}`,
    }));
  };

  const loadPeriods = async () => {
    setLoading(true);
    try {
      const data = await evaluationApi.getPeriods();
      setPeriods(data || []);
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

  // Bộ lọc dữ liệu
  const filteredPeriods = useMemo(() => {
    return periods.filter((p) => {
      const matchesSearch =
        p.academicYear.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "OPEN" && p.status === "OPEN") ||
        (statusFilter === "CLOSED" && (p.status === "CLOSED" || p.status === "ARCHIVED"));
      return matchesSearch && matchesStatus;
    });
  }, [periods, searchQuery, statusFilter]);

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
          label: "GĐ 2: Chi bộ nhận xét",
          step: 2,
          badgeClass: "bg-blue-50 text-[#21409A] border-blue-200",
          indicatorClass: "bg-[#21409A]",
          color: "purple",
        };
      case "STAGE_3_UNIT_MEETING":
        return {
          label: "GĐ 3: Đơn vị bình xét",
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
    const unitDl = p.unitDeadline ? new Date(p.unitDeadline) : null;
    const endDl = p.endDate ? new Date(p.endDate) : null;

    let targetDate: Date | null = null;
    let targetLabel = "";

    if (personalDl && now <= personalDl) {
      targetDate = personalDl;
      targetLabel = "Hạn nộp Cá nhân";
    } else if (unitDl && now <= unitDl) {
      targetDate = unitDl;
      targetLabel = "Hạn nộp Đơn vị";
    } else if (endDl && now <= endDl) {
      targetDate = endDl;
      targetLabel = "Đóng đợt (Hội đồng)";
    } else {
      return { label: "Đã qua các hạn chót", diffDays: 0, isPassed: true, targetDate: endDl };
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
    const toInputFormat = (dStr?: string) => {
      if (!dStr) return "";
      const d = new Date(dStr);
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
    const toDateInputFormat = (dStr?: string) => {
      if (!dStr) return "";
      const d = new Date(dStr);
      return d.toISOString().slice(0, 10);
    };

    setEditDeadlinesData({
      name: p.name || "",
      startDate: toDateInputFormat(p.startDate),
      personalDeadline: toInputFormat(p.personalDeadline),
      unitDeadline: toInputFormat(p.unitDeadline),
      endDate: toInputFormat(p.endDate),
    });
    setActiveStageDialogTab(initialTab);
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
      await evaluationApi.updatePeriod(selectedPeriodForStage.id, {
        name: editDeadlinesData.name.trim() || undefined,
        startDate: editDeadlinesData.startDate ? new Date(editDeadlinesData.startDate).toISOString() : undefined,
        personalDeadline: editDeadlinesData.personalDeadline ? new Date(editDeadlinesData.personalDeadline).toISOString() : undefined,
        unitDeadline: editDeadlinesData.unitDeadline ? new Date(editDeadlinesData.unitDeadline).toISOString() : undefined,
        endDate: editDeadlinesData.endDate ? new Date(editDeadlinesData.endDate).toISOString() : undefined,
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.academicYear || !formData.name) {
      toast.error(MSG.periodRequiredFields);
      return;
    }

    if (new Date(formData.endDate) <= new Date(formData.startDate)) {
      toast.error(MSG.endBeforeStart);
      return;
    }

    setSubmitting(true);
    try {
      await evaluationApi.createPeriod({
        academicYear: formData.academicYear,
        name: formData.name,
        startDate: new Date(formData.startDate).toISOString(),
        personalDeadline: new Date(formData.personalDeadline).toISOString(),
        unitDeadline: new Date(formData.unitDeadline).toISOString(),
        endDate: new Date(formData.endDate).toISOString(),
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

  const handleToggleStatus = async (period: PeriodResponseDto) => {
    const nextStatus: PeriodStatus = period.status === "OPEN" ? "CLOSED" : "OPEN";
    const ok = await confirm(
      nextStatus === "CLOSED"
        ? {
            title: "Đóng đợt đánh giá?",
            description: `Cán bộ và đơn vị sẽ không thể nộp hoặc sửa hồ sơ của năm học ${period.academicYear}.`,
            confirmText: "Đóng đợt",
            destructive: false,
          }
        : {
            title: "Mở lại đợt đánh giá?",
            description: `Đợt đánh giá năm học ${period.academicYear} sẽ tiếp nhận hồ sơ trở lại.`,
            confirmText: "Mở lại",
            destructive: false,
          }
    );
    if (!ok) return;

    try {
      await evaluationApi.updatePeriodStatus(period.id, nextStatus);
      toast.success(nextStatus === "CLOSED" ? MSG.closePeriodSuccess : MSG.openPeriodSuccess);
      await loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.updatePeriodStatusFailed));
    }
  };

  const nextDeadline = getNextDeadlineInfo(activePeriod);

  const openCount = periods.filter((p) => p.status === "OPEN").length;
  const closedCount = periods.filter((p) => p.status !== "OPEN").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Đợt đánh giá" }]}
        title="Quản lý đợt đánh giá"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate("/evaluation/workflow")} className="gap-1.5 text-slate-700">
              <Layers className="h-4 w-4" />
              Xem quy trình
            </Button>
            <Button size="sm" onClick={() => setDialogOpen(true)} className="gap-1.5 bg-[#21409A] hover:bg-[#1a347d] text-white">
              <Plus className="h-4 w-4" />
              Tạo đợt
            </Button>
          </>
        }
      />

      {/* ─── Metric Cards ────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border border-slate-200 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Calendar className="h-4 w-4 text-slate-400" />
              Đợt đang mở
            </span>
            {activePeriod ? (
              <>
                <div className="text-xl font-bold text-[#21409A]">{activePeriod.academicYear}</div>
                <p className="text-xs text-slate-500 truncate" title={activePeriod.name}>
                  {activePeriod.name}
                </p>
              </>
            ) : (
              <>
                <div className="text-base font-semibold text-slate-500 pt-1">Không có đợt mở</div>
                <p className="text-xs text-amber-700">Tất cả các đợt đang đóng</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border border-slate-200 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <FastForward className="h-4 w-4 text-slate-400" />
              Giai đoạn hiện tại
            </span>
            {activePeriod ? (
              <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5 pt-1">
                <span className={cn("h-2 w-2 rounded-full shrink-0", getStageInfo(activePeriod).indicatorClass)} />
                <span className="truncate">{getStageInfo(activePeriod).label}</span>
              </div>
            ) : (
              <div className="text-sm font-semibold text-slate-500 pt-1">Không hoạt động</div>
            )}
          </CardContent>
        </Card>

        <Card className="border border-slate-200 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Clock className="h-4 w-4 text-slate-400" />
              Mốc hạn kế tiếp
            </span>
            {activePeriod ? (
              <>
                <div className="text-base font-semibold text-slate-900">{nextDeadline.label}</div>
                <p className="text-xs text-slate-500">
                  {nextDeadline.targetDate ? (
                    <span
                      className={cn(
                        "font-medium",
                        nextDeadline.diffDays <= 3 && !nextDeadline.isPassed ? "text-red-600 font-semibold" : "text-slate-600"
                      )}
                    >
                      {nextDeadline.isPassed ? "Đã kết thúc mốc" : `Còn ${nextDeadline.diffDays} ngày`} (
                      {new Date(nextDeadline.targetDate).toLocaleDateString("vi-VN")})
                    </span>
                  ) : (
                    "Chưa xác định"
                  )}
                </p>
              </>
            ) : (
              <div className="text-base font-semibold text-slate-500 pt-1">Không có hạn chót</div>
            )}
          </CardContent>
        </Card>

        <Card className="border border-slate-200 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Layers className="h-4 w-4 text-slate-400" />
              Tổng số đợt
            </span>
            <div className="text-xl font-bold text-slate-900">{periods.length}</div>
            <p className="text-xs text-slate-500">
              <span className="text-emerald-700 font-medium">{openCount} đang mở</span> • <span>{closedCount} đã đóng</span>
            </p>
          </CardContent>
        </Card>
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
                <CardTitle className="text-base font-semibold text-slate-900">{activePeriod.name}</CardTitle>
                <p className="text-xs text-slate-500">
                  {new Date(activePeriod.startDate).toLocaleDateString("vi-VN")} – {new Date(activePeriod.endDate).toLocaleDateString("vi-VN")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => handleOpenStageDialog(activePeriod, "stages")}
                  className="gap-1.5 bg-[#21409A] hover:bg-[#1a347d] text-white"
                >
                  <FastForward className="h-4 w-4" />
                  Điều phối giai đoạn
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleOpenStageDialog(activePeriod, "deadlines")}
                  className="gap-1.5 text-slate-700"
                >
                  <Pencil className="h-4 w-4" />
                  Sửa mốc thời gian
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleToggleStatus(activePeriod)}
                  className="gap-1.5 text-slate-700 hover:text-red-600 hover:border-red-200"
                >
                  <Lock className="h-4 w-4" />
                  Đóng đợt
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-5 pb-6">
            {/* 5-Stage Stepper */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {WORKFLOW_STAGES.map((stg) => {
                const currentStageStep = getStageInfo(activePeriod).step;
                const isCompleted = currentStageStep > stg.step;
                const isCurrent = currentStageStep === stg.step;
                const isUpcoming = currentStageStep < stg.step;

                const IconComp = stg.icon;

                return (
                  <div
                    key={stg.id}
                    className={cn(
                      "flex flex-col justify-between p-3.5 rounded-lg border text-left",
                      isCurrent && "bg-blue-50 border-[#21409A] shadow-xs",
                      isCompleted && "bg-emerald-50 border-emerald-200",
                      isUpcoming && "bg-slate-50 border-slate-200"
                    )}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "h-6 w-6 rounded-full text-xs font-semibold flex items-center justify-center",
                            isCurrent && "bg-[#21409A] text-white",
                            isCompleted && "bg-emerald-600 text-white",
                            isUpcoming && "bg-slate-200 text-slate-600"
                          )}
                        >
                          {isCompleted ? <CheckCircle className="h-4 w-4" /> : stg.step}
                        </span>

                        <Badge
                          variant={isCurrent ? "iuh" : isCompleted ? "success" : "outline"}
                          className="text-xs"
                        >
                          {isCurrent ? "Đang chạy" : isCompleted ? "Đã xong" : "Sắp tới"}
                        </Badge>
                      </div>

                      <div>
                        <div
                          className={cn(
                            "font-semibold text-xs leading-tight flex items-center gap-1.5",
                            isCurrent && "text-[#21409A]",
                            isCompleted && "text-slate-900",
                            isUpcoming && "text-slate-500"
                          )}
                        >
                          <IconComp className="h-4 w-4 shrink-0" />
                          <span>{stg.name}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">{stg.desc}</p>
                      </div>
                    </div>

                    <div className="pt-3 mt-2 border-t border-slate-200 text-xs flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      {stg.step === 1 && (
                        <span className="text-slate-600 truncate">
                          Hạn: {new Date(activePeriod.personalDeadline).toLocaleDateString("vi-VN")}
                        </span>
                      )}
                      {stg.step === 3 && (
                        <span className="text-slate-600 truncate">
                          Hạn: {new Date(activePeriod.unitDeadline).toLocaleDateString("vi-VN")}
                        </span>
                      )}
                      {stg.step === 5 && (
                        <span className="text-slate-600 truncate">
                          Hạn: {new Date(activePeriod.endDate).toLocaleDateString("vi-VN")}
                        </span>
                      )}
                      {(stg.step === 2 || stg.step === 4) && (
                        <span className="text-slate-400 truncate">Theo phân công</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border border-slate-200 bg-slate-50 shadow-xs">
          <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-semibold text-sm text-slate-900">Chưa có đợt đánh giá đang mở</h3>
                <p className="text-xs text-slate-500">
                  Tạo đợt mới hoặc mở lại một đợt trong danh sách bên dưới.
                </p>
              </div>
            </div>

            <Button
              onClick={() => setDialogOpen(true)}
              size="sm"
              className="gap-1.5 bg-[#21409A] hover:bg-[#1a347d] text-white shrink-0"
            >
              <Plus className="h-4 w-4" />
              Tạo đợt
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ─── List of Periods: Filter & View Controls ───────────────────────── */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as "ALL" | "OPEN" | "CLOSED")}>
            <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-lg">
              <TabsTrigger value="ALL" className="rounded-md text-xs font-semibold">
                Tất cả ({periods.length})
              </TabsTrigger>
              <TabsTrigger value="OPEN" className="rounded-md text-xs font-semibold">
                Đang mở ({openCount})
              </TabsTrigger>
              <TabsTrigger value="CLOSED" className="rounded-md text-xs font-semibold">
                Đã đóng ({closedCount})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm năm học hoặc tên đợt..."
                className="pl-8 text-xs h-9 bg-white border-slate-200 shadow-xs"
              />
            </div>

            <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "cards" | "table")}>
              <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-lg">
                <TabsTrigger value="cards" className="rounded-md px-2" title="Dạng thẻ" aria-label="Dạng thẻ">
                  <LayoutGrid className="h-4 w-4" />
                </TabsTrigger>
                <TabsTrigger value="table" className="rounded-md px-2" title="Dạng bảng" aria-label="Dạng bảng">
                  <TableIcon className="h-4 w-4" />
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>

        {/* ─── Periods View: Cards or Table ──────────────────────────────── */}
        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#21409A] border-t-transparent mx-auto mb-3" />
            <p className="text-sm">Đang tải danh sách đợt đánh giá...</p>
          </div>
        ) : filteredPeriods.length === 0 ? (
          <Card className="border border-dashed border-slate-300 shadow-none">
            <CardContent className="py-12 text-center">
              <h3 className="text-sm font-semibold text-slate-900">
                {searchQuery || statusFilter !== "ALL" ? "Không có đợt phù hợp với bộ lọc" : "Chưa có đợt đánh giá nào"}
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("ALL");
                  setDialogOpen(true);
                }}
                className="mt-4 gap-1.5 text-[#21409A]"
              >
                <Plus className="h-4 w-4" />
                Tạo đợt
              </Button>
            </CardContent>
          </Card>
        ) : viewMode === "cards" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPeriods.map((p) => {
              const stageInfo = getStageInfo(p);
              const isOpen = p.status === "OPEN";

              return (
                <Card
                  key={p.id}
                  className={cn(
                    "border border-slate-200 shadow-xs flex flex-col justify-between overflow-hidden",
                    isOpen ? "bg-white" : "bg-slate-50"
                  )}
                >
                  <div>
                    <div className="p-4 border-b border-slate-100 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-base text-[#21409A]">Năm học {p.academicYear}</span>
                          <Badge variant={isOpen ? "success" : "outline"} className="text-xs">
                            {isOpen ? "Đang mở" : "Đã đóng"}
                          </Badge>
                        </div>
                        <h3 className="text-xs text-slate-700 mt-1 line-clamp-2 leading-snug">{p.name}</h3>
                      </div>

                      <Badge variant="outline" className={cn("text-xs shrink-0", stageInfo.badgeClass)}>
                        {stageInfo.label}
                      </Badge>
                    </div>

                    <div className="p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Thời gian</span>
                        <span className="font-medium text-slate-900">
                          {new Date(p.startDate).toLocaleDateString("vi-VN")} - {new Date(p.endDate).toLocaleDateString("vi-VN")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Hạn cá nhân (01/02)</span>
                        <span className="font-medium text-slate-900">{new Date(p.personalDeadline).toLocaleString("vi-VN")}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Hạn đơn vị (06/07)</span>
                        <span className="font-medium text-slate-900">{new Date(p.unitDeadline).toLocaleString("vi-VN")}</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenStageDialog(p, "deadlines")}
                      className="gap-1.5 text-xs text-slate-600"
                    >
                      <Pencil className="h-4 w-4" />
                      Sửa mốc
                    </Button>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenStageDialog(p, "stages")}
                        className="gap-1.5 text-xs text-[#21409A]"
                      >
                        <FastForward className="h-4 w-4" />
                        Giai đoạn
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleToggleStatus(p)}
                        className={cn("px-2.5", isOpen ? "text-slate-600 hover:text-red-600" : "text-emerald-700 hover:bg-emerald-50")}
                        title={isOpen ? "Đóng đợt" : "Mở lại đợt"}
                        aria-label={isOpen ? "Đóng đợt" : "Mở lại đợt"}
                      >
                        {isOpen ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="border border-slate-200 shadow-xs overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Năm học</TableHead>
                  <TableHead>Tên đợt</TableHead>
                  <TableHead>Giai đoạn</TableHead>
                  <TableHead>Hạn cá nhân (01/02)</TableHead>
                  <TableHead>Hạn đơn vị (06/07)</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPeriods.map((p) => {
                  const stageInfo = getStageInfo(p);
                  const isOpen = p.status === "OPEN";

                  return (
                    <TableRow key={p.id}>
                      <TableCell className="font-semibold text-[#21409A] whitespace-nowrap">{p.academicYear}</TableCell>
                      <TableCell className="max-w-xs">
                        <div className="font-medium text-slate-900 truncate" title={p.name}>
                          {p.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {new Date(p.startDate).toLocaleDateString("vi-VN")} - {new Date(p.endDate).toLocaleDateString("vi-VN")}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="outline" className={cn("text-xs", stageInfo.badgeClass)}>
                          {stageInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {new Date(p.personalDeadline).toLocaleString("vi-VN")}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {new Date(p.unitDeadline).toLocaleString("vi-VN")}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant={isOpen ? "success" : "outline"} className="text-xs">
                          {isOpen ? "Đang mở" : "Đã đóng"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenStageDialog(p, "stages")}
                            className="gap-1.5 text-xs text-[#21409A]"
                            title="Điều phối giai đoạn"
                          >
                            <FastForward className="h-4 w-4" />
                            Giai đoạn
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenStageDialog(p, "deadlines")}
                            className="text-slate-600"
                            title="Sửa mốc thời gian"
                            aria-label="Sửa mốc thời gian"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleStatus(p)}
                            className={isOpen ? "text-slate-600 hover:text-red-600" : "text-emerald-700 hover:bg-emerald-50"}
                            title={isOpen ? "Đóng đợt" : "Mở lại đợt"}
                            aria-label={isOpen ? "Đóng đợt" : "Mở lại đợt"}
                          >
                            {isOpen ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      {/* ─── Modal: Tạo Đợt Đánh Giá Mới ───────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[620px]" aria-describedby={undefined}>
          <form onSubmit={handleCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-slate-900">Tạo đợt đánh giá</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-1.5">Thông tin chung</h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="academicYear" className="text-xs font-semibold text-slate-700">
                      Năm học <span className="text-red-600">*</span>
                    </Label>
                    <Input
                      id="academicYear"
                      value={formData.academicYear}
                      onChange={(e) => handleAcademicYearChange(e.target.value)}
                      placeholder="2026-2027"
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
              </div>

              <div className="space-y-3 pt-2">
                <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-1.5">Mốc thời gian</h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="startDate" className="text-xs font-semibold text-slate-700">
                      Ngày bắt đầu
                    </Label>
                    <Input
                      id="startDate"
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      className="text-xs mt-1"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="personalDeadline" className="text-xs font-semibold text-slate-700">
                      Hạn cá nhân (Mẫu 01/02) <span className="text-red-600">*</span>
                    </Label>
                    <Input
                      id="personalDeadline"
                      type="datetime-local"
                      value={formData.personalDeadline}
                      onChange={(e) => setFormData({ ...formData, personalDeadline: e.target.value })}
                      className="text-xs mt-1"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="unitDeadline" className="text-xs font-semibold text-slate-700">
                      Hạn đơn vị (Khoa/Phòng) <span className="text-red-600">*</span>
                    </Label>
                    <Input
                      id="unitDeadline"
                      type="datetime-local"
                      value={formData.unitDeadline}
                      onChange={(e) => setFormData({ ...formData, unitDeadline: e.target.value })}
                      className="text-xs mt-1"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="endDate" className="text-xs font-semibold text-slate-700">
                      Ngày kết thúc (Hội đồng)
                    </Label>
                    <Input
                      id="endDate"
                      type="datetime-local"
                      value={formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      className="text-xs mt-1"
                      required
                    />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Quy ước IUH: bắt đầu tháng 6 → hạn cá nhân 10/07 → hạn đơn vị 20/07 → kết thúc 31/07.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                size="sm"
                className="bg-[#21409A] hover:bg-[#1a347d] text-white font-semibold"
              >
                {submitting ? "Đang lưu..." : "Tạo đợt"}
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
                  <TabsTrigger value="stages" className="rounded-md text-xs font-semibold">
                    Chuyển giai đoạn
                  </TabsTrigger>
                  <TabsTrigger value="deadlines" className="rounded-md text-xs font-semibold">
                    Mốc thời gian
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="stages" className="mt-4 max-h-[55vh] overflow-y-auto space-y-4">
                  <p className="text-xs text-slate-500">
                    Kết thúc sớm sẽ chốt hạn ngay và chuyển sang giai đoạn kế tiếp.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 border border-slate-200 rounded-lg bg-white space-y-2 shadow-2xs">
                      <div className="font-semibold text-sm text-slate-900">Cá nhân kê khai</div>
                      <p className="text-xs text-slate-500">Chốt hạn nộp Mẫu 01/02, chuyển sang Chi bộ & đơn vị rà soát.</p>
                      <Button
                        size="sm"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_1_INDIVIDUAL", "END_STAGE", "Kết thúc sớm GĐ 1")}
                        className="w-full gap-1.5 bg-[#21409A] hover:bg-[#1a347d] text-white"
                      >
                        <FastForward className="h-4 w-4" />
                        Chuyển sang GĐ 2
                      </Button>
                    </div>

                    <div className="p-3.5 border border-slate-200 rounded-lg bg-white space-y-2 shadow-2xs">
                      <div className="font-semibold text-sm text-slate-900">Chi bộ nhận xét</div>
                      <p className="text-xs text-slate-500">Chốt nhận xét Đảng viên, chuyển sang đơn vị họp bình xét.</p>
                      <Button
                        size="sm"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_2_PARTY_REVIEW", "END_STAGE", "Kết thúc sớm GĐ 2")}
                        className="w-full gap-1.5 bg-[#21409A] hover:bg-[#1a347d] text-white"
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
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_3_UNIT_MEETING", "END_STAGE", "Kết thúc sớm GĐ 3")}
                        className="w-full gap-1.5 bg-[#21409A] hover:bg-[#1a347d] text-white"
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
                    <p className="text-xs text-amber-700">Mở lại sẽ gia hạn thêm 7 ngày để nộp bổ sung.</p>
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
                  <div className="space-y-1.5">
                    <Label htmlFor="editName" className="text-xs font-semibold text-slate-700">
                      Tên đợt
                    </Label>
                    <Input
                      id="editName"
                      value={editDeadlinesData.name}
                      onChange={(e) => setEditDeadlinesData({ ...editDeadlinesData, name: e.target.value })}
                      className="text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="editStartDate" className="text-xs font-semibold text-slate-700">
                        Ngày bắt đầu
                      </Label>
                      <Input
                        id="editStartDate"
                        type="date"
                        value={editDeadlinesData.startDate}
                        onChange={(e) => setEditDeadlinesData({ ...editDeadlinesData, startDate: e.target.value })}
                        className="text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="editPersonalDl" className="text-xs font-semibold text-slate-700">
                        Hạn cá nhân (Mẫu 01/02)
                      </Label>
                      <Input
                        id="editPersonalDl"
                        type="datetime-local"
                        value={editDeadlinesData.personalDeadline}
                        onChange={(e) => setEditDeadlinesData({ ...editDeadlinesData, personalDeadline: e.target.value })}
                        className="text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="editUnitDl" className="text-xs font-semibold text-slate-700">
                        Hạn đơn vị (Mẫu 06/07)
                      </Label>
                      <Input
                        id="editUnitDl"
                        type="datetime-local"
                        value={editDeadlinesData.unitDeadline}
                        onChange={(e) => setEditDeadlinesData({ ...editDeadlinesData, unitDeadline: e.target.value })}
                        className="text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="editEndDl" className="text-xs font-semibold text-slate-700">
                        Ngày kết thúc (Hội đồng)
                      </Label>
                      <Input
                        id="editEndDl"
                        type="datetime-local"
                        value={editDeadlinesData.endDate}
                        onChange={(e) => setEditDeadlinesData({ ...editDeadlinesData, endDate: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSaveDeadlines}
                      disabled={executingStageAction}
                      className="bg-[#21409A] hover:bg-[#1a347d] text-white font-semibold"
                    >
                      {executingStageAction ? "Đang lưu..." : "Lưu mốc thời gian"}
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
