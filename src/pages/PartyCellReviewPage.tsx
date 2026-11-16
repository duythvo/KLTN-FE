import { useState, useEffect } from "react";
import {
  Award,
  AlertCircle,
  Send,
  RotateCcw,
  UserCheck,
  Download,
  FileSignature,
  Pen,
  CheckCircle2,
  Search,
  Calendar,
  Zap,
  Sparkles,
  Users,
  Building2,
  Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { isAdmin } from "@/lib/roleUtils";
import { departmentApi } from "@/features/departments/api";
import { userApi } from "@/features/users/api";
import type { DepartmentResponse } from "@/services/department.types";
import { exportDocxWithData } from "@/lib/docxExportHelper";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { evaluationApi } from "@/features/evaluation/api";
import type {
  PeriodResponseDto,
  PersonalEvaluationResponseDto,
  PartyCellReviewRequestDto,
  AnnualEvaluationRating,
} from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const PARTY_CELLS = [
  { id: "ALL", name: "Tất cả Chi bộ" },
  { id: "CB_CNTT", name: "Chi bộ Khoa CNTT" },
  { id: "pc-cntt-001", name: "Chi bộ 1 - Khoa CNTT" },
  { id: "pc-tchc-002", name: "Chi bộ 2 - Khối Phòng ban Quản lý" },
  { id: "pc-qtkd-003", name: "Chi bộ 3 - Khoa Quản trị kinh doanh" },
];

const RATING_DISPLAY_MAP: Record<string, { label: string; badgeClass: string }> = {
  HOAN_THANH_XUAT_SAC_NHIEM_VU: {
    label: "Hoàn thành xuất sắc nhiệm vụ",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300",
  },
  HOAN_THANH_TOT_NHIEM_VU: {
    label: "Hoàn thành tốt nhiệm vụ",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-300",
  },
  HOAN_THANH_NHIEM_VU: {
    label: "Hoàn thành nhiệm vụ",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
  },
  KHONG_HOAN_THANH_NHIEM_VU: {
    label: "Không hoàn thành nhiệm vụ",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-300",
  },
};

const TITLE_DISPLAY_MAP: Record<string, { label: string; badgeClass: string }> = {
  TITLE_CSTDCS: {
    label: "Chiến sĩ thi đua cơ sở",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
  },
  TITLE_LDTT_CN: {
    label: "Lao động tiên tiến",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-300",
  },
  TITLE_TDT_XS: {
    label: "Tập thể lao động xuất sắc",
    badgeClass: "bg-purple-100 text-purple-800 border-purple-300",
  },
  TITLE_TLDTT: {
    label: "Tập thể lao động tiên tiến",
    badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-300",
  },
};

function renderRatingBadge(rating?: string) {
  if (!rating) return <span className="text-slate-400 italic">Chưa xếp loại</span>;
  const item = RATING_DISPLAY_MAP[rating];
  if (!item) return <span className="font-medium text-slate-700">{rating}</span>;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${item.badgeClass}`}>
      {item.label}
    </span>
  );
}

function renderTitlesBadge(titles?: string[]) {
  if (!titles || titles.length === 0) {
    return <span className="text-slate-400 italic text-xs">Không đăng ký danh hiệu</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5 items-center">
      {titles.map((t) => {
        const item = TITLE_DISPLAY_MAP[t];
        return (
          <span
            key={t}
            className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${
              item ? item.badgeClass : "bg-slate-100 text-slate-700 border-slate-300"
            }`}
          >
            {item ? item.label : t}
          </span>
        );
      })}
    </div>
  );
}

