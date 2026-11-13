import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Users,
  Award,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  FileSpreadsheet,
  ChevronRight,
  Gavel,
  Layers,
  Sparkles,
  Lock,
  Info,
  FastForward,
  Settings2,
  PlayCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
  type: "Word" | "Excel" | "PDF Scan";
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
    if (!window.confirm(`Bạn có chắc chắn muốn ${title}? Mốc thời hạn sẽ được chốt ngay và hệ thống chuyển tiếp sang giai đoạn kế tiếp.`)) {
      return;
    }
    setStageActionLoading(true);
    try {
      await evaluationApi.endStageEarly(selectedPeriodId, {
        stage,
        action: "END_STAGE",
      });
      toast.success(`Đã hoàn tất: ${title}!`);
      await reloadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể chuyển giai đoạn"));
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
      toast.success("Cập nhật giai đoạn thành công!");
      setStageControlModalOpen(false);
      await reloadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể cập nhật giai đoạn"));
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
          title: "Kiểm tra điều kiện thi đua (Thâm niên ≥ 11 tháng, Đánh giá tháng ≥ 11 loại A, Kỷ luật)",
          role: "STAFF",
          roleLabel: "Viên chức cá nhân",
          desc: "Kiểm tra xem bản thân có đủ điều kiện đăng ký danh hiệu Lao động Tiên tiến (≥ 11 tháng công tác, ≥ 11 tháng loại A, không vi phạm kỷ luật) và Chiến sĩ thi đua cơ sở.",
          forms: ["Dữ liệu đánh giá tháng", "Hợp đồng lao động"],
          actionLabel: "Kiểm tra điều kiện thi đua",
          actionPath: "/evaluation/my-eligibility",
          isPrimary: true,
        },
        {
          id: "task_1_2",
          title: "Kê khai & Tự chấm điểm Phiếu đánh giá (Mẫu 01 / Mẫu 02)",
          role: "STAFF",
          roleLabel: "Viên chức cá nhân",
          desc: "Tự đánh giá kết quả thực hiện nhiệm vụ công tác, chọn mức xếp loại đề xuất (Hoàn thành Xuất sắc / Tốt / Hoàn thành) và đăng ký danh hiệu thi đua.",
          forms: ["Mẫu 01 (VC không giữ chức vụ)", "Mẫu 02 (VC quản lý)"],
          actionLabel: "Kê khai Mẫu 01/02 ngay",
          actionPath: "/evaluation/my-dossier",
          isPrimary: true,
        },
        {
          id: "task_1_3",
          title: "Bổ sung Lý lịch khoa học & Minh chứng sáng kiến (Mẫu 09 / Mẫu 10)",
          role: "STAFF",
          roleLabel: "Viên chức cá nhân",
          desc: "Cập nhật đề tài NCKH, bài báo quốc tế/trong nước, sáng kiến cải tiến đã được công nhận trong năm học phục vụ xét thi đua.",
          forms: ["Mẫu 09 (Bổ sung lý lịch)", "Mẫu 10 (Phiếu minh chứng sáng kiến)"],
          actionLabel: "Bổ sung lý lịch (09/10)",
          actionPath: "/evaluation/cv-supplement",
        },
        {
          id: "task_1_4",
          title: "Theo dõi tiến độ nộp hồ sơ của toàn bộ cán bộ trong đơn vị",
          role: "UNIT",
          roleLabel: "Trưởng khoa & Thư ký",
          desc: "Kiểm tra danh sách nhân sự đã nộp, chưa nộp hoặc cần đôn đốc bổ sung trước hạn chót.",
          forms: ["Bảng danh sách nhân sự đơn vị"],
          actionLabel: "Xem danh sách hồ sơ nhân sự",
          actionPath: "/unit/staff-evaluations",
        },
        {
          id: "task_1_5",
          title: "Nhập hộ hồ sơ cho cán bộ không thể thao tác trực tiếp",
          role: "UNIT",
          roleLabel: "Thư ký / QTV Khoa",
          desc: "Hỗ trợ nhập hồ sơ tự đánh giá cho cán bộ ốm đau, đi công tác nước ngoài hoặc người lao động không sử dụng máy tính.",
          forms: ["Mẫu 01/02"],
          actionLabel: "Nhập hộ hồ sơ nhân sự",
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
          actionLabel: "Nhận xét Chi bộ Đảng",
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
          actionLabel: "Duyệt hồ sơ nhân sự",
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
          actionLabel: "Xem hồ sơ của tôi",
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
      subtitle: "Họp Đơn vị & Lập Tờ trình Thi đua",
      objective: "Hội đồng Đơn vị tổ chức họp bình xét trực tiếp, biểu quyết các danh hiệu thi đua (khống chế trần ≤ 15% CSTĐCS trên số lượng LĐTT), xuất trọn bộ văn bản (Mẫu 06, 07, 04, 03) và scan nộp cấp Trường.",
      participants: "Trưởng đơn vị (Chủ trì), Toàn thể Viên chức trong đơn vị, Thư ký ghi biên bản",
      dateRange: () => "Từ 15/07 đến 20/07",
      deadlineText: (p) => p?.unitDeadline ? `Hạn chót: ${new Date(p.unitDeadline).toLocaleDateString("vi-VN")} 16:00` : "Hạn chót: 20/07 16:00",
      icon: Users,
      color: "emerald",
      tasks: [
        {
          id: "task_3_0",
          title: "Bước 1: Thư ký Tải trọn bộ tài liệu & Biểu mẫu cần thiết cho Cuộc họp Đơn vị",
          role: "UNIT",
          roleLabel: "Thư ký đơn vị",
          desc: "Bắt buộc: Tải về và in ấn trọn bộ biểu mẫu phục vụ phiên họp: Phiếu biểu quyết kín (CSTĐCS), Mẫu 05 Biên bản kiểm phiếu, Mẫu 04 Excel tổng hợp, Mẫu 08 Biên bản họp đơn vị, Mẫu 06 Báo cáo thành tích.",
          forms: ["Phiếu biểu quyết kín Word", "Mẫu 05 Biên bản kiểm phiếu", "Mẫu 04 Excel", "Mẫu 08 Biên bản họp", "Mẫu 06 CSTĐCS"],
          actionLabel: "Bước 1: Tải tài liệu họp ngay",
          actionPath: "/unit/quality-evaluation?tab=preparation",
          isPrimary: true,
        },
        {
          id: "task_3_1",
          title: "Bước 2: Rà soát danh sách & Xếp loại cá nhân (Mẫu 01/02)",
          role: "UNIT",
          roleLabel: "Ban Chủ nhiệm Khoa & Thư ký",
          desc: "Rà soát mức tự nhận xét của cán bộ, thống nhất xếp loại của đơn vị và danh hiệu thi đua đề xuất.",
          forms: ["Mẫu 04 Excel", "Mẫu 01/02 Kê khai"],
          actionLabel: "Bước 2: Rà soát cá nhân",
          actionPath: "/unit/quality-evaluation?tab=individual",
          isPrimary: true,
        },
        {
          id: "task_3_2",
          title: "Bước 3: Tổ chức Cuộc họp Đơn vị & Bỏ phiếu biểu quyết kín",
          role: "UNIT",
          roleLabel: "Trưởng khoa (Chủ trì) & Thư ký",
          desc: "Tổ chức họp đơn vị, bỏ phiếu kín điện tử hoặc phiếu giấy, tổng hợp số phiếu và tỷ lệ tán thành cho các danh hiệu thi đua (khống chế trần ≤ 15% CSTĐCS).",
          forms: ["Phiếu biểu quyết kín Word", "Mẫu 05 Biên bản họp", "Mẫu 04 Excel"],
          actionLabel: "Bước 3: Bỏ phiếu cuộc họp",
          actionPath: "/unit/quality-evaluation?tab=voting",
          isPrimary: true,
        },
        {
          id: "task_3_3",
          title: "Bước 4: Đánh giá chất lượng & Bình xét thi đua tập thể đơn vị",
          role: "UNIT",
          roleLabel: "Ban Chủ nhiệm Khoa & Toàn thể đơn vị",
          desc: "Tự chấm điểm đơn vị thang 100đ (Mẫu 07), báo cáo kết quả công tác (Mẫu 06), lập biên bản họp đơn vị (Mẫu 08) và báo cáo thành tích Tập thể LĐTT/LĐXS (Mẫu 04/05).",
          forms: ["Mẫu 06 Word", "Mẫu 07 Word", "Mẫu 08 Word", "Mẫu 04/05 Tập thể"],
          actionLabel: "Bước 4: Đánh giá tập thể",
          actionPath: "/unit/quality-evaluation?tab=collective",
          isPrimary: true,
        },
        {
          id: "task_3_4",
          title: "Bước 5: Lập Tờ trình, Đính kèm bộ file scan & Nộp cấp Trường",
          role: "UNIT",
          roleLabel: "Trưởng đơn vị & Thư ký",
          desc: "Thư ký hoàn tất 6 file scan có dấu mộc; Trưởng đơn vị kiểm tra lần cuối và ký duyệt nộp chính thức lên Hội đồng Trường.",
          forms: ["Mẫu 03 Excel", "Mẫu 02 Word", "Mẫu 01 Tờ trình", "6 File Scan PDF/DOCX"],
          actionLabel: "Bước 5: Tờ trình & Nộp cấp Trường",
          actionPath: "/unit/quality-evaluation?tab=proposal",
          isPrimary: true,
        },
        {
          id: "task_3_5",
          title: "Toàn thể Viên chức: Tham gia bỏ phiếu biểu quyết kín tại cuộc họp đơn vị",
          role: "STAFF",
          roleLabel: "Toàn thể Viên chức",
          desc: "Dự họp trực tiếp tổng kết năm học của khoa/bộ môn, đóng góp ý kiến nhận xét đồng nghiệp và thực hiện quyền biểu quyết theo quy chế dân chủ.",
          forms: ["Phiếu biểu quyết kín"],
          actionLabel: "Vào phòng Bỏ phiếu biểu quyết Đơn vị",
          actionPath: "/evaluation/unit-voting",
        },
      ],
      docs: [
        {
          code: "Mẫu 06",
          name: "Biên bản họp đánh giá, xếp loại chất lượng viên chức cấp đơn vị",
          type: "Word",
          creator: "Thư ký ghi biên bản",
          note: "Ghi nhận tiến trình họp trực tiếp, ý kiến đóng góp và kết luận của Trưởng đơn vị.",
        },
        {
          code: "Mẫu 07",
          name: "Biên bản họp bình xét thi đua, khen thưởng cấp đơn vị",
          type: "Word",
          creator: "Thư ký ghi biên bản",
          note: "Thể hiện kết quả biểu quyết cho các danh hiệu LĐTT, CSTĐCS (trần ≤ 15%), Tập thể LĐTT.",
        },
        {
          code: "Mẫu 04",
          name: "Bảng tổng hợp kết quả đánh giá, xếp loại viên chức",
          type: "Excel",
          creator: "Đơn vị tổng hợp",
          note: "Bảng Excel chi tiết danh sách toàn bộ cán bộ và kết quả xếp loại chất lượng.",
        },
        {
          code: "Mẫu 03",
          name: "Bảng tổng hợp danh sách đề nghị khen thưởng năm học",
          type: "Excel",
          creator: "Đơn vị tổng hợp",
          note: "Bảng Excel danh sách cá nhân và tập thể được đề xuất tặng danh hiệu thi đua.",
        },
        {
          code: "Mẫu 08",
          name: "Tờ trình đề nghị công nhận danh hiệu thi đua và khen thưởng",
          type: "Word",
          creator: "Trưởng đơn vị ký",
          note: "Văn bản chính thức kính gửi Hội đồng Thi đua - Khen thưởng Trường và Hiệu trưởng.",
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
          title: "Thẩm định hồ sơ toàn trường & Kiểm soát trần 20% CSTĐCS toàn trường",
          role: "COUNCIL",
          roleLabel: "Hội đồng Trường (TCHC)",
          desc: "Kiểm tra tính chính xác của Mẫu 04 & Mẫu 03, đối soát điều kiện thâm niên, kiểm soát trần 15% từng đơn vị và áp dụng trần khống chế 20% CSTĐCS toàn trường.",
          forms: ["Bảng đối soát dữ liệu toàn trường"],
          actionLabel: "Thẩm định hồ sơ toàn trường",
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
          actionLabel: "Vào phòng Bỏ phiếu kín",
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
          actionLabel: "Danh hiệu Cấp cao & Thâm niên",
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
          actionLabel: "Ban hành Quyết định khen thưởng",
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
          actionLabel: "Hồ sơ Danh hiệu Cấp cao",
          actionPath: "/council/advanced-awards",
        },
        {
          id: "task_5_3",
          title: "Xem kết quả công nhận thi đua chính thức của cá nhân & đơn vị",
          role: "STAFF",
          roleLabel: "Toàn thể Viên chức",
          desc: "Tra cứu kết quả xếp loại và quyết định khen thưởng được lưu vào hồ sơ nhân sự cá nhân trên hệ thống.",
          forms: ["Quyết định & Bằng khen"],
          actionLabel: "Xem hồ sơ nhân sự của tôi",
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

  return (
    <div className="space-y-6 pb-12">
      {/* ─── Breadcrumb & Top Bar ──────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <span>Đánh giá & Thi đua</span>
            <ChevronRight className="h-3 w-3 text-slate-400" />
            <span className="font-semibold text-[#21409A]">Lộ trình & Quy trình theo Giai đoạn</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
            <Layers className="h-6 w-6 text-[#21409A]" />
            Lộ trình Quy trình Đánh giá & Thi đua
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Theo dõi chi tiết 5 giai đoạn chuẩn hóa, nắm rõ công việc của bạn và chuyển nhanh đến trang tác nghiệp.
          </p>
        </div>

        {/* Đợt đánh giá đang mở (Không cho chọn nhiều đợt) */}
        <div className="flex items-center gap-2.5 shrink-0">
          {selectedPeriod ? (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-slate-600">Đợt đang mở:</span>
              <strong className="text-[#21409A] font-bold">Năm học {selectedPeriod.academicYear}</strong>
              <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] py-0 px-1.5 font-bold">
                OPEN
              </Badge>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 shadow-2xs">
              <Lock className="h-3.5 w-3.5 text-amber-600" />
              <span className="font-medium">Chưa có đợt đánh giá nào đang mở</span>
            </div>
          )}
        </div>
      </div>

      {/* ─── Active Stage Hero Banner ─────────────────────────────────────────── */}
      <Card className="border-blue-200 bg-linear-to-r from-blue-900 via-indigo-900 to-slate-900 text-white shadow-md overflow-hidden relative">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-white/10 to-transparent pointer-events-none" />
        <CardContent className="p-5 sm:p-6 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-emerald-500 hover:bg-emerald-600 text-white border-0 text-xs px-2.5 py-0.5 font-bold uppercase tracking-wide">
                  <Sparkles className="h-3 w-3 mr-1 inline" />
                  Đang diễn ra
                </Badge>
                <span className="text-xs text-blue-200">
                  {selectedPeriod?.name || "Đợt Đánh giá & Thi đua Năm học"}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {stages.find((s) => s.id === currentRealStage)?.subtitle}
              </h2>
              <p className="text-xs sm:text-sm text-blue-100/90 max-w-2xl">
                {stages.find((s) => s.id === currentRealStage)?.objective}
              </p>
            </div>

            <div className="shrink-0 flex flex-col sm:flex-row items-start sm:items-center gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/10">
              <div className="px-3 py-2 rounded-lg bg-white/10 backdrop-blur-xs border border-white/20 text-xs">
                <div className="text-blue-200 flex items-center gap-1.5 font-medium">
                  <Clock className="h-3.5 w-3.5" />
                  {stages.find((s) => s.id === currentRealStage)?.deadlineText(selectedPeriod)}
                </div>
              </div>
              <Button
                onClick={() => setActiveStageId(currentRealStage)}
                className="bg-white text-[#21409A] hover:bg-blue-50 font-semibold text-xs shadow-xs"
              >
                Xem chi tiết nhiệm vụ <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── Admin Fast-Forward / Stage Control Bar ─────────────────────────────── */}
      {canManageStages && selectedPeriod && (
        <Card className="border border-blue-200 bg-linear-to-r from-blue-50 via-indigo-50/60 to-white shadow-xs">
          <CardContent className="p-3.5 sm:p-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-[#21409A]/10 text-[#21409A] flex items-center justify-center shrink-0">
                  <FastForward className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#21409A]">
                      Điều Phối Giai Đoạn Đợt Đánh Giá
                    </span>
                    <Badge variant="outline" className="bg-white text-xs border-blue-300 font-semibold text-blue-900">
                      Đang ở: {stages.find((s) => s.id === currentRealStage)?.title}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Người tạo đợt có thể kết thúc giai đoạn này sớm hơn dự kiến để chuyển tiếp ngay sang giai đoạn sau (hoặc mở lại phục vụ kiểm thử).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {currentRealStage === "STAGE_1_INDIVIDUAL" && (
                  <Button
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleFastEndStage("STAGE_1_INDIVIDUAL", "Kết thúc sớm Giai đoạn 1: Cá nhân kê khai")}
                    className="bg-[#21409A] hover:bg-[#1a347d] text-white text-xs shadow-xs"
                  >
                    ⚡ Kết thúc sớm GĐ 1 (Chuyển sang Chi bộ & Đơn vị)
                  </Button>
                )}

                {currentRealStage === "STAGE_2_PARTY_REVIEW" && (
                  <Button
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleFastEndStage("STAGE_2_PARTY_REVIEW", "Hoàn tất Giai đoạn 2: Chi bộ nhận xét")}
                    className="bg-purple-700 hover:bg-purple-800 text-white text-xs shadow-xs"
                  >
                    ⚡ Hoàn tất GĐ 2 (Chuyển sang Đơn vị họp & bỏ phiếu)
                  </Button>
                )}

                {currentRealStage === "STAGE_3_UNIT_MEETING" && (
                  <Button
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleFastEndStage("STAGE_3_UNIT_MEETING", "Kết thúc sớm Giai đoạn 3: Đơn vị họp & Tờ trình")}
                    className="bg-amber-600 hover:bg-amber-700 text-white text-xs shadow-xs"
                  >
                    ⚡ Kết thúc sớm GĐ 3 (Chuyển sang Hội đồng trường)
                  </Button>
                )}

                {currentRealStage === "STAGE_4_COUNCIL_APPRAISAL" && (
                  <Button
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleFastEndStage("STAGE_4_COUNCIL_APPRAISAL", "Hoàn tất thẩm định & ban hành quyết định")}
                    className="bg-slate-800 hover:bg-slate-900 text-white text-xs shadow-xs"
                  >
                    ⚡ Hoàn tất thẩm định (Đóng đợt đánh giá)
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setStageControlModalOpen(true)}
                  className="text-xs border-blue-300 text-blue-900 bg-white hover:bg-blue-50"
                >
                  <Settings2 className="h-3.5 w-3.5 mr-1" />
                  Tùy chỉnh / Mở lại (Test)
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ─── 5-Stage Stepper Navigation ──────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#21409A]" />
            Lộ trình 5 Giai đoạn
          </h3>
          <span className="text-xs text-slate-500">
            Đang xem: <strong>{selectedStage.title} - {selectedStage.subtitle}</strong>
          </span>
        </div>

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
                className={`text-left p-3.5 rounded-xl border transition-all relative flex flex-col justify-between ${
                  isUpcoming
                    ? "opacity-45 bg-slate-100/80 border-slate-200 text-slate-400 cursor-not-allowed select-none shadow-none pointer-events-none"
                    : isCurrent
                    ? "border-2 border-[#21409A] bg-blue-50/90 shadow-md ring-2 ring-blue-500/20"
                    : isSelected
                    ? "ring-2 ring-[#21409A] border-blue-600 bg-blue-50/70 shadow-sm"
                    : "bg-white hover:bg-slate-50 border-slate-200 shadow-2xs hover:border-blue-300"
                }`}
              >
                {/* Active Stage Indicator Dot */}
                {isCurrent && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-blue-600" />
                  </span>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider ${
                        isUpcoming
                          ? "text-slate-400"
                          : isCurrent || isSelected
                          ? "text-[#21409A]"
                          : "text-slate-500"
                      }`}
                    >
                      {st.title}
                    </span>
                    {status === "COMPLETED" ? (
                      <span className="inline-flex items-center gap-0.5 text-emerald-700 font-bold text-[11px]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Đã qua
                      </span>
                    ) : isCurrent ? (
                      <Badge className="bg-[#21409A] hover:bg-[#21409A] text-[10px] h-5 px-1.5 font-bold animate-pulse">
                        Hiện tại
                      </Badge>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400 text-[11px]">
                        <Lock className="h-3 w-3" />
                        Chưa mở
                      </span>
                    )}
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div
                      className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                        isUpcoming
                          ? "bg-slate-200/80 text-slate-400"
                          : isCurrent
                          ? "bg-[#21409A] text-white shadow-xs"
                          : isSelected
                          ? "bg-[#21409A] text-white"
                          : status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <strong className={`block text-xs font-bold leading-snug ${
                        isUpcoming ? "text-slate-400" : "text-slate-900"
                      }`}>
                        {st.subtitle}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className={`mt-3 pt-2 border-t text-[11px] font-medium ${
                  isUpcoming ? "border-slate-200 text-slate-400" : "border-slate-200/80 text-slate-500"
                }`}>
                  {isUpcoming ? "Chưa đến thời gian" : st.deadlineText(selectedPeriod)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── Perspective Filter (Góc nhìn vai trò) ────────────────────────────── */}
      {/* If user is manager/council/admin, allow switching roles. If regular staff, show clear role badge. */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700">Nhiệm vụ hiển thị cho:</span>
          {!isSuper && !isUnitManager && !isPartyMember && !isCouncil && (
            <Badge className="bg-blue-100 text-blue-800 border-blue-200 text-xs">
              👤 Viên chức / Giảng viên cá nhân
            </Badge>
          )}
        </div>

        {(isSuper || isUnitManager || isPartyMember || isCouncil) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {isSuper && (
              <Button
                size="sm"
                variant={perspective === "ALL" ? "default" : "outline"}
                onClick={() => setPerspective("ALL")}
                className={`h-8 text-xs ${perspective === "ALL" ? "bg-[#21409A]" : ""}`}
              >
                Tất cả vai trò ({selectedStage.tasks.length})
              </Button>
            )}
            <Button
              size="sm"
              variant={perspective === "STAFF" ? "default" : "outline"}
              onClick={() => setPerspective("STAFF")}
              className={`h-8 text-xs ${perspective === "STAFF" ? "bg-[#21409A]" : ""}`}
            >
              👤 Viên chức cá nhân
            </Button>
            {(isSuper || isUnitManager) && (
              <Button
                size="sm"
                variant={perspective === "UNIT" ? "default" : "outline"}
                onClick={() => setPerspective("UNIT")}
                className={`h-8 text-xs ${perspective === "UNIT" ? "bg-[#21409A]" : ""}`}
              >
                🏢 Cấp Khoa / Đơn vị
              </Button>
            )}
            {(isSuper || isPartyMember) && (
              <Button
                size="sm"
                variant={perspective === "PARTY" ? "default" : "outline"}
                onClick={() => setPerspective("PARTY")}
                className={`h-8 text-xs ${perspective === "PARTY" ? "bg-[#21409A]" : ""}`}
              >
                🚩 Chi bộ Đảng
              </Button>
            )}
            {(isSuper || isCouncil) && (
              <Button
                size="sm"
                variant={perspective === "COUNCIL" ? "default" : "outline"}
                onClick={() => setPerspective("COUNCIL")}
                className={`h-8 text-xs ${perspective === "COUNCIL" ? "bg-[#21409A]" : ""}`}
              >
                🏛️ Hội đồng Trường
              </Button>
            )}
          </div>
        )}
      </div>

      {/* ─── Stage Detailed View ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Action Checklist */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-[#21409A]" />
              Nhiệm vụ của bạn trong {selectedStage.title}: {selectedStage.subtitle}
            </h3>
            <Badge variant="outline" className="text-xs border-slate-300">
              {filteredTasks.length} nhiệm vụ
            </Badge>
          </div>

          {filteredTasks.length === 0 ? (
            <Card className="border-dashed border-slate-300 bg-slate-50/50">
              <CardContent className="p-8 text-center text-slate-500 text-sm space-y-2">
                <Info className="h-8 w-8 text-slate-400 mx-auto" />
                <p className="font-medium text-slate-700">
                  Giai đoạn này không yêu cầu vai trò của bạn thực hiện thao tác trực tiếp.
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {selectedStage.id === "STAGE_4_COUNCIL_APPRAISAL"
                    ? "Hội đồng Thi đua - Khen thưởng Trường và Thường trực TCHC đang thực hiện thẩm định và tổ chức bỏ phiếu tín nhiệm. Bạn vui lòng theo dõi thông báo tiến độ từ Nhà trường."
                    : selectedStage.id === "STAGE_5_DECISION_ARCHIVE"
                    ? "Phòng TCHC đang trình Hiệu trưởng ký ban hành Quyết định chính thức. Kết quả sẽ được lưu vào hồ sơ nhân sự của bạn."
                    : "Bạn có thể kiểm tra lại các hồ sơ đã nộp ở các giai đoạn trước."}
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
                <Card
                  key={task.id}
                  className={`border transition-all hover:shadow-xs ${
                    task.isPrimary ? "border-blue-300 bg-blue-50/20" : "border-slate-200 bg-white"
                  }`}
                >
                  <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="secondary"
                          className={`text-[11px] font-semibold ${
                            task.role === "STAFF"
                              ? "bg-blue-100 text-blue-800"
                              : task.role === "UNIT"
                              ? "bg-emerald-100 text-emerald-800"
                              : task.role === "PARTY"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-purple-100 text-purple-800"
                          }`}
                        >
                          {task.roleLabel}
                        </Badge>
                        {task.isPrimary && (
                          <Badge className="bg-amber-500 text-white text-[10px] px-1.5 py-0 h-4 font-bold">
                            Quan trọng
                          </Badge>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-slate-900">{task.title}</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{task.desc}</p>

                      {task.forms && task.forms.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-600">Biểu mẫu liên quan:</span>
                          {task.forms.map((f, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-medium"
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
                        onClick={() => handleTaskNavigate(task.actionPath)}
                        className={`text-xs font-semibold shadow-2xs h-9 ${
                          task.isPrimary
                            ? "bg-[#21409A] hover:bg-[#1a347d] text-white"
                            : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-blue-700"
                        }`}
                      >
                        {task.actionLabel}
                        <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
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
          {/* Stage Summary Info Card */}
          <Card className="border-slate-200 shadow-2xs">
            <CardHeader className="p-4 pb-3 border-b bg-slate-50/70">
              <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-[#21409A]" />
                Thông tin & Quy định giai đoạn
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3 text-xs">
              <div>
                <span className="text-slate-500 font-medium block">Mục tiêu cốt lõi:</span>
                <p className="text-slate-800 mt-0.5 leading-relaxed font-normal">
                  {selectedStage.objective}
                </p>
              </div>

              <div className="border-t pt-2.5">
                <span className="text-slate-500 font-medium block">Đối tượng tham gia:</span>
                <p className="text-slate-800 mt-0.5 font-semibold">
                  {selectedStage.participants}
                </p>
              </div>

              <div className="border-t pt-2.5">
                <span className="text-slate-500 font-medium block">Thời gian & Hạn chót:</span>
                <div className="flex items-center gap-1.5 text-blue-700 font-bold mt-0.5">
                  <Clock className="h-3.5 w-3.5 text-blue-600" />
                  {selectedStage.deadlineText(selectedPeriod)}
                </div>
              </div>

              <div className="border-t pt-2.5 text-[11px] text-slate-500 leading-normal">
                Căn cứ theo quy định tại Nghị định số 90/2020/NĐ-CP và Hướng dẫn đánh giá, xếp loại thi đua của Trường Đại học Công nghiệp TP.HCM.
              </div>
            </CardContent>
          </Card>

          {/* Documents Matrix Card */}
          <Card className="border-slate-200 shadow-2xs">
            <CardHeader className="p-4 pb-3 border-b bg-slate-50/70">
              <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Văn bản & Biểu mẫu giai đoạn này ({selectedStage.docs.length})
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Các hồ sơ cần chuẩn bị hoặc xuất tự động từ hệ thống
              </CardDescription>
            </CardHeader>
            <CardContent className="p-3 divide-y divide-slate-100">
              {selectedStage.docs.map((doc, idx) => (
                <div key={idx} className="py-2.5 first:pt-1 last:pb-1 text-xs space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-blue-100 text-[#21409A] font-extrabold text-[10px]">
                        {doc.code}
                      </span>
                      {doc.name}
                    </span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] shrink-0 ${
                        doc.type === "Word"
                          ? "border-blue-300 text-blue-700 bg-blue-50/50"
                          : doc.type === "Excel"
                          ? "border-emerald-300 text-emerald-700 bg-emerald-50/50"
                          : "border-purple-300 text-purple-700 bg-purple-50/50"
                      }`}
                    >
                      {doc.type}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-tight">{doc.note}</p>
                  <div className="text-[10px] text-slate-400 font-medium">
                    Do: <strong className="text-slate-600">{doc.creator}</strong>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal Tùy chỉnh giai đoạn / Testing helper */}
      <Dialog open={stageControlModalOpen} onOpenChange={setStageControlModalOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FastForward className="h-5 w-5 text-[#21409A]" />
              Tùy Chỉnh Giai Đoạn Đợt Đánh Giá (Testing)
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg text-xs space-y-1">
              <div className="font-semibold text-blue-900">
                Đợt: {selectedPeriod?.name}
              </div>
              <div className="text-slate-600">
                Giai đoạn hiện hành: <strong>{stages.find((s) => s.id === currentRealStage)?.subtitle}</strong>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                Chuyển nhanh đến giai đoạn bất kỳ (Fast-forward)
              </span>
              <div className="grid grid-cols-1 gap-2">
                {stages.map((st) => (
                  <Button
                    key={st.id}
                    variant="outline"
                    size="sm"
                    disabled={stageActionLoading}
                    onClick={() => handleCustomStageAction(st.id, "FAST_FORWARD", st.id)}
                    className={`justify-between text-xs h-8 ${
                      st.id === currentRealStage
                        ? "border-blue-500 bg-blue-50/50 text-[#21409A] font-bold"
                        : "hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <span>{st.step}. {st.subtitle}</span>
                    <span className="text-[11px] text-slate-400">
                      {st.id === currentRealStage ? "Đang chọn" : "Nhảy tới ➔"}
                    </span>
                  </Button>
                ))}
              </div>
            </div>

            <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg space-y-2">
              <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <PlayCircle className="h-4 w-4 text-amber-600" />
                Mở lại giai đoạn trước để tiếp tục nộp (Testing)
              </span>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={stageActionLoading}
                  onClick={() => handleCustomStageAction("STAGE_1_INDIVIDUAL", "REOPEN_STAGE")}
                  className="text-xs bg-white text-blue-700 border-blue-300 hover:bg-blue-50 h-7"
                >
                  🔄 Mở lại GĐ 1 (Gia hạn 7 ngày Cá nhân)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={stageActionLoading}
                  onClick={() => handleCustomStageAction("STAGE_3_UNIT_MEETING", "REOPEN_STAGE")}
                  className="text-xs bg-white text-amber-700 border-amber-300 hover:bg-amber-50 h-7"
                >
                  🔄 Mở lại GĐ 3 (Gia hạn 7 ngày Đơn vị)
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
    </div>
  );
}
