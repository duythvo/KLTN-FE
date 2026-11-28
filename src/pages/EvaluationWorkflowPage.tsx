import { OpenVoteBanner } from "@/features/evaluation/meeting/OpenVoteBanner";
import { PhaseTimeline } from "@/components/common/PhaseTimeline";
import { evaluationProgress, evaluationStageItems } from "@/features/evaluation/stages";
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  FileText,
  Users,
  Award,
  ArrowRight,
  Lock,
  Info,
  FastForward,
  Settings2,
  RotateCcw,
  Target,
  Clock,
  Check,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { EVALUATION_ADMIN_MESSAGES as MSG } from "@/constants/messages-evaluation-admin";
import { evaluationApi } from "@/features/evaluation/api";
import { useAuth } from "@/context/AuthContext";
import {
  isAdmin,
  isEmulationCouncilMember,
  isUnitOperator,
  declaresEvaluation,
} from "@/lib/roleUtils";
import type { PeriodResponseDto } from "@/services/evaluation.types";
import { useEvaluationDevTools } from "@/features/evaluation/useEvaluationDevTools";

export type WorkflowStageId =
  | "STAGE_1_INDIVIDUAL"
  | "STAGE_2_UNIT_MEETING"
  | "STAGE_3_SCHOOL_PUBLISH";

export type UserPerspective = "ALL" | "STAFF" | "UNIT" | "COUNCIL";

interface StageTask {
  id: string;
  title: string;
  role: "STAFF" | "UNIT" | "COUNCIL";
  roleLabel: string;
  desc: string;
  forms: string[];
  actionLabel: string;
  actionPath: string;
  isPrimary?: boolean;
  /** Việc hỗ trợ, không bắt buộc: hiện riêng, không đánh số bước. */
  optional?: boolean;
}

interface WorkflowStageConfig {
  id: WorkflowStageId;
  step: number;
  title: string;
  subtitle: string;
  objective: string;
  participants: string;
  /** Tiêu đề / mục tiêu / người tham gia theo góc nhìn vai trò. */
  view?: Partial<Record<"STAFF" | "UNIT", { subtitle: string; objective: string; participants: string }>>;
  dateRange: (period?: PeriodResponseDto | null) => string;
  deadlineText: (period?: PeriodResponseDto | null) => string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  tasks: StageTask[];
}

