import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  FileText,
  Users,
  Award,
  ArrowRight,
  ShieldCheck,
  Gavel,
  Lock,
  Info,
  FastForward,
  Settings2,
  RotateCcw,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  isDeptAdmin,
  isDeptHead,
  isCouncilMember,
  isUniversityAdmin,
} from "@/lib/roleUtils";
import type { PeriodResponseDto } from "@/services/evaluation.types";

export type WorkflowStageId =
  | "STAGE_1_INDIVIDUAL"
  | "STAGE_2_PARTY_REVIEW"
  | "STAGE_3_UNIT_MEETING"
  | "STAGE_4_COUNCIL_APPRAISAL"
  | "STAGE_5_DECISION_ARCHIVE";

export type UserPerspective = "ALL" | "STAFF" | "UNIT" | "PARTY" | "COUNCIL";

interface StageTask {
  id: string;
  title: string;
  role: "STAFF" | "UNIT" | "PARTY" | "COUNCIL";
  roleLabel: string;
  desc: string;
  forms: string[];
  actionLabel: string;
  actionPath: string;
  isPrimary?: boolean;
}

interface StageDoc {
  code: string;
  name: string;
  type: "Word" | "Excel" | "PDF Scan" | "ZIP";
  creator: string;
  note: string;
}

interface WorkflowStageConfig {
  id: WorkflowStageId;
  step: number;
  title: string;
  subtitle: string;
  objective: string;
  participants: string;
  dateRange: (period?: PeriodResponseDto | null) => string;
  deadlineText: (period?: PeriodResponseDto | null) => string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  tasks: StageTask[];
  docs: StageDoc[];
}

