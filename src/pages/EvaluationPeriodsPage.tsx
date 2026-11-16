import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  Clock,
  AlertCircle,
  Lock,
  Unlock,
  FastForward,
  PlayCircle,
  Settings2,
  Sparkles,
  CheckCircle2,
  Plus,
  TrendingUp,
  Search,
  LayoutGrid,
  Table as TableIcon,
  ShieldCheck,
  Award,
  Users,
  FileText,
  CalendarRange,
  Layers,
  CheckCircle,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, PeriodStatus } from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn, getErrorMessage } from "@/lib/utils";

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
      toast.error(getErrorMessage(err, "Không thể tải danh sách đợt đánh giá"));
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
        badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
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
          badgeClass: "bg-blue-50 text-blue-700 border-blue-200 ring-1 ring-blue-500/20",
          indicatorClass: "bg-blue-600 animate-pulse",
          color: "blue",
        };
      case "STAGE_2_PARTY_REVIEW":
        return {
          label: "GĐ 2: Chi bộ nhận xét",
          step: 2,
          badgeClass: "bg-purple-50 text-purple-700 border-purple-200 ring-1 ring-purple-500/20",
          indicatorClass: "bg-purple-600 animate-pulse",
          color: "purple",
        };
      case "STAGE_3_UNIT_MEETING":
        return {
          label: "GĐ 3: Đơn vị bình xét",
          step: 3,
          badgeClass: "bg-amber-50 text-amber-800 border-amber-200 ring-1 ring-amber-500/20",
          indicatorClass: "bg-amber-500 animate-pulse",
          color: "amber",
        };
      case "STAGE_4_COUNCIL_APPRAISAL":
        return {
          label: "GĐ 4: Hội đồng trường",
          step: 4,
          badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200 ring-1 ring-indigo-500/20",
          indicatorClass: "bg-indigo-600 animate-pulse",
          color: "indigo",
        };
      case "STAGE_5_DECISION_ARCHIVE":
        return {
          label: "GĐ 5: Quyết định khen thưởng",
          step: 5,
          badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-emerald-500/20",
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
      toast.success("Đã cập nhật giai đoạn đợt đánh giá thành công!");
      setStageDialogOpen(false);
      await loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể cập nhật giai đoạn"));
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
      toast.success("Đã cập nhật các mốc thời gian thành công!");
      setStageDialogOpen(false);
      await loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể lưu mốc thời gian"));
    } finally {
      setExecutingStageAction(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.academicYear || !formData.name) {
      toast.error("Vui lòng điền đầy đủ năm học và tên đợt đánh giá");
      return;
    }

    if (new Date(formData.endDate) <= new Date(formData.startDate)) {
      toast.error("Ngày kết thúc phải sau ngày bắt đầu");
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
      toast.success("Tạo đợt đánh giá mới thành công!");
      setDialogOpen(false);
      await loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Tạo đợt đánh giá thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (period: PeriodResponseDto) => {
    const nextStatus: PeriodStatus = period.status === "OPEN" ? "CLOSED" : "OPEN";
    const confirmMsg =
      nextStatus === "CLOSED"
        ? `Bạn có chắc muốn ĐÓNG đợt đánh giá năm học ${period.academicYear}? Cán bộ và Đơn vị sẽ không thể nộp hoặc chỉnh sửa hồ sơ mới.`
        : `Bạn có muốn MỞ LẠI đợt đánh giá năm học ${period.academicYear}?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await evaluationApi.updatePeriodStatus(period.id, nextStatus);
      toast.success(`Đã cập nhật trạng thái đợt đánh giá sang ${nextStatus}`);
      await loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể cập nhật trạng thái"));
    }
  };

  const nextDeadline = getNextDeadlineInfo(activePeriod);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* ─── 1. Header Banner & Action Button ──────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#172e73] via-[#21409A] to-[#2e54bc] p-6 text-white shadow-md">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-semibold tracking-wide text-blue-100 border border-white/20">
              <CalendarRange className="h-3.5 w-3.5 text-blue-200" />
              <span>Hệ thống Đánh giá & Thi đua Khen thưởng IUH</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
              Quản Lý Đợt Đánh Giá Thi Đua
            </h1>
            <p className="text-sm text-blue-100/90 max-w-2xl leading-relaxed">
              Thiết lập kế hoạch năm học, kiểm soát tiến độ 5 giai đoạn đánh giá và cấu hình mốc thời gian nộp hồ sơ cá nhân, cấp khoa và hội đồng trường.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              onClick={() => navigate("/evaluation/workflow")}
              className="bg-white/10 hover:bg-white/20 text-white border-white/30 backdrop-blur-sm text-sm font-medium shadow-xs"
            >
              <Layers className="h-4 w-4 mr-1.5 text-blue-200" />
              Sơ đồ Quy trình 5 GĐ
            </Button>
            <Button
              onClick={() => setDialogOpen(true)}
              className="bg-white text-[#21409A] hover:bg-blue-50 font-semibold text-sm shadow-sm transition-all hover:scale-[1.02]"
            >
              <Plus className="h-4 w-4 mr-1.5 text-[#21409A]" />
              Tạo Đợt Đánh Giá Mới
            </Button>
          </div>
        </div>

        {/* Decorative background glow */}
        <div className="absolute -right-12 -bottom-16 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute right-48 -top-12 w-48 h-48 bg-blue-300/10 rounded-full blur-xl pointer-events-none" />
      </div>

      {/* ─── 2. Metric Highlight Cards ────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Đợt đánh giá đang kích hoạt */}
        <Card className="border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Đợt Đang Kích Hoạt
              </span>
              {activePeriod ? (
                <>
                  <div className="text-xl font-bold text-[#21409A]">
                    {activePeriod.academicYear}
                  </div>
                  <p className="text-xs text-slate-500 truncate max-w-[170px]" title={activePeriod.name}>
                    {activePeriod.name}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-base font-bold text-slate-500 flex items-center gap-1.5 pt-1">
                    <Lock className="h-4 w-4 text-slate-400" />
                    Không có đợt mở
                  </div>
                  <p className="text-xs text-amber-700 font-medium">
                    Tất cả các đợt đang đóng
                  </p>
                </>
              )}
            </div>
            <div
              className={cn(
                "h-12 w-12 rounded-xl flex items-center justify-center border",
                activePeriod
                  ? "bg-blue-50 text-[#21409A] border-blue-100"
                  : "bg-slate-100 text-slate-400 border-slate-200"
              )}
            >
              <Calendar className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        {/* Metric 2: Giai đoạn đang chạy */}
        <Card className="border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Giai Đoạn Đang Chạy
              </span>
              {activePeriod ? (
                <>
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5 pt-0.5">
                    <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", getStageInfo(activePeriod).indicatorClass)} />
                    <span className="truncate max-w-[170px]">
                      {getStageInfo(activePeriod).label}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-700 font-medium">
                    Đang tiếp nhận hồ sơ
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-bold text-slate-500 pt-0.5">
                    Không hoạt động
                  </div>
                  <p className="text-xs text-slate-400">
                    Chưa kích hoạt đợt nào
                  </p>
                </>
              )}
            </div>
            <div className="h-12 w-12 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-100">
              <TrendingUp className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        {/* Metric 3: Hạn chót kế tiếp */}
        <Card className="border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Mốc Hạn Kế Tiếp
              </span>
              {activePeriod ? (
                <>
                  <div className="text-base font-bold text-slate-900">
                    {nextDeadline.label}
                  </div>
                  <p className="text-xs text-slate-500">
                    {nextDeadline.targetDate ? (
                      <span className={cn("font-medium", nextDeadline.diffDays <= 3 && !nextDeadline.isPassed ? "text-red-600 font-bold" : "text-slate-600")}>
                        {nextDeadline.isPassed ? "Đã kết thúc mốc" : `Còn ${nextDeadline.diffDays} ngày`} ({new Date(nextDeadline.targetDate).toLocaleDateString("vi-VN")})
                      </span>
                    ) : (
                      "Chưa xác định"
                    )}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-base font-bold text-slate-500">
                    Không có hạn chót
                  </div>
                  <p className="text-xs text-slate-400">
                    Cần mở đợt để tính hạn
                  </p>
                </>
              )}
            </div>
            <div className="h-12 w-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-100">
              <Clock className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        {/* Metric 4: Tổng số đợt */}
        <Card className="border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Tổng Số Đợt Đã Lưu
              </span>
              <div className="text-xl font-bold text-slate-900">
                {periods.length} <span className="text-sm font-normal text-slate-500">năm học</span>
              </div>
              <p className="text-xs text-slate-500">
                <span className="text-emerald-700 font-medium">{periods.filter((p) => p.status === "OPEN").length} đang mở</span> •{" "}
                <span>{periods.filter((p) => p.status !== "OPEN").length} đã lưu trữ</span>
              </p>
            </div>
            <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
              <Layers className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ─── 3. Featured Active Period Showcase Banner ────────────────────────── */}
      {activePeriod ? (
        <Card className="border-2 border-[#21409A]/20 bg-gradient-to-b from-blue-50/40 via-white to-white shadow-sm overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-slate-50/70 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <Badge className="bg-[#21409A] hover:bg-[#1a347d] text-white px-2.5 py-0.5 text-xs font-bold">
                    Năm học {activePeriod.academicYear}
                  </Badge>
                  <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold text-xs flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-ping" />
                    Đang Mở (OPEN)
                  </Badge>
                  <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                    ID: {activePeriod.id.slice(0, 8)}...
                  </span>
                </div>
                <CardTitle className="text-lg font-bold text-slate-900 pt-1">
                  {activePeriod.name}
                </CardTitle>
                <CardDescription className="text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>
                    <strong>Bắt đầu:</strong> {new Date(activePeriod.startDate).toLocaleDateString("vi-VN")}
                  </span>
                  <span>•</span>
                  <span>
                    <strong>Kết thúc toàn đợt:</strong> {new Date(activePeriod.endDate).toLocaleDateString("vi-VN")}
                  </span>
                </CardDescription>
              </div>

              {/* Action buttons on featured banner */}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => handleOpenStageDialog(activePeriod, "stages")}
                  className="bg-[#21409A] hover:bg-[#1a347d] text-white text-xs font-semibold shadow-xs"
                >
                  <FastForward className="h-3.5 w-3.5 mr-1.5" />
                  Điều phối Giai đoạn
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleOpenStageDialog(activePeriod, "deadlines")}
                  className="text-slate-700 border-slate-300 hover:bg-slate-50 text-xs font-medium"
                >
                  <Settings2 className="h-3.5 w-3.5 mr-1 text-slate-500" />
                  Sửa mốc thời gian
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleToggleStatus(activePeriod)}
                  className="text-xs font-medium text-slate-700 hover:text-red-700 hover:border-red-300"
                  title="Đóng đợt đánh giá hiện hành"
                >
                  <Lock className="h-3.5 w-3.5 mr-1" />
                  Đóng đợt
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-5 pb-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#21409A]" />
                  Tiến trình 5 Giai đoạn Đánh giá Năm học
                </span>
                <span className="text-xs font-medium text-blue-700">
                  Giai đoạn hiện tại: <strong>{getStageInfo(activePeriod).label}</strong>
                </span>
              </div>

              {/* 5-Stage Visual Progress Stepper */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-1">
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
                        "relative flex flex-col justify-between p-3.5 rounded-xl border transition-all text-left",
                        isCurrent &&
                          "bg-blue-50/80 border-[#21409A] ring-2 ring-[#21409A]/20 shadow-sm",
                        isCompleted &&
                          "bg-emerald-50/40 border-emerald-200 text-slate-800",
                        isUpcoming &&
                          "bg-slate-50/60 border-slate-200 text-slate-400 opacity-75"
                      )}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span
                            className={cn(
                              "h-6 w-6 rounded-full text-xs font-bold flex items-center justify-center",
                              isCurrent && "bg-[#21409A] text-white shadow-xs",
                              isCompleted && "bg-emerald-600 text-white",
                              isUpcoming && "bg-slate-200 text-slate-600"
                            )}
                          >
                            {isCompleted ? <CheckCircle className="h-3.5 w-3.5" /> : stg.step}
                          </span>

                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] font-semibold px-1.5 py-0",
                              isCurrent && "bg-[#21409A] text-white border-transparent animate-pulse",
                              isCompleted && "bg-emerald-100 text-emerald-800 border-emerald-200",
                              isUpcoming && "bg-slate-100 text-slate-500 border-slate-200"
                            )}
                          >
                            {isCurrent ? "Đang chạy" : isCompleted ? "Đã xong" : "Sắp tới"}
                          </Badge>
                        </div>

                        <div>
                          <div
                            className={cn(
                              "font-bold text-xs leading-tight flex items-center gap-1.5",
                              isCurrent && "text-[#21409A]",
                              isCompleted && "text-slate-900",
                              isUpcoming && "text-slate-600"
                            )}
                          >
                            <IconComp className="h-3.5 w-3.5 shrink-0" />
                            <span>{stg.name}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {stg.desc}
                          </p>
                        </div>
                      </div>

                      {/* Deadline label for relevant stages */}
                      <div className="pt-3 mt-2 border-t border-slate-100/80 text-[10px] font-medium flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-400 shrink-0" />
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
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border border-slate-200 bg-slate-50/70 shadow-xs">
          <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 mt-0.5">
                <Lock className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-800">
                    Hiện chưa có đợt đánh giá nào đang mở (ACTIVE)
                  </h3>
                  <Badge variant="secondary" className="text-[10px] font-semibold bg-slate-200 text-slate-700">
                    Tất cả đang đóng
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
                  Hệ thống đang tạm ngừng tiếp nhận hồ sơ mới. Để viên chức và các đơn vị có thể thực hiện kê khai và bình xét thi đua, bạn có thể tạo một đợt đánh giá mới cho năm học tiếp theo hoặc nhấn nút <strong>Mở (Unlock)</strong> tại đợt tương ứng trong danh sách bên dưới.
                </p>
              </div>
            </div>

            <Button
              onClick={() => setDialogOpen(true)}
              size="sm"
              className="bg-[#21409A] hover:bg-[#1a347d] text-white text-xs font-semibold shrink-0 shadow-xs"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Tạo đợt mới ngay
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ─── 4. List of Periods: Filter & View Controls ───────────────────────── */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter Pills */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={cn(
                  "px-3 py-1.5 rounded-md transition-colors",
                  statusFilter === "ALL" ? "bg-white text-slate-900 shadow-xs font-semibold" : "text-slate-600 hover:text-slate-900"
                )}
              >
                Tất cả ({periods.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("OPEN")}
                className={cn(
                  "px-3 py-1.5 rounded-md transition-colors",
                  statusFilter === "OPEN" ? "bg-white text-emerald-700 shadow-xs font-semibold" : "text-slate-600 hover:text-slate-900"
                )}
              >
                Đang mở ({periods.filter((p) => p.status === "OPEN").length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("CLOSED")}
                className={cn(
                  "px-3 py-1.5 rounded-md transition-colors",
                  statusFilter === "CLOSED" ? "bg-white text-slate-700 shadow-xs font-semibold" : "text-slate-600 hover:text-slate-900"
                )}
              >
                Đã đóng ({periods.filter((p) => p.status !== "OPEN").length})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Search Box */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm năm học hoặc tên đợt..."
                className="pl-8 text-xs h-8 bg-white border-slate-200 shadow-xs"
              />
            </div>

            {/* View Mode Toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                title="Dạng thẻ trực quan"
                onClick={() => setViewMode("cards")}
                className={cn(
                  "p-1.5 rounded-md transition-colors",
                  viewMode === "cards" ? "bg-white text-[#21409A] shadow-xs" : "text-slate-500 hover:text-slate-800"
                )}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Dạng bảng chi tiết"
                onClick={() => setViewMode("table")}
                className={cn(
                  "p-1.5 rounded-md transition-colors",
                  viewMode === "table" ? "bg-white text-[#21409A] shadow-xs" : "text-slate-500 hover:text-slate-800"
                )}
              >
                <TableIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ─── 5. Periods View: Cards or Table ──────────────────────────────── */}
        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#21409A] border-t-transparent mx-auto mb-3" />
            <p className="text-sm font-medium">Đang tải danh sách các đợt đánh giá...</p>
          </div>
        ) : filteredPeriods.length === 0 ? (
          <Card className="border-dashed border-2 border-slate-200">
            <CardContent className="py-16 text-center">
              <AlertCircle className="h-10 w-10 text-slate-400 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-800">Không tìm thấy đợt đánh giá phù hợp</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {searchQuery || statusFilter !== "ALL"
                  ? "Hãy thử thay đổi từ khóa tìm kiếm hoặc bỏ chọn các bộ lọc trạng thái."
                  : "Chưa có đợt đánh giá nào trong hệ thống. Hãy tạo đợt mới để bắt đầu quy trình thi đua."}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("ALL");
                  setDialogOpen(true);
                }}
                className="mt-4 text-[#21409A] border-[#21409A]/30 hover:bg-blue-50 text-xs"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Tạo đợt đánh giá mới
              </Button>
            </CardContent>
          </Card>
        ) : viewMode === "cards" ? (
          /* Cards Grid Mode */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPeriods.map((p) => {
              const stageInfo = getStageInfo(p);
              const isOpen = p.status === "OPEN";

              return (
                <Card
                  key={p.id}
                  className={cn(
                    "border transition-all hover:shadow-md flex flex-col justify-between overflow-hidden",
                    isOpen ? "border-blue-200 bg-white" : "border-slate-200 bg-slate-50/50"
                  )}
                >
                  <div>
                    {/* Card Top Banner */}
                    <div className="p-4 border-b border-slate-100 flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-base text-[#21409A] tracking-tight">
                            Năm học {p.academicYear}
                          </span>
                          <Badge
                            className={cn(
                              "text-[10px] font-bold px-2 py-0.5",
                              isOpen
                                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                : "bg-slate-200 text-slate-700"
                            )}
                          >
                            {isOpen ? "ĐANG MỞ" : "ĐÃ ĐÓNG"}
                          </Badge>
                        </div>
                        <h3 className="font-semibold text-xs text-slate-900 mt-1 line-clamp-2 leading-snug">
                          {p.name}
                        </h3>
                      </div>

                      <Badge variant="outline" className={cn("text-[10px] font-semibold shrink-0", stageInfo.badgeClass)}>
                        {stageInfo.label}
                      </Badge>
                    </div>

                    {/* Card Timeline Mốc Thời Gian */}
                    <div className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="flex items-center gap-1.5 text-slate-500">
                          <Calendar className="h-3.5 w-3.5 text-blue-600" />
                          Thời gian toàn đợt:
                        </span>
                        <span className="font-medium text-slate-900">
                          {new Date(p.startDate).toLocaleDateString("vi-VN")} - {new Date(p.endDate).toLocaleDateString("vi-VN")}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                            <Clock className="h-3.5 w-3.5 text-amber-600" />
                            Hạn nộp Cá nhân (01/02):
                          </span>
                          <span className="font-semibold text-slate-900 text-[11px]">
                            {new Date(p.personalDeadline).toLocaleString("vi-VN")}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                            <Clock className="h-3.5 w-3.5 text-red-600" />
                            Hạn nộp Đơn vị (06/07):
                          </span>
                          <span className="font-semibold text-slate-900 text-[11px]">
                            {new Date(p.unitDeadline).toLocaleString("vi-VN")}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="p-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenStageDialog(p, "deadlines")}
                      className="text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 h-8"
                    >
                      <Settings2 className="h-3.5 w-3.5 mr-1 text-slate-500" />
                      Sửa mốc
                    </Button>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenStageDialog(p, "stages")}
                        className="text-xs text-[#21409A] border-blue-200 hover:bg-blue-50 font-semibold h-8"
                      >
                        <FastForward className="h-3.5 w-3.5 mr-1" />
                        Giai đoạn
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleToggleStatus(p)}
                        className={cn(
                          "h-8 text-xs font-medium px-2.5",
                          isOpen ? "text-slate-600 hover:text-red-700" : "text-emerald-700 hover:bg-emerald-50"
                        )}
                        title={isOpen ? "Đóng đợt đánh giá" : "Mở lại đợt đánh giá"}
                      >
                        {isOpen ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          /* Table Mode */
          <Card className="border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Năm học</th>
                    <th className="py-3 px-4">Tên đợt đánh giá</th>
                    <th className="py-3 px-4">Giai đoạn hiện tại</th>
                    <th className="py-3 px-4">Hạn Cá nhân (Mẫu 01/02)</th>
                    <th className="py-3 px-4">Hạn Đơn vị (Mẫu 06/07)</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {filteredPeriods.map((p) => {
                    const stageInfo = getStageInfo(p);
                    const isOpen = p.status === "OPEN";

                    return (
                      <tr key={p.id} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-3 px-4 font-bold text-[#21409A] whitespace-nowrap">
                          {p.academicYear}
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <div className="font-semibold text-slate-900 truncate" title={p.name}>
                            {p.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {new Date(p.startDate).toLocaleDateString("vi-VN")} - {new Date(p.endDate).toLocaleDateString("vi-VN")}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <Badge variant="outline" className={cn("text-[10px] font-semibold", stageInfo.badgeClass)}>
                            {stageInfo.label}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                            <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                            <span>{new Date(p.personalDeadline).toLocaleString("vi-VN")}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                            <Clock className="h-3.5 w-3.5 text-red-600 shrink-0" />
                            <span>{new Date(p.unitDeadline).toLocaleString("vi-VN")}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <Badge
                            className={cn(
                              "text-[10px] font-bold px-2 py-0.5",
                              isOpen
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-200 text-slate-700"
                            )}
                          >
                            {isOpen ? "ĐANG MỞ" : "ĐÃ ĐÓNG"}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenStageDialog(p, "stages")}
                              className="text-xs text-[#21409A] border-blue-200 hover:bg-blue-50 font-semibold h-7"
                              title="Điều phối giai đoạn / Kết thúc sớm"
                            >
                              <FastForward className="h-3 w-3 mr-1" />
                              Giai đoạn
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenStageDialog(p, "deadlines")}
                              className="text-xs text-slate-600 hover:bg-slate-100 h-7"
                              title="Chỉnh sửa mốc thời gian"
                            >
                              <Settings2 className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleStatus(p)}
                              className={cn(
                                "text-xs h-7",
                                isOpen ? "text-slate-600 hover:text-red-700" : "text-emerald-700 hover:bg-emerald-50"
                              )}
                              title={isOpen ? "Đóng đợt" : "Mở lại"}
                            >
                              {isOpen ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* ─── 6. Modal: Tạo Đợt Đánh Giá Mới ───────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[620px] p-0 overflow-hidden">
          <form onSubmit={handleCreate}>
            <div className="bg-[#21409A] p-5 text-white">
              <div className="flex items-center gap-2">
                <CalendarRange className="h-5 w-5 text-blue-200" />
                <DialogTitle className="text-lg font-bold text-white">
                  Tạo Đợt Đánh Giá Thi Đua Mới
                </DialogTitle>
              </div>
              <DialogDescription className="text-xs text-blue-100 mt-1">
                Khai báo năm học và thiết lập các mốc thời gian đánh giá xếp loại theo quy chuẩn IUH.
              </DialogDescription>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Phần 1: Thông tin chung */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 border-b pb-1.5">
                  <FileText className="h-3.5 w-3.5 text-[#21409A]" />
                  1. Thông tin chung năm học
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="academicYear" className="text-xs font-semibold text-slate-700">
                      Năm học <span className="text-red-500">*</span>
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
                      Tên đợt đánh giá <span className="text-red-500">*</span>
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

              {/* Phần 2: Các mốc thời gian */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 border-b pb-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#21409A]" />
                  2. Thiết lập các mốc thời hạn (Deadlines)
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="startDate" className="text-xs font-semibold text-slate-700">
                      Ngày bắt đầu đợt
                    </Label>
                    <Input
                      id="startDate"
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      className="text-xs mt-1"
                      required
                    />
                    <p className="text-[11px] text-slate-500 mt-0.5">Ngày phát động toàn trường</p>
                  </div>

                  <div>
                    <Label htmlFor="personalDeadline" className="text-xs font-semibold text-slate-700">
                      Hạn nộp Cá nhân (Mẫu 01/02) <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="personalDeadline"
                      type="datetime-local"
                      value={formData.personalDeadline}
                      onChange={(e) => setFormData({ ...formData, personalDeadline: e.target.value })}
                      className="text-xs mt-1 border-amber-300 bg-amber-50/20"
                      required
                    />
                    <p className="text-[11px] text-slate-500 mt-0.5">Hạn chót viên chức tự kê khai</p>
                  </div>

                  <div>
                    <Label htmlFor="unitDeadline" className="text-xs font-semibold text-slate-700">
                      Hạn nộp Đơn vị (Khoa/Phòng) <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="unitDeadline"
                      type="datetime-local"
                      value={formData.unitDeadline}
                      onChange={(e) => setFormData({ ...formData, unitDeadline: e.target.value })}
                      className="text-xs mt-1 border-red-300 bg-red-50/20"
                      required
                    />
                    <p className="text-[11px] text-slate-500 mt-0.5">Hạn Khoa họp & nộp tờ trình</p>
                  </div>

                  <div>
                    <Label htmlFor="endDate" className="text-xs font-semibold text-slate-700">
                      Ngày kết thúc đợt (Hội đồng trường)
                    </Label>
                    <Input
                      id="endDate"
                      type="datetime-local"
                      value={formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      className="text-xs mt-1"
                      required
                    />
                    <p className="text-[11px] text-slate-500 mt-0.5">Hạn kết thúc thẩm định và ra quyết định</p>
                  </div>
                </div>
              </div>

              {/* Box Gợi ý quy trình */}
              <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-lg text-xs text-blue-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#21409A]" />
                  Quy ước dòng thời gian chuẩn IUH:
                </div>
                <p className="text-[11px] text-blue-800 leading-relaxed">
                  Ngày bắt đầu (Tháng 6) → Hạn Cá nhân (Trước 10/07) → Hạn Đơn vị họp & bỏ phiếu (Trước 20/07) → Hội đồng trường họp & ra quyết định (Trước 31/07).
                </p>
              </div>
            </div>

            <DialogFooter className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
                Hủy bỏ
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                size="sm"
                className="bg-[#21409A] hover:bg-[#1a347d] text-white font-semibold"
              >
                {submitting ? "Đang lưu..." : "Lưu & Kích hoạt đợt"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── 7. Modal: Điều Phối Giai Đoạn & Sửa Mốc Thời Gian ────────────────── */}
      <Dialog open={stageDialogOpen} onOpenChange={setStageDialogOpen}>
        <DialogContent className="sm:max-w-[650px] p-0 overflow-hidden">
          {selectedPeriodForStage && (
            <div>
              {/* Header */}
              <div className="bg-[#21409A] p-5 text-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FastForward className="h-5 w-5 text-blue-200" />
                    <DialogTitle className="text-lg font-bold text-white">
                      Điều Phối Đợt Đánh Giá
                    </DialogTitle>
                  </div>
                  <Badge className="bg-white/20 text-white font-bold border-white/30 text-xs">
                    Năm học {selectedPeriodForStage.academicYear}
                  </Badge>
                </div>
                <p className="text-xs text-blue-100 mt-1 line-clamp-1">
                  {selectedPeriodForStage.name}
                </p>
              </div>

              {/* Status Ribbon */}
              <div className="p-3 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between text-xs px-6">
                <span className="text-slate-600">
                  Giai đoạn hiện tại:{" "}
                  <strong className="text-[#21409A]">{getStageInfo(selectedPeriodForStage).label}</strong>
                </span>
                <Badge variant="outline" className={cn("text-[11px] font-bold", getStageInfo(selectedPeriodForStage).badgeClass)}>
                  {getStageInfo(selectedPeriodForStage).label}
                </Badge>
              </div>

              {/* Navigation Tabs */}
              <div className="flex border-b border-slate-200 px-6 pt-2 bg-slate-50/50">
                <button
                  type="button"
                  onClick={() => setActiveStageDialogTab("stages")}
                  className={cn(
                    "pb-2.5 px-3 text-xs font-bold transition-colors border-b-2",
                    activeStageDialogTab === "stages"
                      ? "border-[#21409A] text-[#21409A]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  )}
                >
                  ⚡ Chuyển Giai Đoạn Nhanh
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStageDialogTab("deadlines")}
                  className={cn(
                    "pb-2.5 px-3 text-xs font-bold transition-colors border-b-2",
                    activeStageDialogTab === "deadlines"
                      ? "border-[#21409A] text-[#21409A]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  )}
                >
                  📅 Chỉnh Sửa Mốc Thời Gian Chi Tiết
                </button>
              </div>

              {/* Tab Contents */}
              <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4">
                {activeStageDialogTab === "stages" ? (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Lựa chọn hành động để <strong>chốt hạn ngay lập tức</strong> và chuyển tiếp sang giai đoạn nghiệp vụ kế tiếp:
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Chốt Giai đoạn 1 */}
                      <div className="p-3.5 border rounded-xl hover:border-blue-400 bg-white transition-all space-y-2 shadow-xs">
                        <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                          <FileText className="h-4 w-4 text-blue-600" />
                          Giai đoạn 1: Cá nhân kê khai
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          Chốt hạn nộp cá nhân (Mẫu 01/02), chuyển sang giai đoạn Chi bộ Đảng & Đơn vị rà soát.
                        </p>
                        <Button
                          size="sm"
                          disabled={executingStageAction}
                          onClick={() => handleExecuteStageAction("STAGE_1_INDIVIDUAL", "END_STAGE", "Kết thúc sớm GĐ 1")}
                          className="w-full bg-[#21409A] hover:bg-[#1a347d] text-white text-xs h-7"
                        >
                          ⚡ Chốt & Chuyển sang GĐ 2
                        </Button>
                      </div>

                      {/* Chốt Giai đoạn 2 */}
                      <div className="p-3.5 border rounded-xl hover:border-purple-400 bg-white transition-all space-y-2 shadow-xs">
                        <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                          <ShieldCheck className="h-4 w-4 text-purple-600" />
                          Giai đoạn 2: Chi bộ nhận xét
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          Chi bộ hoàn tất nhận xét đảng viên, chuyển sang GĐ 3: Đơn vị họp bình xét & bỏ phiếu kín.
                        </p>
                        <Button
                          size="sm"
                          disabled={executingStageAction}
                          onClick={() => handleExecuteStageAction("STAGE_2_PARTY_REVIEW", "END_STAGE", "Kết thúc sớm GĐ 2")}
                          className="w-full bg-purple-700 hover:bg-purple-800 text-white text-xs h-7"
                        >
                          ⚡ Chốt & Chuyển sang GĐ 3
                        </Button>
                      </div>

                      {/* Chốt Giai đoạn 3 */}
                      <div className="p-3.5 border rounded-xl hover:border-amber-400 bg-white transition-all space-y-2 shadow-xs">
                        <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                          <Users className="h-4 w-4 text-amber-600" />
                          Giai đoạn 3: Đơn vị bình xét
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          Chốt nộp hồ sơ cấp khoa/phòng, chuyển toàn bộ lên Hội đồng trường thẩm định & bỏ phiếu.
                        </p>
                        <Button
                          size="sm"
                          disabled={executingStageAction}
                          onClick={() => handleExecuteStageAction("STAGE_3_UNIT_MEETING", "END_STAGE", "Kết thúc sớm GĐ 3")}
                          className="w-full bg-amber-600 hover:bg-amber-700 text-white text-xs h-7"
                        >
                          ⚡ Chốt & Chuyển sang GĐ 4
                        </Button>
                      </div>

                      {/* Chốt Giai đoạn 4 */}
                      <div className="p-3.5 border rounded-xl hover:border-emerald-400 bg-white transition-all space-y-2 shadow-xs">
                        <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                          <Award className="h-4 w-4 text-emerald-600" />
                          Giai đoạn 4: Hội đồng trường
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          Hội đồng thẩm định xong, ra quyết định khen thưởng chính thức và đóng đợt đánh giá.
                        </p>
                        <Button
                          size="sm"
                          disabled={executingStageAction}
                          onClick={() => handleExecuteStageAction("STAGE_4_COUNCIL_APPRAISAL", "END_STAGE", "Hoàn tất toàn đợt")}
                          className="w-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs h-7"
                        >
                          ⚡ Hoàn tất & Đóng đợt
                        </Button>
                      </div>
                    </div>

                    {/* Tiện ích kiểm thử Testing Helpers */}
                    <div className="p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                        <PlayCircle className="h-4 w-4 text-amber-600" />
                        Tiện ích Hỗ trợ Kiểm thử (Testing / QA Helpers)
                      </div>
                      <p className="text-[11px] text-amber-800">
                        Mở lại các giai đoạn trước nếu muốn cán bộ hoặc đơn vị nộp bổ sung hồ sơ phục vụ kiểm thử:
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={executingStageAction}
                          onClick={() => handleExecuteStageAction("STAGE_1_INDIVIDUAL", "REOPEN_STAGE", "Mở lại GĐ 1")}
                          className="text-xs bg-white text-blue-700 border-blue-300 hover:bg-blue-50 h-7"
                        >
                          🔄 Mở lại GĐ 1 (Gia hạn 7 ngày nộp cá nhân)
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={executingStageAction}
                          onClick={() => handleExecuteStageAction("STAGE_3_UNIT_MEETING", "REOPEN_STAGE", "Mở lại GĐ 3")}
                          className="text-xs bg-white text-amber-700 border-amber-300 hover:bg-amber-50 h-7"
                        >
                          🔄 Mở lại GĐ 3 (Gia hạn 7 ngày nộp đơn vị)
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Tab: Chỉnh sửa các mốc thời gian */
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="editName" className="text-xs font-semibold text-slate-700">
                        Tên đợt đánh giá
                      </Label>
                      <Input
                        id="editName"
                        value={editDeadlinesData.name}
                        onChange={(e) =>
                          setEditDeadlinesData({ ...editDeadlinesData, name: e.target.value })
                        }
                        className="text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="editStartDate" className="text-xs font-semibold text-slate-700">
                          Ngày bắt đầu đợt
                        </Label>
                        <Input
                          id="editStartDate"
                          type="date"
                          value={editDeadlinesData.startDate}
                          onChange={(e) =>
                            setEditDeadlinesData({ ...editDeadlinesData, startDate: e.target.value })
                          }
                          className="text-xs"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="editPersonalDl" className="text-xs font-semibold text-slate-700">
                          Hạn nộp Cá nhân (Mẫu 01/02)
                        </Label>
                        <Input
                          id="editPersonalDl"
                          type="datetime-local"
                          value={editDeadlinesData.personalDeadline}
                          onChange={(e) =>
                            setEditDeadlinesData({ ...editDeadlinesData, personalDeadline: e.target.value })
                          }
                          className="text-xs border-amber-300 bg-amber-50/20"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="editUnitDl" className="text-xs font-semibold text-slate-700">
                          Hạn nộp Đơn vị (Mẫu 06/07)
                        </Label>
                        <Input
                          id="editUnitDl"
                          type="datetime-local"
                          value={editDeadlinesData.unitDeadline}
                          onChange={(e) =>
                            setEditDeadlinesData({ ...editDeadlinesData, unitDeadline: e.target.value })
                          }
                          className="text-xs border-red-300 bg-red-50/20"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="editEndDl" className="text-xs font-semibold text-slate-700">
                          Ngày kết thúc đợt (Hội đồng)
                        </Label>
                        <Input
                          id="editEndDl"
                          type="datetime-local"
                          value={editDeadlinesData.endDate}
                          onChange={(e) =>
                            setEditDeadlinesData({ ...editDeadlinesData, endDate: e.target.value })
                          }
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
                        className="bg-[#21409A] hover:bg-[#1a347d] text-white font-semibold text-xs"
                      >
                        {executingStageAction ? "Đang lưu..." : "Lưu Thay Đổi Mốc Thời Gian"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <DialogFooter className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStageDialogOpen(false)}
                  disabled={executingStageAction}
                >
                  Đóng cửa sổ
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