export default function PartyCellReviewPage() {
  const { user } = useAuth();
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [partyCellId, setPartyCellId] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "REVIEWED">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [evaluations, setEvaluations] = useState<PersonalEvaluationResponseDto[]>([]);
  const [selectedEval, setSelectedEval] = useState<PersonalEvaluationResponseDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isEditingReviewed, setIsEditingReviewed] = useState(false);

  // Review Form state
  const [politicalMoralAssessment, setPoliticalMoralAssessment] = useState("");
  const [dutyAssessment, setDutyAssessment] = useState("");
  const [leadershipAssessment, setLeadershipAssessment] = useState("");
  const [weaknesses, setWeaknesses] = useState("");
  const [suggestedRating, setSuggestedRating] =
    useState<AnnualEvaluationRating>("HOAN_THANH_TOT_NHIEM_VU");

  // Secretary Signature
  const [secretarySignature, setSecretarySignature] = useState<string>("");
  const [openSigModal, setOpenSigModal] = useState<boolean>(false);

  // Return Dialog state
  const [returnReason, setReturnReason] = useState("");
  const [isReturning, setIsReturning] = useState(false);

  useEffect(() => {
    // 1. Chỉ lấy đợt đang mở
    evaluationApi
      .getPeriods()
      .then((data) => {
        const openPeriods = (data || []).filter((p) => p.status === "OPEN");
        setPeriods(openPeriods.length > 0 ? openPeriods : (data || []));
        const active = openPeriods[0] || (data && data[0]);
        if (active) setSelectedPeriodId(active.id);
      })
      .catch((err) => toast.error(err.message || "Lỗi tải đợt đánh giá"));

    // 2. Tải danh sách đơn vị / chi bộ
    Promise.all([
      departmentApi.getAll({ size: 100 }),
      userApi.getMyInfo().catch(() => null),
    ])
      .then(([deptRes, userRes]) => {
        const depts = deptRes.data.result.content || [];
        setDepartments(depts);
        const u = userRes?.data?.result || user;
        const matched = depts.find((d) => d.departmentName === u?.departmentName);
        if (!isAdmin(u)) {
          if (matched) {
            setPartyCellId(matched.id);
          } else if (depts.length > 0) {
            setPartyCellId(depts[0].id);
          }
        }
      })
      .catch(() => {});
  }, []);

  const loadPartyEvaluations = async () => {
    if (!selectedPeriodId || !partyCellId) return;
    setLoading(true);
    try {
      const data = await evaluationApi.getPartyCellEvaluations(partyCellId, selectedPeriodId);
      setEvaluations(data);
      if (data.length > 0) {
        selectEvaluation(data[0]);
      } else {
        setSelectedEval(null);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi lấy danh sách hồ sơ Chi bộ";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPeriodId && partyCellId) {
      loadPartyEvaluations();
    }
  }, [selectedPeriodId, partyCellId]);

  const selectEvaluation = (ev: PersonalEvaluationResponseDto) => {
    setSelectedEval(ev);
    setIsEditingReviewed(false);
    if (ev.partyCellReview) {
      setPoliticalMoralAssessment(ev.partyCellReview.politicalMoralAssessment || "");
      setDutyAssessment(ev.partyCellReview.dutyAssessment || "");
      setLeadershipAssessment(ev.partyCellReview.leadershipAssessment || "");
      setWeaknesses(ev.partyCellReview.weaknesses || "");
      setSuggestedRating(ev.partyCellReview.suggestedRating || "HOAN_THANH_TOT_NHIEM_VU");
      setSecretarySignature(ev.partyCellReview.signatureUrl || "");
    } else {
      setPoliticalMoralAssessment("");
      setDutyAssessment("");
      setLeadershipAssessment("");
      setWeaknesses("");
      setSuggestedRating(ev.selfRating || "HOAN_THANH_TOT_NHIEM_VU");
    }
  };

  const handleExportMau03Docx = async () => {
    if (!selectedEval) return;
    try {
      const now = new Date(selectedEval.partyCellReview?.reviewedAt || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const ratingLabelMap: Record<string, string> = {
        HOAN_THANH_XUAT_SAC_NHIEM_VU: "Hoàn thành xuất sắc nhiệm vụ",
        HOAN_THANH_TOT_NHIEM_VU: "Hoàn thành tốt nhiệm vụ",
        HOAN_THANH_NHIEM_VU: "Hoàn thành nhiệm vụ",
        KHONG_HOAN_THANH_NHIEM_VU: "Không hoàn thành nhiệm vụ",
      };

      const partyCellObj = PARTY_CELLS.find((c) => c.id === partyCellId);
      const rawPartyName =
        partyCellObj && partyCellObj.id !== "ALL"
          ? partyCellObj.name
          : selectedEval.departmentName
          ? `Chi bộ ${selectedEval.departmentName}`
          : "Chi bộ Khoa Công nghệ Thông tin";

      // Chuẩn hóa tên Chi bộ hiển thị ở Header và Cấp ủy tránh lặp từ "Chi bộ"
      const partyCellProperName = rawPartyName.replace(/^chi bộ\s*/i, "").trim();
      const partyCellDisplay = partyCellProperName.toUpperCase();
      const partyCellName = `Chi bộ ${partyCellProperName}`;
      const partyCellUpper = partyCellName.toUpperCase();

      const dataToMerge: Record<string, unknown> = {
        partyCellDisplay,
        partyCellProperName,
        partyCellName,
        partyCellUpper,
        fullName: (selectedEval.fullName || "").toUpperCase(),
        position: selectedEval.isManager ? "Trưởng đơn vị / Cán bộ quản lý" : "Giảng viên",
        departmentName: selectedEval.departmentName || "Khoa Công nghệ Thông tin",
        politicalMoralAssessment:
          politicalMoralAssessment.trim() ||
          "Lập trường tư tưởng chính trị vững vàng, kiên định chủ nghĩa Mác - Lênin và tư tưởng Hồ Chí Minh. Chấp hành nghiêm chỉnh chủ trương đường lối của Đảng, chính sách pháp luật của Nhà nước và quy chế cơ quan. Giữ gìn phẩm chất đạo đức lối sống trong sáng mẫu mực, gương mẫu trong công tác, giữ gìn đoàn kết nội bộ.",
        dutyAssessment:
          dutyAssessment.trim() ||
          "Hoàn thành tốt các chức trách, nhiệm vụ chuyên môn và công tác quản lý được giao theo đúng kế hoạch năm học, đạt và vượt chỉ tiêu đề ra.",
        leadershipAssessment:
          leadershipAssessment.trim() ||
          "Có năng lực lãnh đạo, quản lý điều hành đơn vị tốt; tinh thần trách nhiệm cao, giữ gìn đoàn kết nội bộ tốt, phát huy dân chủ cơ sở.",
        weaknesses:
          weaknesses.trim() || "Cần tiếp tục tăng cường đổi mới phương pháp làm việc và nghiên cứu chuyển giao công nghệ.",
        suggestedRating: ratingLabelMap[suggestedRating] || suggestedRating,
        signDay,
        signMonth,
        signYear,
        secretarySignature:
          secretarySignature || selectedEval.partyCellReview?.signatureUrl || "",
        secretaryName: "Đ/c Lê Văn Bí Thư",
      };

      await exportDocxWithData(
        "/templates/03.Nhanxetcuacapuychibodoivoivienchucquanlyladangvien_template.docx",
        dataToMerge,
        `03_Nhan_xet_chi_bo_${selectedEval.personalId || "dang_vien"}.docx`
      );
      toast.success("Đã xuất file Word Mẫu 03 có chữ ký Bí thư Chi bộ thành công!");
    } catch (e: any) {
      toast.error("Lỗi xuất Mẫu 03 Word: " + (e?.message || e));
    }
  };

  const handleExportCstdcsDocx = async (ev: PersonalEvaluationResponseDto) => {
    try {
      let reportData: any = {};
      if (ev.cstdcsReportJson) {
        try {
          reportData =
            typeof ev.cstdcsReportJson === "string"
              ? JSON.parse(ev.cstdcsReportJson)
              : ev.cstdcsReportJson;
        } catch {
          reportData = {};
        }
      }

      const now = new Date(ev.submittedAt || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const dataToMerge: Record<string, unknown> = {
        fullName: (ev.fullName || "Cán bộ").toUpperCase(),
        departmentName: ev.departmentName || "Khoa Công nghệ Thông tin",
        position: ev.isManager ? "Trưởng đơn vị / Cán bộ quản lý" : "Giảng viên",
        birthDate: "...",
        gender: "Nam/Nữ",
        ethnicity: "Kinh",
        homeTown: "...",
        residence: "...",
        educationLevel: "Đại học",
        degree: "Tiến sĩ",
        initiativeName:
          reportData.initiativeName ||
          "Sáng kiến đổi mới phương pháp giảng dạy và ứng dụng công nghệ thông tin",
        decisionNumber: reportData.decisionNumber || "Số ... /QĐ-ĐHCN",
        initiativeSummary:
          reportData.initiativeSummary ||
          "Sáng kiến đã được áp dụng hiệu quả vào công tác đào tạo và nghiên cứu khoa học của Khoa và Nhà trường.",
        signDay,
        signMonth,
        signYear,
        signatureImage: ev.signatureUrl || "",
      };

      await exportDocxWithData(
        "/templates/6 Bao cao thanh tich danh hieu CSTD Co So_template.docx",
        dataToMerge,
        `06_Bao_cao_CSTDCS_${ev.personalId || "can_bo"}.docx`
      );
      toast.success("Đã xuất file Word Báo cáo CSTĐCS thành công!");
    } catch (err: any) {
      toast.error("Không thể xuất file CSTĐCS: " + (err?.message || err));
    }
  };

  const filteredEvaluations = evaluations.filter((ev) => {
    if (ev.status === "DRAFT") return false;

    if (statusFilter === "PENDING" && !!ev.partyCellReview) return false;
    if (statusFilter === "REVIEWED" && !ev.partyCellReview) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = ev.fullName?.toLowerCase().includes(q);
      const matchId = ev.personalId?.toLowerCase().includes(q);
      if (!matchName && !matchId) return false;
    }

    return true;
  });

  const pendingCount = evaluations.filter((ev) => ev.status !== "DRAFT" && !ev.partyCellReview).length;
  const reviewedCount = evaluations.filter((ev) => ev.status !== "DRAFT" && !!ev.partyCellReview).length;

  const handleSubmitReview = async () => {
    if (!selectedEval) return;
    if (!politicalMoralAssessment.trim() || !dutyAssessment.trim() || !leadershipAssessment.trim()) {
      toast.warning("Vui lòng nhập đầy đủ các nội dung nhận xét theo quy định Mẫu 03");
      return;
    }

    if (!secretarySignature) {
      toast.info("Vui lòng thực hiện ký tên của Bí thư Chi bộ trước khi gửi nhận xét.");
      setOpenSigModal(true);
      return;
    }

    setSubmitting(true);
    try {
      const req: PartyCellReviewRequestDto = {
        evaluationId: selectedEval.id,
        politicalMoralAssessment: politicalMoralAssessment.trim(),
        dutyAssessment: dutyAssessment.trim(),
        leadershipAssessment: leadershipAssessment.trim(),
        weaknesses: weaknesses.trim(),
        suggestedRating,
        signatureUrl: secretarySignature,
      };
      await evaluationApi.submitPartyCellReview(req);
      window.scrollTo({ top: 0, behavior: "smooth" });
      toast.success("Đã nộp hồ sơ nhận xét của Chi bộ lên cấp Đơn vị thành công!");
      await loadPartyEvaluations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi gửi nhận xét Chi bộ";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnEvaluation = async () => {
    if (!selectedEval) return;
    if (!returnReason.trim()) {
      toast.warning("Vui lòng ghi rõ lý do trả về hồ sơ");
      return;
    }

    setSubmitting(true);
    try {
      await evaluationApi.returnEvaluation(selectedEval.id, returnReason.trim());
      toast.success("Đã trả về hồ sơ yêu cầu cán bộ chỉnh sửa!");
      setIsReturning(false);
      setReturnReason("");
      await loadPartyEvaluations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi trả về hồ sơ";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDevSeedPartyReviews = async () => {
    if (!selectedPeriodId) return;
    try {
      const msg = await evaluationApi.seedPartyReviews("CB_CNTT", selectedPeriodId);
      toast.success(msg);
      await loadPartyEvaluations();
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(anyErr?.response?.data?.message || (err instanceof Error ? err.message : "Lỗi điền nhận xét Chi bộ"));
    }
  };

  const handleDevSeedDepartmentStaff = async () => {
    if (!selectedPeriodId) return;
    try {
      const msg = await evaluationApi.seedDepartmentEvaluations("CNTT", selectedPeriodId);
      toast.success(msg);
      await loadPartyEvaluations();
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(anyErr?.response?.data?.message || (err instanceof Error ? err.message : "Lỗi tạo hồ sơ"));
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-7 w-7 text-red-600" />
            <h1 className="text-2xl font-bold tracking-tight">
              Nhận Xét Của Cấp Ủy Chi Bộ (Cán Bộ Quản Lý Là Đảng Viên)
            </h1>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Quy trình bắt buộc theo CV 882/ĐHCN-TCHC: Cán bộ giữ chức vụ quản lý (Mẫu 06) là Đảng viên phải có nhận xét của Chi bộ trước khi Hội đồng Đơn vị họp.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Chi bộ:</Label>
            {isAdmin(user) ? (
              <Select value={partyCellId} onValueChange={setPartyCellId}>
                <SelectTrigger className="w-[230px] h-9">
                  <SelectValue placeholder="Chọn Chi bộ..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả Chi bộ</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      Chi bộ {d.departmentName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Badge variant="outline" className="px-3 py-1.5 text-xs font-semibold bg-primary/5 text-primary border-primary/20 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                Chi bộ {departments.find((d) => d.id === partyCellId)?.departmentName || user?.departmentName || "Đơn vị của bạn"}
              </Badge>
            )}
          </div>

          {/* Đợt đánh giá - Khóa lại chỉ hiển thị đợt đang mở */}
          <div className="flex items-center gap-2">
            {(() => {
              const activePeriod = periods.find((p) => p.id === selectedPeriodId);
              return activePeriod ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-semibold shadow-2xs">
                  <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Năm học: {activePeriod.academicYear}</span>
                  <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-emerald-600 text-white">
                    Đang mở
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 text-xs font-medium">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Chưa có đợt đang mở</span>
                </div>
              );
            })()}
          </div>

          <Button size="sm" variant="outline" onClick={loadPartyEvaluations} disabled={loading}>
            Tải lại
          </Button>
        </div>
      </div>

      {/* DEV TEST TOOLBAR */}
      <div className="p-3.5 rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-purple-50/70 to-pink-50/50 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="p-1.5 bg-indigo-600 text-white rounded-lg shadow-2xs">
            <Zap className="h-4 w-4" />
          </span>
          <div>
            <strong className="text-xs font-bold text-indigo-950 block">
              Công cụ thử nghiệm Chi bộ Đảng (Dev Test):
            </strong>
            <span className="text-[11px] text-indigo-700/80">
              Tạo nhanh hồ sơ đảng viên trong Khoa và tự động hoàn thành nhận xét Mẫu 03 để chuyển tiếp lên Đơn vị.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleDevSeedDepartmentStaff}
            className="text-xs h-8 bg-white border-blue-300 text-blue-900 hover:bg-blue-50 font-semibold shadow-2xs flex items-center gap-1.5"
          >
            <Users className="w-3.5 h-3.5 text-blue-600" />
            1. Tạo hồ sơ Đảng viên trong Khoa
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleDevSeedPartyReviews}
            className="text-xs h-8 bg-indigo-700 hover:bg-indigo-800 text-white font-semibold shadow-2xs flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            2. Tự động điền nhận xét Mẫu 03 cho tất cả Đảng viên
          </Button>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: List of Managers */}
        <div className="lg:col-span-4 space-y-3">
          <Card>
            <CardHeader className="pb-3 border-b space-y-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Danh Sách Cán Bộ Quản Lý</CardTitle>
                <Badge variant="outline">{filteredEvaluations.length}</Badge>
              </div>
              <CardDescription>
                Cán bộ quản lý thuộc diện Đảng viên cần Chi bộ nhận xét
              </CardDescription>

              {/* Search & Filter pills */}
              <div className="space-y-2 pt-1">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    placeholder="Tìm theo mã hoặc tên cán bộ..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 pl-8 text-xs bg-slate-50"
                  />
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setStatusFilter("ALL")}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      statusFilter === "ALL"
                        ? "bg-[#21409A] text-white shadow-2xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    Tất cả ({evaluations.filter((e) => e.status !== "DRAFT").length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter("PENDING")}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      statusFilter === "PENDING"
                        ? "bg-amber-600 text-white shadow-2xs"
                        : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                    }`}
                  >
                    Chờ nhận xét ({pendingCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter("REVIEWED")}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      statusFilter === "REVIEWED"
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    Đã nhận xét ({reviewedCount})
                  </button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {loading ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-16 rounded-lg bg-slate-100 animate-pulse" />
                  ))}
                </div>
              ) : filteredEvaluations.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground space-y-1.5">
                  <p className="font-medium text-slate-700">
                    Không tìm thấy hồ sơ cán bộ nào phù hợp.
                  </p>
                  <p className="text-xs text-slate-400">
                    (Cán bộ quản lý là Đảng viên cần nộp hồ sơ tự đánh giá Mẫu 01 trước để chuyển sang Chi bộ nhận xét).
                  </p>
                </div>
              ) : (
                <div className="divide-y max-h-[600px] overflow-y-auto">
                  {filteredEvaluations.map((ev) => {
                    const isSelected = selectedEval?.id === ev.id;
                    const hasReviewed = !!ev.partyCellReview;
                    return (
                      <div
                        key={ev.id}
                        onClick={() => selectEvaluation(ev)}
                        className={`p-3.5 cursor-pointer transition-colors hover:bg-muted/50 ${
                          isSelected ? "bg-primary/10 border-l-4 border-l-primary" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-semibold text-sm">{ev.fullName}</div>
                          {hasReviewed ? (
                            <Badge variant="default" className="text-[10px] bg-green-600">
                              Đã nhận xét
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[10px] bg-amber-100 text-amber-800">
                              Chưa nhận xét
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {ev.personalId} • {ev.departmentName}
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs gap-2">
                          <span className="text-muted-foreground shrink-0">Tự xếp loại:</span>
                          <div className="truncate text-right">{renderRatingBadge(ev.selfRating)}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Details & Review Form */}
        <div className="lg:col-span-8 space-y-6">
          {selectedEval ? (
            <>
              {/* Dossier Overview Card */}
              <Card>
                <CardHeader className="pb-3 border-b">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">
                        {selectedEval.fullName} ({selectedEval.personalId})
                      </CardTitle>
                      <CardDescription>
                        {selectedEval.departmentName} • Biểu mẫu:{" "}
                        <strong>{selectedEval.formType}</strong>
                      </CardDescription>
                    </div>
                    <Badge
                      variant={
                        selectedEval.status === "SUBMITTED"
                          ? "default"
                          : selectedEval.status === "RETURNED"
                          ? "destructive"
                          : "outline"
                      }
                      className={
                        selectedEval.status === "SUBMITTED"
                          ? "bg-blue-600 text-white font-medium"
                          : selectedEval.status === "RETURNED"
                          ? "bg-rose-600 text-white font-medium"
                          : "bg-slate-100 text-slate-700 font-medium"
                      }
                    >
                      {selectedEval.status === "SUBMITTED"
                        ? "Đã nộp hồ sơ"
                        : selectedEval.status === "RETURNED"
                        ? "Bị trả về"
                        : selectedEval.status === "UNIT_REVIEWED"
                        ? "Đơn vị đã đánh giá"
                        : selectedEval.status === "FINAL_APPROVED"
                        ? "Đã phê duyệt"
                        : selectedEval.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 pt-4 text-sm">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tự xếp loại chất lượng</span>
                      <div>{renderRatingBadge(selectedEval.selfRating)}</div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Danh hiệu thi đua đăng ký</span>
                      <div>{renderTitlesBadge(selectedEval.registeredTitles)}</div>
                    </div>
                  </div>

                  {/* Mẫu 06 CSTĐCS đính kèm nếu đăng ký CSTĐCS */}
                  {selectedEval.registeredTitles?.includes("TITLE_CSTDCS") && (
                    <div className="p-4 bg-amber-50/70 border border-amber-300 rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-bold text-xs text-amber-950 uppercase">
                          <Award className="w-4 h-4 text-amber-600" />
                          Hồ sơ đính kèm: Báo cáo thành tích Chiến sĩ thi đua cơ sở (Mẫu 06)
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleExportCstdcsDocx(selectedEval)}
                          className="h-7 text-xs bg-white text-amber-950 border-amber-300 hover:bg-amber-100 flex items-center gap-1 font-semibold"
                        >
                          <Download className="w-3.5 h-3.5 text-amber-700" />
                          Tải Báo cáo Mẫu 06 (Word)
                        </Button>
                      </div>
                      {(() => {
                        let parsed: any = {};
                        if (selectedEval.cstdcsReportJson) {
                          try {
                            parsed =
                              typeof selectedEval.cstdcsReportJson === "string"
                                ? JSON.parse(selectedEval.cstdcsReportJson)
                                : selectedEval.cstdcsReportJson;
                          } catch {
                            parsed = {};
                          }
                        }
                        return (
                          <div className="text-xs space-y-1.5 text-slate-800 bg-white p-3 rounded-lg border border-amber-200">
                            <div>
                              <strong className="text-slate-600">Sáng kiến / Đề tài:</strong>{" "}
                              <span>{parsed.initiativeName || "Đang cập nhật"}</span>
                            </div>
                            <div>
                              <strong className="text-slate-600">Số quyết định công nhận:</strong>{" "}
                              <span className="font-mono text-blue-700">{parsed.decisionNumber || "Đang cập nhật"}</span>
                            </div>
                            <div>
                              <strong className="text-slate-600">Hiệu quả áp dụng:</strong>{" "}
                              <p className="text-slate-700 mt-0.5">{parsed.initiativeSummary || "—"}</p>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {selectedEval.strengths && (
                    <div>
                      <div className="font-semibold text-xs text-muted-foreground uppercase mb-1">
                        Ưu điểm nổi bật:
                      </div>
                      <div className="p-3 bg-card border rounded text-xs leading-relaxed whitespace-pre-wrap">
                        {selectedEval.strengths}
                      </div>
                    </div>
                  )}

                  {selectedEval.weaknesses && (
                    <div>
                      <div className="font-semibold text-xs text-muted-foreground uppercase mb-1">
                        Tồn tại, hạn chế:
                      </div>
                      <div className="p-3 bg-card border rounded text-xs leading-relaxed whitespace-pre-wrap">
                        {selectedEval.weaknesses}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Trạng thái nộp nhận xét của Chi bộ */}
              {selectedEval.partyCellReview && (
                <div
                  className={cn(
                    "p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs",
                    isEditingReviewed
                      ? "bg-amber-50 border-amber-300 text-amber-950"
                      : "bg-emerald-50 border-emerald-300 text-emerald-950"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "p-2 rounded-full shrink-0",
                        isEditingReviewed ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                      )}
                    >
                      {isEditingReviewed ? <Pen className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                    </div>
                    <div>
                      <div className="text-sm font-bold flex items-center gap-2">
                        <span>
                          {isEditingReviewed
                            ? "ĐANG MỞ KHÓA CHỈNH SỬA LẠI NHẬN XÉT CHI BỘ"
                            : "ĐÃ HOÀN TẤT NHẬN XÉT CỦA CHI BỘ ĐẢNG (MẪU 03)"}
                        </span>
                        {!isEditingReviewed && (
                          <Badge className="bg-emerald-600 text-white text-[10px]">Đã nộp</Badge>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {selectedEval.partyCellReview.reviewedAt ? (
                          <>
                            Hồ sơ đã được ký duyệt và nộp lên cấp Đơn vị vào lúc{" "}
                            <strong>
                              {new Date(selectedEval.partyCellReview.reviewedAt).toLocaleString("vi-VN")}
                            </strong>
                            {selectedEval.partyCellReview.reviewerName
                              ? ` bởi ${selectedEval.partyCellReview.reviewerName}`
                              : ""}.
                          </>
                        ) : (
                          "Hồ sơ đã được hoàn tất nhận xét Mẫu 03 chính thức từ Chi bộ Đảng."
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isEditingReviewed ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setIsEditingReviewed(false)}
                        className="text-xs bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                      >
                        Khóa lại (Chỉ xem)
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setIsEditingReviewed(true)}
                        className="text-xs bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-100 font-semibold flex items-center gap-1.5 shadow-2xs cursor-pointer"
                      >
                        <Pen className="w-3.5 h-3.5 text-emerald-700" />
                        Mở khóa chỉnh sửa lại
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Review Form Card */}
              <Card
                className={cn(
                  "border-red-200 transition-all",
                  selectedEval.partyCellReview && !isEditingReviewed && "opacity-60 pointer-events-none select-none bg-slate-50/70"
                )}
              >
                <CardHeader className="pb-3 bg-red-50/40 border-b border-red-100">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base text-red-900 flex items-center gap-2">
                      <UserCheck className="h-5 w-5 text-red-600" />
                      Biểu Mẫu Nhận Xét Của Cấp Ủy Chi Bộ
                    </CardTitle>
                    {selectedEval.partyCellReview && !isEditingReviewed && (
                      <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-300 flex items-center gap-1 text-[11px]">
                        <Lock className="w-3 h-3" />
                        Đã khóa chỉnh sửa
                      </Badge>
                    )}
                  </div>
                  <CardDescription>
                    Ghi ý kiến nhận xét chính thức của Chi ủy / Bí thư Chi bộ vào hồ sơ đánh giá
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5 pt-4">
                  {/* Rating proposal */}
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold">
                      Đề xuất xếp loại của Chi bộ <span className="text-red-500">*</span>:
                    </Label>
                    <Select
                      value={suggestedRating}
                      onValueChange={(v) => setSuggestedRating(v as AnnualEvaluationRating)}
                      disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="HOAN_THANH_XUAT_SAC_NHIEM_VU">
                          Hoàn thành xuất sắc nhiệm vụ
                        </SelectItem>
                        <SelectItem value="HOAN_THANH_TOT_NHIEM_VU">
                          Hoàn thành tốt nhiệm vụ
                        </SelectItem>
                        <SelectItem value="HOAN_THANH_NHIEM_VU">
                          Hoàn thành nhiệm vụ
                        </SelectItem>
                        <SelectItem value="KHONG_HOAN_THANH_NHIEM_VU">
                          Không hoàn thành nhiệm vụ
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Nút tiện ích điền nhanh nhận xét mẫu */}
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                      className="text-xs h-7 border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100"
                      onClick={() => {
                        setPoliticalMoralAssessment(
                          "Lập trường tư tưởng chính trị vững vàng, kiên định chủ nghĩa Mác - Lênin và tư tưởng Hồ Chí Minh. Chấp hành nghiêm chỉnh Cương lĩnh, Điều lệ Đảng, chính sách pháp luật của Nhà nước và quy chế cơ quan. Giữ gìn phẩm chất đạo đức lối sống trong sáng mẫu mực, gương mẫu trong công tác, có ý thức tổ chức kỷ luật và tác phong làm việc chuẩn mực."
                        );
                        setDutyAssessment(
                          "Hoàn thành xuất sắc các nhiệm vụ giảng dạy, nghiên cứu khoa học và nhiệm vụ chính trị được giao theo kế hoạch năm học. Luôn tích cực, trách nhiệm cao trong công việc, chủ động tham gia các hoạt động đổi mới phương pháp giảng dạy."
                        );
                        setLeadershipAssessment(
                          "Có năng lực lãnh đạo, quản lý và tổ chức điều hành tốt; phát huy dân chủ cơ sở, luôn giữ gìn tinh thần đoàn kết nội bộ trong Chi bộ và đơn vị."
                        );
                        setWeaknesses(
                          "Cần tiếp tục dành thêm thời gian cho công tác nghiên cứu khoa học chuyên sâu và viết bài báo quốc tế."
                        );
                      }}
                    >
                      ⚡ Điền nội dung nhận xét mẫu (Đúng biểu mẫu Mẫu 03)
                    </Button>
                  </div>

                  {/* 1. Ưu điểm */}
                  <div className="space-y-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="font-semibold text-sm text-[#21409A] border-b pb-1">
                      1. Ưu điểm
                    </div>

                    {/* 1.1. Tư tưởng chính trị, đạo đức */}
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-slate-700">
                        1.1. Về tư tưởng chính trị, phẩm chất đạo đức, lối sống; ý thức tổ chức kỷ luật, tác phong lề lối làm việc <span className="text-red-500">*</span>:
                      </Label>
                      <Textarea
                        rows={2}
                        placeholder="Nhận xét về lập trường tư tưởng, chấp hành đường lối chính sách, đạo đức lối sống, quy chế..."
                        value={politicalMoralAssessment}
                        onChange={(e) => setPoliticalMoralAssessment(e.target.value)}
                        disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                        className="text-xs bg-white"
                      />
                    </div>

                    {/* 1.2. Thực hiện chức trách, nhiệm vụ */}
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-slate-700">
                        1.2. Về thực hiện chức trách, nhiệm vụ được giao <span className="text-red-500">*</span>:
                      </Label>
                      <Textarea
                        rows={2}
                        placeholder="Nhận xét về kết quả thực hiện nhiệm vụ chuyên môn giảng dạy, nghiên cứu khoa học, hoàn thành kế hoạch..."
                        value={dutyAssessment}
                        onChange={(e) => setDutyAssessment(e.target.value)}
                        disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                        className="text-xs bg-white"
                      />
                    </div>

                    {/* 1.3. Năng lực lãnh đạo, quản lý */}
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-slate-700">
                        1.3. Về năng lực lãnh đạo, quản lý; tinh thần đoàn kết nội bộ <span className="text-red-500">*</span>:
                      </Label>
                      <Textarea
                        rows={2}
                        placeholder="Nhận xét về năng lực quản lý điều hành, tinh thần trách nhiệm, xây dựng khối đoàn kết nội bộ..."
                        value={leadershipAssessment}
                        onChange={(e) => setLeadershipAssessment(e.target.value)}
                        disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                        className="text-xs bg-white"
                      />
                    </div>
                  </div>

                  {/* 2. Khuyết điểm, hạn chế */}
                  <div className="space-y-1.5 p-3 bg-amber-50/50 border border-amber-200 rounded-lg">
                    <Label className="text-xs font-semibold text-amber-950">
                      2. Khuyết điểm, hạn chế (nếu có):
                    </Label>
                    <Textarea
                      rows={2}
                      placeholder="Ghi rõ tồn tại, hạn chế hoặc khuyết điểm cần khắc phục..."
                      value={weaknesses}
                      onChange={(e) => setWeaknesses(e.target.value)}
                      disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                      className="text-xs bg-white"
                    />
                  </div>

                  {/* Chữ ký Bí thư Chi bộ */}
                  <div className="p-3 bg-red-50/50 border border-red-200 rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-red-950 flex items-center gap-1.5">
                        <FileSignature className="w-4 h-4 text-red-600" />
                        Chữ ký Bí thư Chi bộ (Đóng dấu Mẫu 03 tự động)
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                        onClick={() => setOpenSigModal(true)}
                        className="text-xs h-7 border-red-300 text-red-700 hover:bg-red-100 flex items-center gap-1"
                      >
                        <Pen className="w-3.5 h-3.5" />
                        {secretarySignature ? "Đổi chữ ký" : "Ký xác nhận"}
                      </Button>
                    </div>
                    {secretarySignature ? (
                      <div className="flex items-center gap-3">
                        <div className="bg-white p-2 rounded border border-red-100 shadow-xs max-h-16 flex items-center">
                          <img src={secretarySignature} alt="Chữ ký Bí thư" className="max-h-12 object-contain" />
                        </div>
                        <span className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          Chữ ký đã sẵn sàng đóng dấu Mẫu 03
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground italic">
                        Bí thư Chi bộ vui lòng ký tên để đóng dấu vào Mẫu 03 khi gửi nhận xét.
                      </p>
                    )}
                  </div>

                  {/* Document export */}
                  <div className="p-3 bg-slate-50 border rounded-lg flex items-center justify-between">
                    <span className="text-xs text-slate-700 font-medium flex items-center gap-1.5">
                      <Download className="w-4 h-4 text-primary" />
                      Xuất văn bản Mẫu 03 nhận xét đảng viên (Word):
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleExportMau03Docx}
                      className="text-xs h-7 bg-white text-slate-800 border-slate-300 hover:bg-slate-100 font-semibold flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Xuất Mẫu 03 (Word)
                    </Button>
                  </div>

                  {/* Return dialog toggle */}
                  {isReturning ? (
                    <div className="p-4 bg-amber-50 border border-amber-300 rounded-lg space-y-3">
                      <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
                        <AlertCircle className="h-4 w-4" />
                        Xác nhận trả về hồ sơ
                      </div>
                      <Textarea
                        rows={2}
                        placeholder="Nhập lý do chi tiết trả về để cán bộ bổ sung hoặc sửa đổi..."
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setIsReturning(false)}
                          disabled={submitting}
                        >
                          Hủy
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={handleReturnEvaluation}
                          disabled={submitting}
                        >
                          Xác nhận trả về
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-4 border-t">
                    <Button
                      variant="outline"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 gap-2"
                      onClick={() => setIsReturning(true)}
                      disabled={submitting || isReturning || (!!selectedEval.partyCellReview && !isEditingReviewed)}
                    >
                      <RotateCcw className="h-4 w-4" />
                      Yêu Cầu Bổ Sung / Trả Về
                    </Button>

                    {selectedEval.partyCellReview && !isEditingReviewed ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-800 font-semibold bg-emerald-50 px-3.5 py-2 rounded-lg border border-emerald-200">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Đã hoàn tất nhận xét & nộp lên Đơn vị
                      </div>
                    ) : (
                      <Button
                        onClick={handleSubmitReview}
                        disabled={submitting}
                        className="gap-2 bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
                      >
                        <Send className="h-4 w-4" />
                        {selectedEval.partyCellReview
                          ? "Lưu & Cập Nhật Lại Nhận Xét Chi Bộ"
                          : "Ký và Gửi Nhận Xét Chi Bộ Lên Đơn Vị"}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              <SignatureCaptureModal
                open={openSigModal}
                onOpenChange={setOpenSigModal}
                initialSignatureUrl={secretarySignature || undefined}
                title="Ký xác nhận Bí thư Chi bộ"
                description="Ký xác nhận của Cấp ủy Chi bộ để đóng dấu vào Mẫu 03 đối với viên chức quản lý là Đảng viên."
                onConfirm={(newSig) => {
                  setSecretarySignature(newSig);
                  toast.success("Đã ghi nhận chữ ký Bí thư Chi bộ!");
                }}
              />
            </>
          ) : (
            <Card className="p-12 text-center text-muted-foreground">
              Vui lòng chọn cán bộ quản lý ở danh sách bên trái để thực hiện nhận xét Chi bộ.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