export default function EvaluationWorkflowPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [activeStageId, setActiveStageId] = useState<WorkflowStageId>("STAGE_1_INDIVIDUAL");

  // Determine user's evaluation role capabilities
  const isSuper = isAdmin(user);
  const isUnitManager =
    isDeptHead(user) ||
    isDeptAdmin(user) ||
    user?.roles?.some((r) => r.name === "THU_KY" || r.name === "QUAN_TRI_VIEN_KHOA");
  const isPartyMember = user?.roles?.some(
    (r) => r.name === "BI_THU_CHI_BO" || r.name === "CHI_UY_VIEN"
  );
  const isCouncil = isCouncilMember(user) || isUniversityAdmin(user);

  // Set default role perspective based on user's highest role
  const defaultPerspective: UserPerspective = useMemo(() => {
    if (isSuper) return "ALL";
    if (isUnitManager) return "UNIT";
    if (isPartyMember) return "PARTY";
    if (isCouncil) return "COUNCIL";
    return "STAFF";
  }, [isSuper, isUnitManager, isPartyMember, isCouncil]);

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
      .catch((err) => console.error("Lỗi khi tải danh sách đợt đánh giá:", err));
  }, []);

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

  // Auto-detect current stage based on active period and today's date
  const computeCurrentStage = (period?: PeriodResponseDto | null): WorkflowStageId => {
    if (!period) return "STAGE_1_INDIVIDUAL";
    if (period.status === "CLOSED") return "STAGE_5_DECISION_ARCHIVE";

    if (period.activeStage) {
      return period.activeStage as WorkflowStageId;
    }

    const now = new Date();
    const personalDeadline = period.personalDeadline ? new Date(period.personalDeadline) : null;
    const unitDeadline = period.unitDeadline ? new Date(period.unitDeadline) : null;

    if (personalDeadline && now <= personalDeadline) {
      return "STAGE_1_INDIVIDUAL";
    }

    if (personalDeadline && unitDeadline) {
      const midPoint = new Date(personalDeadline.getTime() + (unitDeadline.getTime() - personalDeadline.getTime()) * 0.4);
      if (now <= midPoint) {
        return "STAGE_2_PARTY_REVIEW";
      }
      if (now <= unitDeadline) {
        return "STAGE_3_UNIT_MEETING";
      }
    } else if (unitDeadline && now <= unitDeadline) {
      return "STAGE_3_UNIT_MEETING";
    }

    return "STAGE_4_COUNCIL_APPRAISAL";
  };

  const currentRealStage = computeCurrentStage(selectedPeriod);

  // Stage Control for Admin / Period Creator
  const canManageStages =
    isSuper ||
    isCouncil ||
    user?.roles?.some((r) => r.name === "ADMIN_TCHC" || r.name === "QUAN_TRI_VIEN_HE_THONG");

  const [stageControlModalOpen, setStageControlModalOpen] = useState(false);
  const [stageActionLoading, setStageActionLoading] = useState(false);
  const [confirm, confirmDialog] = useConfirmDialog();

  const reloadPeriods = async () => {
    try {
      const data = await evaluationApi.getPeriods();
      setPeriods(data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleFastEndStage = async (stage: string, title: string) => {
    if (!selectedPeriodId) return;
    const ok = await confirm({
      title: `${title}?`,
      description: "Mốc thời hạn sẽ được chốt ngay và hệ thống chuyển sang giai đoạn kế tiếp.",
      confirmText: "Xác nhận",
      destructive: false,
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
      objective: "Toàn bộ Viên chức, Giảng viên và Người lao động thực hiện kiểm tra điều kiện thi đua, điền Phiếu tự đánh giá và bổ sung hồ sơ lý lịch.",
      participants: "Toàn thể Viên chức, Giảng viên, Người lao động trong toàn trường",
      dateRange: (p) => p?.startDate ? `Từ ${new Date(p.startDate).toLocaleDateString("vi-VN")}` : "Đầu năm học",
      deadlineText: (p) => p?.personalDeadline ? `Hạn chót: ${new Date(p.personalDeadline).toLocaleDateString("vi-VN")}` : "Hạn chót: 10/07",
      icon: FileText,
      color: "blue",
      tasks: [
        {
          id: "task_1_1",
          title: "Kiểm tra điều kiện thi đua",
          role: "STAFF",
          roleLabel: "Viên chức cá nhân",
          desc: "Kiểm tra xem bản thân có đủ điều kiện đăng ký danh hiệu Lao động Tiên tiến (≥ 11 tháng công tác, ≥ 11 tháng loại A, không vi phạm kỷ luật) và Chiến sĩ thi đua cơ sở.",
          forms: ["Dữ liệu đánh giá tháng", "Hợp đồng lao động"],
          actionLabel: "Kiểm tra điều kiện",
          actionPath: "/evaluation/my-eligibility",
          isPrimary: true,
        },
        {
          id: "task_1_2",
          title: "Kê khai phiếu tự đánh giá (Mẫu 01/02)",
          role: "STAFF",
          roleLabel: "Viên chức cá nhân",
          desc: "Tự đánh giá kết quả thực hiện nhiệm vụ công tác, chọn mức xếp loại đề xuất (Hoàn thành Xuất sắc / Tốt / Hoàn thành) và đăng ký danh hiệu thi đua.",
          forms: ["Mẫu 01 (VC không giữ chức vụ)", "Mẫu 02 (VC quản lý)"],
          actionLabel: "Kê khai Mẫu 01/02",
          actionPath: "/evaluation/my-dossier",
          isPrimary: true,
        },
        {
          id: "task_1_3",
          title: "Bổ sung lý lịch & minh chứng (Mẫu 09/10)",
          role: "STAFF",
          roleLabel: "Viên chức cá nhân",
          desc: "Cập nhật đề tài NCKH, bài báo quốc tế/trong nước, sáng kiến cải tiến đã được công nhận trong năm học phục vụ xét thi đua.",
          forms: ["Mẫu 09 (Bổ sung lý lịch)", "Mẫu 10 (Phiếu minh chứng sáng kiến)"],
          actionLabel: "Bổ sung lý lịch",
          actionPath: "/evaluation/cv-supplement",
        },
        {
          id: "task_1_4",
          title: "Theo dõi tiến độ nộp hồ sơ của đơn vị",
          role: "UNIT",
          roleLabel: "Trưởng khoa & Thư ký",
          desc: "Kiểm tra danh sách nhân sự đã nộp, chưa nộp hoặc cần đôn đốc bổ sung trước hạn chót.",
          forms: ["Bảng danh sách nhân sự đơn vị"],
          actionLabel: "Xem hồ sơ đơn vị",
          actionPath: "/unit/staff-evaluations",
        },
        {
          id: "task_1_5",
          title: "Nhập hộ hồ sơ cho cán bộ không thể thao tác trực tiếp",
          role: "UNIT",
          roleLabel: "Thư ký / QTV Khoa",
          desc: "Hỗ trợ nhập hồ sơ tự đánh giá cho cán bộ ốm đau, đi công tác nước ngoài hoặc người lao động không sử dụng máy tính.",
          forms: ["Mẫu 01/02"],
          actionLabel: "Nhập hộ hồ sơ",
          actionPath: "/unit/proxy-evaluation",
        },
      ],
      docs: [
        {
          code: "Mẫu 01",
          name: "Phiếu đánh giá, xếp loại chất lượng viên chức (Không giữ chức vụ quản lý)",
          type: "Word",
          creator: "Viên chức cá nhân",
          note: "Hệ thống hỗ trợ kê khai trực tuyến và tự động điền sẵn văn bản Word.",
        },
        {
          code: "Mẫu 02",
          name: "Phiếu đánh giá, xếp loại chất lượng viên chức (Giữ chức vụ quản lý)",
          type: "Word",
          creator: "Viên chức quản lý",
          note: "Áp dụng cho Trưởng/Phó khoa, Trưởng bộ môn, Giám đốc trung tâm.",
        },
        {
          code: "Mẫu 09",
          name: "Phiếu bổ sung lý lịch viên chức hàng năm",
          type: "Word",
          creator: "Viên chức cá nhân",
          note: "Cập nhật bằng cấp, khen thưởng, kỷ luật phát sinh trong năm.",
        },
        {
          code: "Mẫu 10",
          name: "Bản tóm tắt thành tích nghiên cứu khoa học & Sáng kiến",
          type: "Word",
          creator: "Cá nhân đăng ký CSTĐCS",
          note: "Bắt buộc đối với viên chức đề xuất danh hiệu Chiến sĩ thi đua cơ sở.",
        },
      ],
    },
    {
      id: "STAGE_2_PARTY_REVIEW",
      step: 2,
      title: "Giai đoạn 2",
      subtitle: "Chi bộ Nhận xét & Đơn vị Rà soát",
      objective: "Cấp ủy / Chi bộ Đảng ghi nhận xét đối với Đảng viên; Đơn vị kiểm tra tính đầy đủ, hợp lệ của hồ sơ trước phiên họp bình xét.",
      participants: "Bí thư / Chi ủy viên Chi bộ Đảng, Ban Chủ nhiệm Khoa, Thư ký",
      dateRange: (p) => p?.personalDeadline ? `Sau ${new Date(p.personalDeadline).toLocaleDateString("vi-VN")}` : "Giữa tháng 7",
      deadlineText: () => "Hạn chót: Trước phiên họp đơn vị (~15/07)",
      icon: ShieldCheck,
      color: "amber",
      tasks: [
        {
          id: "task_2_1",
          title: "Chi bộ Đảng ghi nhận xét đối với Đảng viên",
          role: "PARTY",
          roleLabel: "Chi bộ Đảng",
          desc: "Đánh giá về tư tưởng chính trị, đạo đức lối sống, ý thức tổ chức kỷ luật và thực hiện trách nhiệm nêu gương của Đảng viên.",
          forms: ["Ý kiến nhận xét của Cấp ủy / Chi bộ"],
          actionLabel: "Nhận xét Đảng viên",
          actionPath: "/party/evaluation-reviews",
          isPrimary: true,
        },
        {
          id: "task_2_2",
          title: "Khoa kiểm tra hồ sơ và duyệt tính hợp lệ ban đầu",
          role: "UNIT",
          roleLabel: "Trưởng khoa & Thư ký",
          desc: "Rà soát điều kiện thâm niên, minh chứng sáng kiến, các chỉ tiêu giảng dạy & nghiên cứu khoa học của từng viên chức.",
          forms: ["Bảng thẩm tra hồ sơ"],
          actionLabel: "Duyệt hồ sơ",
          actionPath: "/unit/staff-evaluations",
          isPrimary: true,
        },
        {
          id: "task_2_3",
          title: "Xem lại hồ sơ tự đánh giá và phản hồi của Chi bộ / Khoa",
          role: "STAFF",
          roleLabel: "Viên chức cá nhân",
          desc: "Kiểm tra phản hồi từ Khoa/Chi bộ, tải file Word đã điền sẵn để lưu trữ hoặc bổ sung tài liệu nếu có sai sót.",
          forms: ["Hồ sơ cá nhân"],
          actionLabel: "Xem hồ sơ",
          actionPath: "/evaluation/my-dossier",
        },
      ],
      docs: [
        {
          code: "Mục nhận xét Chi bộ",
          name: "Văn bản nhận xét của cấp ủy Chi bộ nơi sinh hoạt Đảng",
          type: "Word",
          creator: "Chi bộ Đảng",
          note: "Tích hợp sẵn vào mục IV của Phiếu đánh giá Mẫu 01/02.",
        },
        {
          code: "Biên bản kiểm tra",
          name: "Danh sách hồ sơ đạt chuẩn điều kiện thi đua ban đầu",
          type: "Word",
          creator: "Thư ký đơn vị",
          note: "Phục vụ cho phiên họp bình xét thi đua của toàn thể đơn vị.",
        },
      ],
    },
    {
      id: "STAGE_3_UNIT_MEETING",
      step: 3,
      title: "Giai đoạn 3",
      subtitle: "Họp Đơn vị & Lập Gói Hồ sơ CV 882",
      objective: "Trưởng khoa chủ trì họp bình xét (biểu quyết qua mã QR hoặc phiếu giấy), chấm điểm đơn vị 100đ (Mẫu 07) và tải trọn bộ hồ sơ CV 882 (.ZIP) để ký duyệt nộp cấp Trường.",
      participants: "Trưởng đơn vị (Chủ trì), Toàn thể Viên chức trong đơn vị, Thư ký ghi biên bản",
      dateRange: () => "Từ 15/07 đến 20/07",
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
          title: "Tổng hợp hồ sơ CV 882 & ký nộp cấp Trường",
          role: "UNIT",
          roleLabel: "Trưởng đơn vị & Thư ký",
          desc: "Tự động kết xuất trọn bộ tài liệu chuẩn CV 882 (Tờ trình số 01, Biên bản số 02, Bảng tổng hợp Mẫu 03 Excel, Mẫu 07, Mẫu 06 CSTĐCS); tải trọn gói .ZIP và ký duyệt nộp điện tử.",
          forms: ["Tờ trình số 01 Word", "Biên bản họp số 02 Word", "Mẫu 03 Excel", "Gói trọn bộ .ZIP"],
          actionLabel: "Tải ZIP & ký nộp",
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
      docs: [
        {
          code: "Tờ trình số 01",
          name: "Tờ trình đề nghị công nhận danh hiệu thi đua & khen thưởng cấp đơn vị",
          type: "Word",
          creator: "Trưởng đơn vị ký duyệt",
          note: "Văn bản chính thức kính gửi Hội đồng TĐ-KT Trường và Ban Giám hiệu (kèm chữ ký số/ký điện tử).",
        },
        {
          code: "Biên bản số 02",
          name: "Biên bản cuộc họp đánh giá, xếp loại và bình xét thi đua đơn vị",
          type: "Word",
          creator: "Thư ký lập & Trưởng khoa duyệt",
          note: "Ghi nhận đầy đủ sĩ số, diễn biến cuộc họp, kết quả biểu quyết từng cá nhân và tập thể.",
        },
        {
          code: "Mẫu 03 (CV 882)",
          name: "Bảng tổng hợp danh sách đề nghị khen thưởng năm học (Chuẩn CV 882)",
          type: "Excel",
          creator: "Hệ thống tự động sinh",
          note: "File Excel chuẩn hóa danh sách cá nhân HTXSNV, LĐTT, CSTĐCS (đáp ứng trần 15%) và Tập thể.",
        },
        {
          code: "Mẫu 07 (CV 882)",
          name: "Phiếu đánh giá, xếp loại chất lượng tập thể đơn vị (Thang điểm 100)",
          type: "Word",
          creator: "Trưởng đơn vị chấm",
          note: "Chấm chi tiết 5 tiêu chí (100 điểm) kèm thuyết minh kết quả hoạt động của đơn vị.",
        },
        {
          code: "Mẫu 06 (CSTĐCS)",
          name: "Báo cáo thành tích đề nghị tặng danh hiệu Chiến sĩ thi đua cơ sở",
          type: "Word",
          creator: "Cá nhân đạt trần CSTĐCS",
          note: "Tự động trích xuất kèm hồ sơ sáng kiến / đề tài khoa học đã được công nhận.",
        },
        {
          code: "Gói .ZIP CV 882",
          name: "Trọn bộ hồ sơ điện tử đơn vị đóng gói nén (.ZIP)",
          type: "ZIP",
          creator: "Hệ thống tự động đóng gói",
          note: "Đóng gói toàn bộ văn bản Word, Excel và minh chứng của đơn vị để lưu trữ và gửi cấp Trường.",
        },
      ],
    },
    {
      id: "STAGE_4_COUNCIL_APPRAISAL",
      step: 4,
      title: "Giai đoạn 4",
      subtitle: "Hội đồng Trường Thẩm định & Bỏ phiếu",
      objective: "Thường trực HĐ TĐ-KT Trường (Phòng TCHC) thẩm định hồ sơ các khoa, kiểm soát trần 15% của từng đơn vị và áp dụng trần 20% CSTĐCS toàn trường; Tổ chức họp Hội đồng và bỏ phiếu tín nhiệm điện tử.",
      participants: "Thường trực HĐ TĐ-KT Trường, Các thành viên Hội đồng Trường, Ban Giám hiệu",
      dateRange: () => "Từ 21/07 đến 31/07",
      deadlineText: () => "Dự kiến: 31/07",
      icon: Award,
      color: "purple",
      tasks: [
        {
          id: "task_4_1",
          title: "Thẩm định hồ sơ & kiểm soát trần 20% CSTĐCS",
          role: "COUNCIL",
          roleLabel: "Hội đồng Trường (TCHC)",
          desc: "Kiểm tra tính chính xác của Mẫu 04 & Mẫu 03, đối soát điều kiện thâm niên, kiểm soát trần 15% từng đơn vị và áp dụng trần khống chế 20% CSTĐCS toàn trường.",
          forms: ["Bảng đối soát dữ liệu toàn trường"],
          actionLabel: "Thẩm định hồ sơ",
          actionPath: "/council/appraisal-dashboard",
          isPrimary: true,
        },
        {
          id: "task_4_2",
          title: "Tổ chức phiên bỏ phiếu kín điện tử cho các danh hiệu thi đua",
          role: "COUNCIL",
          roleLabel: "Thành viên Hội đồng",
          desc: "Bỏ phiếu tín nhiệm cho các cá nhân đạt danh hiệu Chiến sĩ thi đua cơ sở, Tập thể Lao động Xuất sắc và đề xuất Chiến sĩ thi đua cấp Bộ.",
          forms: ["Phiếu bầu điện tử"],
          actionLabel: "Vào phòng bỏ phiếu",
          actionPath: "/council/voting-room",
          isPrimary: true,
        },
        {
          id: "task_4_3",
          title: "Xét duyệt các danh hiệu Cấp cao & Kỷ niệm chương",
          role: "COUNCIL",
          roleLabel: "Hội đồng Trường",
          desc: "Kiểm tra điều kiện thâm niên công tác liên tục phục vụ đề xuất Bằng khen Bộ, Bằng khen Thủ tướng, Huân chương Lao động.",
          forms: ["Hồ sơ khen thưởng cấp cao"],
          actionLabel: "Xét danh hiệu cấp cao",
          actionPath: "/council/advanced-awards",
        },
      ],
      docs: [
        {
          code: "Báo cáo thẩm định",
          name: "Báo cáo tổng hợp thẩm định hồ sơ thi đua toàn trường",
          type: "Word",
          creator: "Phòng TCHC",
          note: "Trình Hội đồng thi đua trường xem xét trong phiên họp toàn thể.",
        },
        {
          code: "Biên bản kiểm phiếu HĐ",
          name: "Biên bản kết quả bỏ phiếu tín nhiệm Hội đồng Trường",
          type: "Word",
          creator: "Ban kiểm phiếu HĐ",
          note: "Ghi nhận tỷ lệ phần trăm số phiếu tán thành cho từng danh hiệu thi đua.",
        },
      ],
    },
    {
      id: "STAGE_5_DECISION_ARCHIVE",
      step: 5,
      title: "Giai đoạn 5",
      subtitle: "Ban hành Quyết định & Lưu trữ",
      objective: "Hiệu trưởng ký ban hành Quyết định công nhận kết quả đánh giá và tặng danh hiệu thi đua; Lưu hồ sơ vào cơ sở dữ liệu nhân sự.",
      participants: "Hiệu trưởng, Phòng TCHC, Toàn thể Cán bộ - Giảng viên",
      dateRange: () => "Tháng 8",
      deadlineText: () => "Hoàn tất: Trước năm học mới",
      icon: Gavel,
      color: "indigo",
      tasks: [
        {
          id: "task_5_1",
          title: "Soạn thảo & Ban hành Quyết định khen thưởng của Hiệu trưởng",
          role: "COUNCIL",
          roleLabel: "Phòng TCHC / Ban Giám hiệu",
          desc: "Ký số và ban hành Quyết định công nhận danh hiệu Tập thể LĐTT, Tập thể LĐXS, Lao động Tiên tiến và Chiến sĩ thi đua cơ sở.",
          forms: ["Quyết định khen thưởng chính thức"],
          actionLabel: "Ban hành quyết định",
          actionPath: "/council/decision-issuance",
          isPrimary: true,
        },
        {
          id: "task_5_2",
          title: "Hoàn tất thủ tục trình Bộ Công Thương & cấp trên khen thưởng",
          role: "COUNCIL",
          roleLabel: "Phòng TCHC",
          desc: "Lập hồ sơ đề nghị tặng Cờ thi đua Bộ Công Thương, Bằng khen Bộ trưởng và Chiến sĩ thi đua cấp Bộ.",
          forms: ["Hồ sơ trình Bộ"],
          actionLabel: "Lập hồ sơ trình Bộ",
          actionPath: "/council/advanced-awards",
        },
        {
          id: "task_5_3",
          title: "Xem kết quả công nhận thi đua chính thức của cá nhân & đơn vị",
          role: "STAFF",
          roleLabel: "Toàn thể Viên chức",
          desc: "Tra cứu kết quả xếp loại và quyết định khen thưởng được lưu vào hồ sơ nhân sự cá nhân trên hệ thống.",
          forms: ["Quyết định & Bằng khen"],
          actionLabel: "Xem hồ sơ",
          actionPath: "/evaluation/my-dossier",
        },
      ],
      docs: [
        {
          code: "Quyết định Hiệu trưởng",
          name: "Quyết định công nhận kết quả đánh giá, xếp loại và thi đua",
          type: "PDF Scan",
          creator: "Hiệu trưởng ký",
          note: "Văn bản có giá trị pháp lý cao nhất trong năm học.",
        },
        {
          code: "Tờ trình gửi Bộ",
          name: "Tờ trình và danh sách đề nghị Bộ Công Thương khen thưởng",
          type: "Word",
          creator: "Trường Đại học Công nghiệp TP.HCM",
          note: "Gửi cấp Bộ trước thời hạn quy định của năm tài chính.",
        },
      ],
    },
  ];

  const selectedStage = stages.find((s) => s.id === activeStageId) || stages[0];

  // Filter tasks based on selected perspective
  const filteredTasks = selectedStage.tasks.filter((t) => {
    if (perspective === "ALL") return true;
    if (perspective === "STAFF") return t.role === "STAFF";
    if (perspective === "UNIT") return t.role === "UNIT";
    if (perspective === "PARTY") return t.role === "PARTY";
    if (perspective === "COUNCIL") return t.role === "COUNCIL";
    return true;
  });

  const getStageStatus = (stageId: WorkflowStageId) => {
    const order: WorkflowStageId[] = [
      "STAGE_1_INDIVIDUAL",
      "STAGE_2_PARTY_REVIEW",
      "STAGE_3_UNIT_MEETING",
      "STAGE_4_COUNCIL_APPRAISAL",
      "STAGE_5_DECISION_ARCHIVE",
    ];
    const currentIndex = order.indexOf(currentRealStage);
    const stageIndex = order.indexOf(stageId);

    if (stageIndex < currentIndex) return "COMPLETED";
    if (stageIndex === currentIndex) return "IN_PROGRESS";
    return "UPCOMING";
  };

  const currentStageConfig = stages.find((s) => s.id === currentRealStage);
  const hasPerspectiveSwitch = isSuper || isUnitManager || isPartyMember || isCouncil;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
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

      {/* ─── Active Stage Summary ─────────────────────────────────────────── */}
      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success" className="text-xs">Đang diễn ra</Badge>
                {selectedPeriod?.name && (
                  <span className="text-xs text-slate-500">{selectedPeriod.name}</span>
                )}
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                {currentStageConfig?.subtitle}
              </h2>
            </div>

            <div className="shrink-0 flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <div className="flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
                <Clock className="h-4 w-4" />
                {currentStageConfig?.deadlineText(selectedPeriod)}
              </div>
              <Button
                size="sm"
                onClick={() => setActiveStageId(currentRealStage)}
                className="bg-[#21409A] hover:bg-[#1a347d] text-white gap-1.5"
              >
                Xem nhiệm vụ <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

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
                    className="bg-[#21409A] hover:bg-[#1a347d] text-white gap-1.5"
                  >
                    <FastForward className="h-4 w-4" />
                    Kết thúc sớm GĐ 1
                  </Button>
                )}

                {currentRealStage === "STAGE_2_PARTY_REVIEW" && (
                  <Button
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleFastEndStage("STAGE_2_PARTY_REVIEW", "Hoàn tất giai đoạn 2")}
                    className="bg-[#21409A] hover:bg-[#1a347d] text-white gap-1.5"
                  >
                    <FastForward className="h-4 w-4" />
                    Hoàn tất GĐ 2
                  </Button>
                )}

                {currentRealStage === "STAGE_3_UNIT_MEETING" && (
                  <Button
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleFastEndStage("STAGE_3_UNIT_MEETING", "Kết thúc sớm giai đoạn 3")}
                    className="bg-[#21409A] hover:bg-[#1a347d] text-white gap-1.5"
                  >
                    <FastForward className="h-4 w-4" />
                    Kết thúc sớm GĐ 3
                  </Button>
                )}

                {currentRealStage === "STAGE_4_COUNCIL_APPRAISAL" && (
                  <Button
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleFastEndStage("STAGE_4_COUNCIL_APPRAISAL", "Hoàn tất thẩm định và đóng đợt")}
                    className="bg-[#21409A] hover:bg-[#1a347d] text-white gap-1.5"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Hoàn tất thẩm định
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

      {/* ─── 5-Stage Stepper Navigation ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {stages.map((st) => {
          const status = getStageStatus(st.id);
          const isSelected = st.id === activeStageId;
          const isCurrent = st.id === currentRealStage;
          const isUpcoming = status === "UPCOMING";
          const Icon = st.icon;

          return (
            <button
              key={st.id}
              type="button"
              disabled={isUpcoming}
              onClick={() => {
                if (!isUpcoming) {
                  setActiveStageId(st.id);
                }
              }}
              className={`text-left p-3.5 rounded-lg border transition-colors flex flex-col justify-between ${
                isUpcoming
                  ? "bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed select-none pointer-events-none"
                  : isSelected
                  ? "border-[#21409A] bg-blue-50 shadow-xs ring-1 ring-[#21409A]"
                  : "bg-white hover:bg-slate-50 border-slate-200 shadow-2xs"
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-semibold ${
                      isUpcoming ? "text-slate-400" : isCurrent || isSelected ? "text-[#21409A]" : "text-slate-500"
                    }`}
                  >
                    {st.title}
                  </span>
                  {status === "COMPLETED" ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Đã qua
                    </span>
                  ) : isCurrent ? (
                    <Badge variant="secondary" className="text-xs">
                      Hiện tại
                    </Badge>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <Lock className="h-4 w-4" />
                      Chưa mở
                    </span>
                  )}
                </div>

                <div className="flex items-start gap-2">
                  <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${isUpcoming ? "text-slate-400" : "text-[#21409A]"}`} />
                  <strong className={`block text-xs font-semibold leading-snug ${isUpcoming ? "text-slate-400" : "text-slate-900"}`}>
                    {st.subtitle}
                  </strong>
                </div>
              </div>

              <div
                className={`mt-3 pt-2 border-t border-slate-200 text-xs ${
                  isUpcoming ? "text-slate-400" : "text-slate-500"
                }`}
              >
                {isUpcoming ? "Chưa đến thời gian" : st.deadlineText(selectedPeriod)}
              </div>
            </button>
          );
        })}
      </div>

      {/* ─── Perspective Filter (Góc nhìn vai trò) ────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">Nhiệm vụ theo vai trò</span>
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
              {(isSuper || isPartyMember) && (
                <TabsTrigger value="PARTY" className="rounded-md text-xs font-semibold">
                  Chi bộ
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
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Action Checklist */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">{selectedStage.subtitle}</h3>
            <Badge variant="outline" className="text-xs">
              {filteredTasks.length} nhiệm vụ
            </Badge>
          </div>

          {filteredTasks.length === 0 ? (
            <Card className="border border-dashed border-slate-300 bg-slate-50 shadow-none">
              <CardContent className="p-8 text-center text-sm space-y-2">
                <Info className="h-5 w-5 text-slate-400 mx-auto" />
                <p className="font-medium text-slate-700">
                  Vai trò của bạn không có nhiệm vụ trong giai đoạn này.
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {selectedStage.id === "STAGE_4_COUNCIL_APPRAISAL"
                    ? "Hội đồng Trường đang thẩm định và bỏ phiếu; vui lòng theo dõi thông báo."
                    : selectedStage.id === "STAGE_5_DECISION_ARCHIVE"
                    ? "Kết quả sẽ được lưu vào hồ sơ nhân sự sau khi Hiệu trưởng ký quyết định."
                    : "Bạn có thể kiểm tra lại hồ sơ đã nộp ở các giai đoạn trước."}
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
            <div className="space-y-3">
              {filteredTasks.map((task) => (
                <Card key={task.id} className="border border-slate-200 bg-white shadow-2xs">
                  <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {task.roleLabel}
                        </Badge>
                        {task.isPrimary && (
                          <Badge variant="secondary" className="text-xs">
                            Quan trọng
                          </Badge>
                        )}
                      </div>

                      <h4 className="text-sm font-semibold text-slate-900">{task.title}</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{task.desc}</p>

                      {task.forms && task.forms.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs text-slate-500">
                          <span className="font-medium text-slate-600">Biểu mẫu:</span>
                          {task.forms.map((f, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-700"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="shrink-0 self-end sm:self-center">
                      <Button
                        size="sm"
                        variant={task.isPrimary ? "default" : "outline"}
                        onClick={() => handleTaskNavigate(task.actionPath)}
                        className={`gap-1.5 ${
                          task.isPrimary ? "bg-[#21409A] hover:bg-[#1a347d] text-white" : "text-slate-700"
                        }`}
                      >
                        {task.actionLabel}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Right 1 Col: Stage Summary & Documents */}
        <div className="space-y-4">
          <Card className="border border-slate-200 shadow-2xs">
            <CardHeader className="p-4 pb-3 border-b border-slate-200">
              <CardTitle className="text-sm font-semibold text-slate-900">Thông tin giai đoạn</CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3 text-xs">
              <div>
                <span className="text-slate-500 font-medium block">Mục tiêu</span>
                <p className="text-slate-800 mt-0.5 leading-relaxed">{selectedStage.objective}</p>
              </div>

              <div className="border-t border-slate-100 pt-2.5">
                <span className="text-slate-500 font-medium block">Đối tượng tham gia</span>
                <p className="text-slate-800 mt-0.5 font-medium">{selectedStage.participants}</p>
              </div>

              <div className="border-t border-slate-100 pt-2.5">
                <span className="text-slate-500 font-medium block">Thời hạn</span>
                <div className="flex items-center gap-1.5 text-slate-900 font-semibold mt-0.5">
                  <Clock className="h-4 w-4 text-slate-400" />
                  {selectedStage.deadlineText(selectedPeriod)}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                Căn cứ Nghị định 90/2020/NĐ-CP và hướng dẫn thi đua của Trường.
              </div>
            </CardContent>
          </Card>

          <Card className="border border-slate-200 shadow-2xs">
            <CardHeader className="p-4 pb-3 border-b border-slate-200">
              <CardTitle className="text-sm font-semibold text-slate-900">
                Văn bản & biểu mẫu ({selectedStage.docs.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 divide-y divide-slate-100">
              {selectedStage.docs.map((doc, idx) => (
                <div key={idx} className="py-2.5 first:pt-1 last:pb-1 text-xs space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <span className="font-semibold text-[#21409A]">{doc.code}</span>
                      <p className="font-medium text-slate-900">{doc.name}</p>
                    </div>
                    <Badge
                      variant={doc.type === "Excel" ? "success" : doc.type === "Word" ? "default" : "outline"}
                      className="text-xs shrink-0"
                    >
                      {doc.type}
                    </Badge>
                  </div>
                  <p className="text-slate-500 leading-snug">{doc.note}</p>
                  <div className="text-slate-500">
                    Do: <strong className="font-medium text-slate-700">{doc.creator}</strong>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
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
                  onClick={() => handleCustomStageAction("STAGE_3_UNIT_MEETING", "REOPEN_STAGE")}
                  className="gap-1.5 bg-white text-slate-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  Mở lại GĐ 3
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