export default function EvaluationWorkflowPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [periodsLoaded, setPeriodsLoaded] = useState(false);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [activeStageId, setActiveStageId] = useState<WorkflowStageId>("STAGE_1_INDIVIDUAL");

  // Determine user's evaluation role capabilities
  const isSuper = isAdmin(user);
  // cùng vai trò với nhóm menu (Sidebar): Đơn vị / HĐ TĐKT Trường — không lẫn vai trò phân hệ Sáng kiến
  const isUnitManager = isUnitOperator(user);
  const isCouncil = isEmulationCouncilMember(user);

  // Set default role perspective based on user's highest role
  const defaultPerspective: UserPerspective = useMemo(() => {
    if (isSuper) return "ALL";
    if (isUnitManager) return "UNIT";
    if (isCouncil) return "COUNCIL";
    return "STAFF";
  }, [isSuper, isUnitManager, isCouncil]);

  const [perspective, setPerspective] = useState<UserPerspective>(defaultPerspective);

  // Sync perspective when user auth loads
  useEffect(() => {
    setPerspective(defaultPerspective);
  }, [defaultPerspective]);

  // Load periods - Chỉ hiển thị đợt đánh giá đang mở (OPEN)
  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        const openPeriods = (data || []).filter((p) => p.status === "OPEN");
        setPeriods(openPeriods);
        if (openPeriods.length > 0) {
          setSelectedPeriodId(openPeriods[0].id);
        } else {
          setSelectedPeriodId("");
        }
      })
      .catch((err) => console.error("Lỗi khi tải danh sách đợt đánh giá:", err))
      .finally(() => setPeriodsLoaded(true));
  }, []);

  // bước bắt buộc nào đã xong (BE tính theo dữ liệu thật của người đang đăng nhập)
  const [progress, setProgress] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (!selectedPeriodId) return;
    evaluationApi
      .getWorkflowProgress(selectedPeriodId)
      .then(setProgress)
      .catch(() => setProgress({}));
  }, [selectedPeriodId]);

  const handleTaskNavigate = (path: string) => {
    if (!selectedPeriodId) {
      navigate(path);
      return;
    }
    const separator = path.includes("?") ? "&" : "?";
    if (path.includes("periodId=")) {
      navigate(path);
    } else {
      navigate(`${path}${separator}periodId=${selectedPeriodId}`);
    }
  };

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);

  // Giai đoạn hiện tại: backend tính theo mốc (activeStage); đợt đã kết thúc → giai đoạn cuối
  const computeCurrentStage = (period?: PeriodResponseDto | null): WorkflowStageId => {
    if (!period) return "STAGE_1_INDIVIDUAL";
    if (period.status === "CLOSED" || period.status === "ARCHIVED" || period.activeStage === "STAGE_DONE") return "STAGE_3_SCHOOL_PUBLISH";
    const known: string[] = ["STAGE_1_INDIVIDUAL", "STAGE_2_UNIT_MEETING", "STAGE_3_SCHOOL_PUBLISH"];
    return known.includes(period.activeStage ?? "") ? period.activeStage as WorkflowStageId : "STAGE_1_INDIVIDUAL";
  };

  const currentRealStage = computeCurrentStage(selectedPeriod);

  // Điều phối giai đoạn (kết thúc sớm / mở lại / nhảy): công cụ kiểm thử — lịch đợt khoá sau khi phát hành; chỉ khi bật APP_TEST_TOOLS_ENABLED
  const devTools = useEvaluationDevTools();
  const canManageStages = devTools && (
    isSuper ||
    user?.roles?.some((r) => r.name === "ADMIN_TCHC"));

  const [stageControlModalOpen, setStageControlModalOpen] = useState(false);
  const [stageActionLoading, setStageActionLoading] = useState(false);
  const [confirm, confirmDialog] = useConfirmDialog();

  const reloadPeriods = async () => {
    try {
      const data = await evaluationApi.getPeriods();
      setPeriods((data || []).filter((p) => p.status === "OPEN"));
    } catch (e) {
      console.error(e);
    }
  };

  const handleFastEndStage = async (stage: string, title: string) => {
    if (!selectedPeriodId) return;
    // GĐ3 là giai đoạn cuối: kết thúc sớm = đóng đợt (khác các giai đoạn trước) — hỏi rõ, nút đỏ
    const closesPeriod = stage === "STAGE_3_SCHOOL_PUBLISH";
    const ok = await confirm({
      title: `${title}?`,
      description: closesPeriod ? "Chốt ngay mọi khoa còn chờ Hội đồng trường (chưa đủ phiếu theo quy tắc ≥ 50%, 0 phiếu = Trường từ chối) và kết thúc đợt. Không mở lại được."
        : "Mốc thời hạn sẽ được chốt ngay và hệ thống chuyển sang giai đoạn kế tiếp.",
      confirmText: closesPeriod ? "Kết thúc đợt" : "Xác nhận",
      destructive: closesPeriod,
    });
    if (!ok) return;
    setStageActionLoading(true);
    try {
      await evaluationApi.endStageEarly(selectedPeriodId, {
        stage,
        action: "END_STAGE",
      });
      toast.success(MSG.endStageSuccess);
      await reloadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.endStageFailed));
    } finally {
      setStageActionLoading(false);
    }
  };

  const handleCustomStageAction = async (stage: string, action: "END_STAGE" | "REOPEN_STAGE" | "FAST_FORWARD", targetStage?: string) => {
    if (!selectedPeriodId) return;
    setStageActionLoading(true);
    try {
      await evaluationApi.endStageEarly(selectedPeriodId, {
        stage,
        action,
        targetStage,
      });
      toast.success(MSG.updateStageSuccess);
      setStageControlModalOpen(false);
      await reloadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.updateStageFailed));
    } finally {
      setStageActionLoading(false);
    }
  };

  // Set default selected stage to current active stage when period changes
  useEffect(() => {
    if (selectedPeriod) {
      setActiveStageId(computeCurrentStage(selectedPeriod));
    }
  }, [selectedPeriodId]);

  // Stage configurations
  const stages: WorkflowStageConfig[] = [
    {
      id: "STAGE_1_INDIVIDUAL",
      step: 1,
      title: "Giai đoạn 1",
      subtitle: "Cá nhân Tự đánh giá & Kê khai",
      objective: "Toàn bộ Viên chức, Giảng viên và Người lao động điền Phiếu tự đánh giá và đăng ký danh hiệu thi đua. Nộp xong hồ sơ vào danh sách bình xét; hết hạn nộp hồ sơ cá nhân thì danh sách được chốt.",
      participants: "Toàn thể Viên chức, Giảng viên, Người lao động trong toàn trường",
      dateRange: (p) => p?.startDate ? `Từ ${new Date(p.startDate).toLocaleDateString("vi-VN")}` : "Đầu năm học",
      deadlineText: (p) => p?.personalDeadline ? `Hạn chót: ${new Date(p.personalDeadline).toLocaleDateString("vi-VN")}` : "Hạn chót: 10/07",
      icon: FileText,
      color: "blue",
      tasks: [
        {
          id: "task_1_2",
          title: "Kê khai phiếu tự đánh giá (Mẫu 01/02)",
          role: "STAFF",
          roleLabel: "Viên chức cá nhân",
          desc: "Tự đánh giá kết quả thực hiện nhiệm vụ công tác, chọn mức xếp loại đề xuất (Hoàn thành Xuất sắc / Tốt / Hoàn thành) và đăng ký danh hiệu thi đua.",
          forms: ["Mẫu 01 (viên chức)"],
          actionLabel: "Kê khai Mẫu 01/02",
          actionPath: "/evaluation/my-dossier",
          isPrimary: true,
        },
        {
          id: "task_1_5",
          optional: true,
          title: "Nhập hộ hồ sơ cho cán bộ không thể thao tác trực tiếp",
          role: "UNIT",
          roleLabel: "Thư ký / QTV Khoa",
          desc: "Hỗ trợ nhập hồ sơ tự đánh giá cho cán bộ ốm đau, đi công tác nước ngoài hoặc người lao động không sử dụng máy tính.",
          forms: ["Mẫu 01/02"],
          actionLabel: "Nhập hộ hồ sơ",
          actionPath: "/unit/proxy-evaluation",
        },
      ],
    },
    {
      id: "STAGE_2_UNIT_MEETING",
      step: 2,
      title: "Giai đoạn 2",
      subtitle: "Bình xét thi đua",
      objective: "Trưởng khoa chủ trì họp bình xét (biểu quyết qua mã QR hoặc phiếu giấy), chấm điểm đơn vị 100đ (Mẫu 07) và tải trọn bộ hồ sơ CV 882 (.ZIP) để ký duyệt nộp cấp Trường.",
      participants: "Trưởng đơn vị (Chủ trì), Toàn thể Viên chức trong đơn vị, Thư ký ghi biên bản",
      dateRange: (p) => p?.personalDeadline ? `Sau ${new Date(p.personalDeadline).toLocaleDateString("vi-VN")}` : "Từ 15/07 đến 20/07",
      deadlineText: (p) => p?.unitDeadline ? `Hạn chót: ${new Date(p.unitDeadline).toLocaleDateString("vi-VN")} 16:00` : "Hạn chót: 20/07 16:00",
      icon: Users,
      color: "emerald",
      tasks: [
        {
          id: "task_3_1",
          title: "Họp đơn vị & bình xét cá nhân",
          role: "UNIT",
          roleLabel: "Trưởng khoa (Chủ trì) & Thư ký",
          desc: "Nhập thông tin phiên họp (sĩ số, chủ trì, thư ký); Rà soát mức xếp loại cá nhân; Biểu quyết danh hiệu thi đua qua QR Code trên điện thoại hoặc nhập trực tiếp số phiếu từ phiếu giấy (khống chế trần ≤ 15% CSTĐCS).",
          forms: ["Phiếu biểu quyết QR", "Bảng biểu quyết cá nhân", "Cảnh báo trần 15% CSTĐCS"],
          actionLabel: "Họp bình xét",
          actionPath: "/unit/quality-evaluation?tab=meeting_individual",
          isPrimary: true,
        },
        {
          id: "task_3_2",
          title: "Đánh giá tập thể đơn vị (Mẫu 07)",
          role: "UNIT",
          roleLabel: "Trưởng đơn vị",
          desc: "Trưởng khoa tự chấm 5 tiêu chí (thang điểm 100) theo Mẫu 07; xếp loại đơn vị và đề xuất danh hiệu thi đua (Tập thể LĐTT / LĐXS). Tự động kiểm tra điều kiện kỷ luật.",
          forms: ["Mẫu 07 Phiếu đánh giá đơn vị (100đ)", "Đề xuất Tập thể LĐTT / LĐXS"],
          actionLabel: "Đánh giá tập thể",
          actionPath: "/unit/quality-evaluation?tab=collective",
          isPrimary: true,
        },
        {
          id: "task_3_3",
          title: "Tổng hợp hồ sơ CV 882 & ký nộp lên Trường",
          role: "UNIT",
          roleLabel: "Trưởng đơn vị & Thư ký",
          desc: "Tự động kết xuất trọn bộ tài liệu chuẩn CV 882 (Tờ trình số 01, Biên bản số 02, Bảng tổng hợp Mẫu 03 Excel, Mẫu 07, Mẫu 06 CSTĐCS); tải trọn gói .ZIP và ký duyệt nộp điện tử.",
          forms: ["Tờ trình số 01 Word", "Biên bản họp số 02 Word", "Mẫu 03 Excel", "Gói trọn bộ .ZIP"],
          actionLabel: "Ký & nộp lên Trường",
          actionPath: "/unit/quality-evaluation?tab=proposal",
          isPrimary: true,
        },
        {
          id: "task_3_4",
          title: "Bỏ phiếu biểu quyết qua mã QR",
          role: "STAFF",
          roleLabel: "Toàn thể Viên chức",
          desc: "Viên chức tham dự cuộc họp quét mã QR trên màn hình chiếu bằng điện thoại, vào phòng bỏ phiếu nhanh gọn với giao diện cảm ứng 1 chạm để tín nhiệm các danh hiệu thi đua.",
          forms: ["Phòng bỏ phiếu di động (QR Voting Room)"],
          actionLabel: "Vào phòng bỏ phiếu",
          actionPath: "/evaluation/unit-voting",
        },
      ],
    },
    {
      id: "STAGE_3_SCHOOL_PUBLISH",
      step: 3,
      title: "Giai đoạn 3",
      subtitle: "Hội đồng trường duyệt và công bố",
      objective: "Phòng TC-HC lập Hội đồng trường (chốt thành viên); thành viên bỏ phiếu Đồng ý / Không đồng ý từng khoa. Đồng ý ≥ 50% số phiếu đã bỏ: Trường đã duyệt; ngược lại hoặc 0 phiếu: Trường từ chối. Kết quả ghi Lịch sử thi đua (Cơ quan ban hành: Trường ĐHCN TPHCM).",
      participants: "Phòng TC-HC, Thành viên Hội đồng trường",
      dateRange: (p) => p?.unitDeadline ? `Sau ${new Date(p.unitDeadline).toLocaleDateString("vi-VN")}` : "Sau hạn nộp hồ sơ đơn vị",
      deadlineText: (p) => p?.endDate ? `Hạn công bố: ${new Date(p.endDate).toLocaleDateString("vi-VN")}` : "Hạn công bố",
      icon: Award,
      color: "purple",
      tasks: [{
        id: "task_4_1", title: "Lập Hội đồng trường & bỏ phiếu duyệt các khoa", role: "COUNCIL", roleLabel: "Phòng TC-HC / Hội đồng trường",
        desc: "TC-HC chọn thành viên (không sửa sau khi chốt). Đủ mọi thành viên bỏ phiếu cho một khoa thì chốt khoa đó ngay; còn thiếu thì chốt khi hết hạn công bố.",
        forms: ["Phiếu bầu điện tử"], actionLabel: "Hội đồng trường", actionPath: "/evaluation/school-council", isPrimary: true,
      }],
    },
  ];

  const selectedStage = stages.find((s) => s.id === activeStageId) || stages[0];
  const stageView = (perspective !== "ALL" && perspective !== "COUNCIL" && selectedStage.view?.[perspective]) || selectedStage;

  // Filter tasks based on selected perspective
  const filteredTasks = selectedStage.tasks.filter((t) => {
    // người không thuộc diện kê khai không có bước "Kê khai Mẫu 01/02"
    if (t.id === "task_1_2" && !declaresEvaluation(user)) return false;
    if (t.id === "task_1_5") return false; // nộp hộ tạm ẩn (PHASE-16 E)
    if (perspective === "ALL") return true;
    if (perspective === "STAFF") return t.role === "STAFF";
    if (perspective === "UNIT") return t.role === "UNIT";
    if (perspective === "COUNCIL") return t.role === "COUNCIL";
    return true;
  });

  const requiredTasks = filteredTasks.filter((t) => !t.optional);
  const optionalTasks = filteredTasks.filter((t) => t.optional);
  const currentStepIndex = requiredTasks.findIndex((t) => !progress[t.id]);

  const getStageStatus = (stageId: WorkflowStageId) => {
    const order: WorkflowStageId[] = ["STAGE_1_INDIVIDUAL", "STAGE_2_UNIT_MEETING", "STAGE_3_SCHOOL_PUBLISH"];
    const currentIndex = order.indexOf(currentRealStage);
    const stageIndex = order.indexOf(stageId);

    if (stageIndex < currentIndex) return "COMPLETED";
    if (stageIndex === currentIndex) return "IN_PROGRESS";
    return "UPCOMING";
  };

  const currentStageConfig = stages.find((s) => s.id === currentRealStage);
  const hasPerspectiveSwitch = isSuper || isUnitManager || isCouncil;

  // no open period: nothing to follow yet, so show only a notice
  if (periodsLoaded && !selectedPeriod) {
    return (
      <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
        <PageHeader breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Quy trình" }]} title="Quy trình đánh giá & thi đua" />
        <Card className="border border-dashed border-slate-300 bg-white shadow-xs">
          <CardContent className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#21409A]">
              <Lock className="h-6 w-6" aria-hidden />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Chưa có đợt đánh giá viên chức</h2>
            <p className="text-sm text-slate-600">Quy trình sẽ hiển thị khi có đợt đánh giá đang mở.</p>
            {(isSuper || user?.roles?.some((r) => r.name === "ADMIN_TCHC")) && (
              <Button className="mt-2 bg-[#21409A] text-white hover:bg-[#1b347d]" onClick={() => navigate("/admin/evaluation-periods")}>
                Quản lý đợt đánh giá
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Quy trình" }]}
        title="Quy trình đánh giá & thi đua"
        actions={
          selectedPeriod ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">Đợt đang mở:</span>
              <strong className="font-semibold text-[#21409A]">Năm học {selectedPeriod.academicYear}</strong>
              <Badge variant="success" className="text-xs">Đang mở</Badge>
            </div>
          ) : (
            <Badge variant="secondary" className="gap-1.5 text-xs">
              <Lock className="h-4 w-4" />
              Chưa có đợt đánh giá đang mở
            </Badge>
          )
        }
      />

      <OpenVoteBanner />

      {selectedPeriod && (
        <PhaseTimeline
          title="Giai đoạn đánh giá"
          items={evaluationStageItems({ ...selectedPeriod, activeStage: currentRealStage })}
          progress={evaluationProgress({ ...selectedPeriod, activeStage: currentRealStage })}
          selectedKey={activeStageId}
          onSelect={key => { if (getStageStatus(key as WorkflowStageId) !== "UPCOMING") setActiveStageId(key as WorkflowStageId); }}
        />
      )}

      {/* ─── Admin Stage Control Bar ─────────────────────────────────────── */}
      {canManageStages && selectedPeriod && (
        <Card className="border border-slate-200 bg-slate-50 shadow-2xs">
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">Điều phối giai đoạn</span>
                <Badge variant="outline" className="text-xs">
                  Đang ở: {currentStageConfig?.title}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {currentRealStage === "STAGE_1_INDIVIDUAL" && (
                  <Button
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleFastEndStage("STAGE_1_INDIVIDUAL", "Kết thúc sớm giai đoạn 1")}
                    className="bg-[#21409A] hover:bg-[#1b347d] text-white gap-1.5"
                  >
                    <FastForward className="h-4 w-4" />
                    Kết thúc sớm GĐ 1
                  </Button>
                )}

                {currentRealStage === "STAGE_2_UNIT_MEETING" && (
                  <Button
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleFastEndStage("STAGE_2_UNIT_MEETING", "Kết thúc sớm giai đoạn 2")}
                    className="bg-[#21409A] hover:bg-[#1b347d] text-white gap-1.5"
                  >
                    <FastForward className="h-4 w-4" />
                    Kết thúc sớm GĐ 2
                  </Button>
                )}

                {currentRealStage === "STAGE_3_SCHOOL_PUBLISH" && selectedPeriod?.status === "OPEN" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={stageActionLoading}
                    onClick={() => handleFastEndStage("STAGE_3_SCHOOL_PUBLISH", "Kết thúc đợt ngay")}
                    className="gap-1.5 border-red-300 text-red-700 hover:bg-red-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Kết thúc đợt (chốt Hội đồng trường)
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setStageControlModalOpen(true)}
                  className="gap-1.5 text-slate-700"
                >
                  <Settings2 className="h-4 w-4" />
                  Tùy chỉnh
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ─── Perspective Filter (Góc nhìn vai trò) ────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-base font-semibold text-slate-900">Việc cần làm trong giai đoạn</span>
          {!hasPerspectiveSwitch && (
            <Badge variant="default" className="text-xs">
              Viên chức / Giảng viên
            </Badge>
          )}
        </div>

        {hasPerspectiveSwitch && (
          <Tabs value={perspective} onValueChange={(v) => setPerspective(v as UserPerspective)}>
            <TabsList className="h-auto flex-wrap bg-slate-100 p-1 border border-slate-200 rounded-lg">
              {isSuper && (
                <TabsTrigger value="ALL" className="rounded-md text-xs font-semibold">
                  Tất cả ({selectedStage.tasks.length})
                </TabsTrigger>
              )}
              <TabsTrigger value="STAFF" className="rounded-md text-xs font-semibold">
                Cá nhân
              </TabsTrigger>
              {(isSuper || isUnitManager) && (
                <TabsTrigger value="UNIT" className="rounded-md text-xs font-semibold">
                  Đơn vị
                </TabsTrigger>
              )}
              {(isSuper || isCouncil) && (
                <TabsTrigger value="COUNCIL" className="rounded-md text-xs font-semibold">
                  Hội đồng Trường
                </TabsTrigger>
              )}
            </TabsList>
          </Tabs>
        )}
      </div>

      {/* ─── Stage Detailed View ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6">
        {/* Action Checklist */}
        <div className="space-y-4">
          <Card className="border border-slate-200 bg-slate-50 shadow-none">
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-primary">
                  {selectedStage.title}: {stageView.subtitle}
                </h3>
                {getStageStatus(selectedStage.id) === "IN_PROGRESS" && <Badge variant="success" className="text-xs">Đang diễn ra</Badge>}
                {getStageStatus(selectedStage.id) === "COMPLETED" && <Badge variant="secondary" className="text-xs">Đã kết thúc</Badge>}
              </div>
              <p className="flex gap-2 text-sm text-slate-700">
                <Target className="mt-0.5 h-4 w-4 shrink-0 text-[#21409A]" />
                {stageView.objective}
              </p>
              <div className="flex flex-col gap-2 text-sm text-slate-600 sm:flex-row sm:gap-6">
                <span className="flex items-center gap-2">
                  <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                  {selectedStage.deadlineText(selectedPeriod)}
                </span>
                <span className="flex gap-2">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  {stageView.participants}
                </span>
              </div>
            </CardContent>
          </Card>

          {filteredTasks.length === 0 ? (
            <Card className="border border-dashed border-slate-300 bg-slate-50 shadow-none">
              <CardContent className="p-8 text-center text-sm space-y-2">
                <Info className="h-5 w-5 text-slate-400 mx-auto" />
                <p className="font-medium text-slate-700">
                  Vai trò của bạn không có nhiệm vụ trong giai đoạn này.
                </p>
                {isSuper && (
                  <div className="pt-2">
                    <Button
                      size="sm"
                      variant="link"
                      onClick={() => setPerspective("ALL")}
                      className="text-[#21409A] font-semibold"
                    >
                      Xem tất cả vai trò
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {requiredTasks.length > 0 && (
                <ol>
                  {requiredTasks.map((task, i) => {
                    const last = i === requiredTasks.length - 1;
                    const done = !!progress[task.id];
                    const current = i === currentStepIndex;
                    return (
                      <li key={task.id} className="relative flex gap-4">
                        {/* step marker + line to the next step (green once this step is done) */}
                        <div className="flex flex-col items-center">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                              done
                                ? "bg-emerald-600 text-white"
                                : current
                                  ? "bg-[#21409A] text-white ring-4 ring-[#21409A]/15"
                                  : "bg-white text-slate-500 ring-2 ring-slate-300"
                            }`}
                          >
                            {done ? <Check className="h-5 w-5" aria-label="Đã hoàn thành" /> : i + 1}
                          </span>
                          {!last && <span className={`w-0.5 flex-1 ${done ? "bg-emerald-500" : "bg-slate-200"}`} aria-hidden />}
                        </div>
                        <Card
                          className={`mb-4 min-w-0 flex-1 shadow-2xs ${
                            done
                              ? "border-emerald-200 bg-emerald-50/40"
                              : current
                                ? "border-[#21409A]/40 bg-blue-50/40"
                                : "border-slate-200"
                          }`}
                        >
                          <CardContent className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center" title={task.desc}>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-slate-900">{task.title}</p>
                                {done && (
                                  <Badge variant="success" className="gap-1 text-xs">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Hoàn thành
                                  </Badge>
                                )}
                                {current && <Badge variant="default" className="text-xs">Bước hiện tại</Badge>}
                              </div>
                              <p className="text-xs text-slate-500">{task.roleLabel}</p>
                            </div>
                            <Button
                              size="sm"
                              variant={current ? "default" : "outline"}
                              onClick={() => handleTaskNavigate(task.actionPath)}
                              className={`shrink-0 gap-1.5 ${current ? "bg-[#21409A] text-white hover:bg-[#1b347d]" : "text-slate-700"}`}
                            >
                              {done ? "Xem lại" : task.actionLabel}
                              <ArrowRight className="h-4 w-4" />
                            </Button>
                          </CardContent>
                        </Card>
                      </li>
                    );
                  })}
                </ol>
              )}

              {optionalTasks.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-slate-700">
                    Việc hỗ trợ <span className="font-normal text-slate-500">(không bắt buộc, làm khi cần)</span>
                  </p>
                  <Card className="border border-dashed border-slate-300 shadow-none">
                    <ul className="divide-y divide-slate-100">
                      {optionalTasks.map((task) => (
                        <li key={task.id} className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center" title={task.desc}>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-slate-900">{task.title}</p>
                            <p className="text-xs text-slate-500">{task.roleLabel}</p>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleTaskNavigate(task.actionPath)}
                            className="shrink-0 gap-1.5 text-[#21409A]"
                          >
                            {task.actionLabel}
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal Tùy chỉnh giai đoạn */}
      <Dialog open={stageControlModalOpen} onOpenChange={setStageControlModalOpen}>
        <DialogContent className="sm:max-w-[550px]" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-[#21409A]" />
              Tùy chỉnh giai đoạn
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
              <div className="font-semibold text-slate-900">{selectedPeriod?.name}</div>
              <div className="text-slate-600">
                Giai đoạn hiện hành: <strong>{currentStageConfig?.subtitle}</strong>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-sm font-semibold text-slate-900 block">Chuyển đến giai đoạn</span>
              <div className="grid grid-cols-1 gap-2">
                {stages.map((st) => (
                  <Button
                    key={st.id}
                    variant="outline"
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleCustomStageAction(st.id, "FAST_FORWARD", st.id)}
                    className={`justify-between text-xs ${
                      st.id === currentRealStage
                        ? "border-[#21409A] bg-blue-50 text-[#21409A] font-semibold"
                        : "text-slate-700"
                    }`}
                  >
                    <span>{st.subtitle}</span>
                    {st.id === currentRealStage ? (
                      <span className="text-xs text-[#21409A]">Hiện tại</span>
                    ) : (
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    )}
                  </Button>
                ))}
              </div>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
              <span className="text-sm font-semibold text-amber-700 block">Mở lại giai đoạn</span>
              <p className="text-xs text-amber-700">Mở lại sẽ gia hạn thêm 7 ngày để nộp bổ sung.</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={stageActionLoading}
                  onClick={() => handleCustomStageAction("STAGE_1_INDIVIDUAL", "REOPEN_STAGE")}
                  className="gap-1.5 bg-white text-slate-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  Mở lại GĐ 1
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={stageActionLoading}
                  onClick={() => handleCustomStageAction("STAGE_2_UNIT_MEETING", "REOPEN_STAGE")}
                  className="gap-1.5 bg-white text-slate-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  Mở lại GĐ 2
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStageControlModalOpen(false)}
              disabled={stageActionLoading}
            >
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {confirmDialog}
    </div>
  );
}
