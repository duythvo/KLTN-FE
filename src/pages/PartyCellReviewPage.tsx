import { useState, useEffect } from "react";
import { SupplementForms } from "@/features/evaluation/SupplementForms";
import { exportMau06 } from "@/features/evaluation/exportDossier";
import { exportForm, formTemplateApi } from "@/features/evaluation/formTemplates";
import { useQuery } from "@tanstack/react-query";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { markerFormSchema } from "@/features/formTemplates/markerFormValidation";
import {
  AlertCircle,
  Send,
  Download,
  Pen,
  CheckCircle2,
  Search,
  Calendar,
  ClipboardList,
  FilePen,
  Users,
  Building2,
  Lock,
  RefreshCw,
} from "lucide-react";
import { cn, getErrorMessage, scrollPageToTop } from "@/lib/utils";
import { PageHeader } from "@/components/common/PageHeader";
import { UNIT_REVIEW_MESSAGES } from "@/constants/messages-unit-review";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/context/AuthContext";
import { isAdmin } from "@/lib/roleUtils";
import { departmentApi } from "@/features/departments/api";
import { usePartyCells } from "@/features/users/hooks/usePartyCells";
import { useEvaluationDevTools } from "@/features/evaluation/useEvaluationDevTools";
import { userApi } from "@/features/users/api";
import type { DepartmentResponse } from "@/services/department.types";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { evaluationApi } from "@/features/evaluation/api";
import type {
  PeriodResponseDto,
  PersonalEvaluationResponseDto,
  PartyCellReviewRequestDto,
} from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";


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

/** Chức vụ người kê khai ghi trên Mẫu 01/02 (criteriaScoresJson.position); chưa ghi thì để trống. */
const positionOf = (ev: { criteriaScoresJson?: string | null }) => {
  try {
    return (JSON.parse(ev.criteriaScoresJson || "{}") as { position?: string }).position || "";
  } catch {
    return "";
  }
};

export default function PartyCellReviewPage() {
  const { user } = useAuth();
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  // Toàn trường chọn chi bộ (id chi bộ thật); bí thư / chi ủy viên: backend tự giới hạn theo chi bộ của mình
  const [partyCellId, setPartyCellId] = useState<string>("ALL");
  const { data: partyCells = [] } = usePartyCells();
  const devTools = useEvaluationDevTools();
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "REVIEWED">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [evaluations, setEvaluations] = useState<PersonalEvaluationResponseDto[]>([]);
  const [selectedEval, setSelectedEval] = useState<PersonalEvaluationResponseDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isEditingReviewed, setIsEditingReviewed] = useState(false);
  // Hồ sơ chờ duyệt (đã nộp / chi bộ đã nhận xét) và chưa qua hạn duyệt (backend kiểm lại khi gửi)
  const canReviewSelected = !!selectedEval
    && (selectedEval.status === "SUBMITTED" || selectedEval.status === "PARTY_REVIEWED")
    && (!selectedEval.reviewDeadline || new Date() < new Date(selectedEval.reviewDeadline));

  // Review Form state
  // Mục 1.1 của Mẫu 03 gốc gồm 4 mục con
  const [politicalIdeology, setPoliticalIdeology] = useState("");
  const [ethicsLifestyle, setEthicsLifestyle] = useState("");
  const [disciplineAwareness, setDisciplineAwareness] = useState("");
  const [workStyle, setWorkStyle] = useState("");
  const [dutyAssessment, setDutyAssessment] = useState("");
  const [leadershipAssessment, setLeadershipAssessment] = useState("");
  const [weaknesses, setWeaknesses] = useState("");
  // Phương án A — form Mẫu 03 sinh theo mẫu của đợt (biến mới lưu vào extraValues)
  const [extraValues, setExtraValues] = useState<Record<string, unknown>>({});

  // Secretary Signature
  const [secretarySignature, setSecretarySignature] = useState<string>("");
  const [openSigModal, setOpenSigModal] = useState<boolean>(false);

  // Return Dialog state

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
      .catch((err) => toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.loadPeriodsFailed)));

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
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.loadPartyEvaluationsFailed));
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
      const r = ev.partyCellReview;
      const split = !!(r.politicalIdeology || r.ethicsLifestyle || r.disciplineAwareness || r.workStyle);
      // Nhận xét lưu trước khi tách 4 mục: đưa toàn bộ vào mục đầu để bí thư tách lại khi cập nhật
      setPoliticalIdeology(split ? r.politicalIdeology || "" : r.politicalMoralAssessment || "");
      setEthicsLifestyle(r.ethicsLifestyle || "");
      setDisciplineAwareness(r.disciplineAwareness || "");
      setWorkStyle(r.workStyle || "");
      setDutyAssessment(ev.partyCellReview.dutyAssessment || "");
      setLeadershipAssessment(ev.partyCellReview.leadershipAssessment || "");
      setWeaknesses(ev.partyCellReview.weaknesses || "");
      setExtraValues((ev.partyCellReview.extraValues as Record<string, unknown> | null) ?? {});
      setSecretarySignature(ev.partyCellReview.signatureUrl || "");
    } else {
      setPoliticalIdeology("");
      setEthicsLifestyle("");
      setDisciplineAwareness("");
      setWorkStyle("");
      setDutyAssessment("");
      setLeadershipAssessment("");
      setWeaknesses("");
      setExtraValues({});
    }
  };

  const handleExportMau03Docx = async () => {
    if (!selectedEval) return;
    try {
      const now = new Date(selectedEval.partyCellReview?.reviewedAt || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const partyCellObj = [{ id: "ALL", name: "" }, ...partyCells].find((c) => c.id === (selectedEval.partyCellId || partyCellId));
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
        position: positionOf(selectedEval),
        departmentName: selectedEval.departmentName || "Khoa Công nghệ Thông tin",
        politicalIdeology: politicalIdeology.trim(),
        ethicsLifestyle: ethicsLifestyle.trim(),
        disciplineAwareness: disciplineAwareness.trim(),
        workStyle: workStyle.trim(),
        dutyAssessment:
          dutyAssessment.trim(),
        leadershipAssessment:
          leadershipAssessment.trim(),
        weaknesses:
          weaknesses.trim(),
        signDay,
        signMonth,
        signYear,
        secretarySignature:
          secretarySignature || selectedEval.partyCellReview?.signatureUrl || "",
        secretaryName: selectedEval.partyCellReview?.reviewerName || user?.fullName || "",
      };

      await exportForm(
        "MAU_03",
        dataToMerge,
        `03_Nhan_xet_chi_bo_${selectedEval.personalId || "dang_vien"}.docx`,
        undefined,
        { evaluationId: selectedEval.id },
      );
      toast.success(UNIT_REVIEW_MESSAGES.exportMau03Success);
    } catch (e: unknown) {
      toast.error(getErrorMessage(e, UNIT_REVIEW_MESSAGES.exportMau03Failed));
    }
  };

  const handleExportCstdcsDocx = async (ev: PersonalEvaluationResponseDto) => {
    try {
      // Dùng chung bản xuất Mẫu 6 của hồ sơ: chỉ dữ liệu cán bộ đã khai, không điền nội dung mặc định.
      await exportMau06(ev);
      toast.success(UNIT_REVIEW_MESSAGES.exportCstdcsSuccess);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.exportCstdcsFailed));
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

  const form03 = useQuery({
    queryKey: ["ees-form-fields", "MAU_03", selectedPeriodId],
    queryFn: () => formTemplateApi.formFields("MAU_03", selectedPeriodId || undefined),
    enabled: !!selectedPeriodId,
    staleTime: 5 * 60_000,
  });
  const dyn03 = form03.data ?? [];
  const dynamic03 = dyn03.some((x) => x.bind);
  const bind03: Record<string, [string, (v: string) => void]> = {
    politicalIdeology: [politicalIdeology, setPoliticalIdeology], ethicsLifestyle: [ethicsLifestyle, setEthicsLifestyle],
    disciplineAwareness: [disciplineAwareness, setDisciplineAwareness], workStyle: [workStyle, setWorkStyle],
    dutyAssessment: [dutyAssessment, setDutyAssessment], leadershipAssessment: [leadershipAssessment, setLeadershipAssessment],
    weaknesses: [weaknesses, setWeaknesses],
  };
  const dyn03Values = Object.fromEntries(dyn03.map((x) => [x.field.name, x.bind ? bind03[x.bind]?.[0] ?? "" : extraValues[x.field.name]]));
  const dyn03Check = markerFormSchema(dyn03.map((x) => x.field)).safeParse(dyn03Values);
  const applyDyn03 = (v: Record<string, unknown>) => {
    const extras = { ...extraValues };
    for (const x of dyn03) {
      const val = v[x.field.name];
      if (x.bind) bind03[x.bind]?.[1](val == null ? "" : String(val));
      else extras[x.field.name] = val;
    }
    setExtraValues(extras);
  };
  const pendingCount = evaluations.filter((ev) => ev.status !== "DRAFT" && !ev.partyCellReview).length;
  const reviewedCount = evaluations.filter((ev) => ev.status !== "DRAFT" && !!ev.partyCellReview).length;

  const handleSubmitReview = async () => {
    if (!selectedEval) return;
    if (dynamic03 ? !dyn03Check.success
      : [politicalIdeology, ethicsLifestyle, disciplineAwareness, workStyle, dutyAssessment, leadershipAssessment, weaknesses].some((v) => !v.trim())) {
      toast.warning(UNIT_REVIEW_MESSAGES.reviewRequiredFields);
      return;
    }

    if (!secretarySignature) {
      toast.info(UNIT_REVIEW_MESSAGES.signatureRequired);
      setOpenSigModal(true);
      return;
    }

    setSubmitting(true);
    try {
      const req: PartyCellReviewRequestDto = {
        evaluationId: selectedEval.id,
        politicalIdeology: politicalIdeology.trim(),
        ethicsLifestyle: ethicsLifestyle.trim(),
        disciplineAwareness: disciplineAwareness.trim(),
        workStyle: workStyle.trim(),
        dutyAssessment: dutyAssessment.trim(),
        leadershipAssessment: leadershipAssessment.trim(),
        weaknesses: weaknesses.trim(),
        extraValues,
        signatureUrl: secretarySignature,
      };
      await evaluationApi.submitPartyCellReview(req);
      scrollPageToTop();
      toast.success(UNIT_REVIEW_MESSAGES.submitReviewSuccess);
      await loadPartyEvaluations();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.submitReviewFailed));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDevSeedPartyReviews = async () => {
    if (!selectedPeriodId) return;
    try {
      await evaluationApi.seedPartyReviews("CB_CNTT", selectedPeriodId);
      toast.success(UNIT_REVIEW_MESSAGES.seedPartyReviewsSuccess);
      await loadPartyEvaluations();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.seedPartyReviewsFailed));
    }
  };

  const handleDevSeedDepartmentStaff = async () => {
    if (!selectedPeriodId) return;
    try {
      await evaluationApi.seedDepartmentEvaluations("CNTT", selectedPeriodId);
      toast.success(UNIT_REVIEW_MESSAGES.seedStaffSuccess);
      await loadPartyEvaluations();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.seedStaffFailed));
    }
  };

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá thi đua" }, { label: "Nhận xét Chi bộ" }]}
        title="Nhận xét của cấp ủy Chi bộ"
        actions={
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
                  {partyCells.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Badge variant="outline" className="px-3 py-1.5 text-xs font-semibold bg-primary/5 text-primary border-primary/20 flex items-center gap-1.5">
                <Building2 className="h-4 w-4" />
                Chi bộ {departments.find((d) => d.id === partyCellId)?.departmentName || user?.departmentName || "Đơn vị của bạn"}
              </Badge>
            )}
          </div>

          {/* Đợt đánh giá - Khóa lại chỉ hiển thị đợt đang mở */}
          <div className="flex items-center gap-2">
            {(() => {
              const activePeriod = periods.find((p) => p.id === selectedPeriodId);
              return activePeriod ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold shadow-2xs">
                  <Calendar className="h-4 w-4" />
                  <span>Năm học: {activePeriod.academicYear}</span>
                  <span className="inline-flex items-center rounded-full bg-emerald-600 px-1.5 text-xs font-medium text-white">
                    Đang mở
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 text-xs font-medium">
                  <Calendar className="h-4 w-4" />
                  <span>Chưa có đợt đang mở</span>
                </div>
              );
            })()}
          </div>

          <Button size="sm" variant="outline" onClick={loadPartyEvaluations} disabled={loading} className="gap-1.5">
            <RefreshCw className="h-4 w-4" />
            Tải lại
          </Button>
        </div>
        }
      />

      {/* DEV TEST TOOLBAR — chỉ khi backend bật công cụ thử nghiệm */}
      {devTools && (
      <div className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 shadow-2xs md:flex-row md:items-center">
        <span className="text-xs font-semibold text-slate-700">Công cụ thử nghiệm (Dev)</span>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleDevSeedDepartmentStaff}
            className="h-8 gap-1.5 bg-white text-xs"
          >
            <Users className="h-4 w-4" />
            Tạo hồ sơ mẫu
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleDevSeedPartyReviews}
            className="h-8 gap-1.5 bg-white text-xs"
          >
            <ClipboardList className="h-4 w-4" />
            Điền nhận xét mẫu
          </Button>
        </div>
      </div>
      )}

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: List of Managers */}
        <div className="lg:col-span-4 space-y-3">
          <Card>
            <CardHeader className="pb-3 border-b space-y-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Cán bộ quản lý</CardTitle>
                <Badge variant="outline">{filteredEvaluations.length}</Badge>
              </div>

              <div className="space-y-2 pt-1">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Tìm theo mã hoặc tên cán bộ..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 pl-8 text-xs bg-slate-50"
                  />
                </div>

                <Tabs
                  value={statusFilter}
                  onValueChange={(v) => setStatusFilter(v as "ALL" | "PENDING" | "REVIEWED")}
                >
                  <TabsList className="w-full">
                    <TabsTrigger value="ALL" className="flex-1 text-xs">
                      Tất cả ({evaluations.filter((e) => e.status !== "DRAFT").length})
                    </TabsTrigger>
                    <TabsTrigger value="PENDING" className="flex-1 text-xs">
                      Chờ ({pendingCount})
                    </TabsTrigger>
                    <TabsTrigger value="REVIEWED" className="flex-1 text-xs">
                      Đã nhận xét ({reviewedCount})
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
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
                <div className="p-6 text-center text-sm space-y-1">
                  <p className="font-medium text-slate-700">Không có hồ sơ phù hợp</p>
                  <p className="text-xs text-slate-500">Hồ sơ chỉ hiển thị sau khi cán bộ nộp Mẫu 01.</p>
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
                        className={`p-3.5 cursor-pointer transition-colors hover:bg-slate-50 ${
                          isSelected ? "bg-primary/10 border-l-4 border-l-primary" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-semibold text-sm text-slate-900">{ev.fullName}</div>
                          {hasReviewed ? (
                            <Badge variant="outline" className="text-xs font-medium bg-emerald-50 text-emerald-700 border-emerald-200">
                              Đã nhận xét
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs font-medium bg-amber-50 text-amber-700 border-amber-200">
                              Chưa nhận xét
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {ev.personalId} • {ev.departmentName}
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs gap-2">
                          <span className="text-slate-500 shrink-0">Tự xếp loại:</span>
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
                      <CardTitle className="text-base font-semibold">
                        {selectedEval.fullName} ({selectedEval.personalId})
                      </CardTitle>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {selectedEval.departmentName} • Biểu mẫu:{" "}
                        <strong>{selectedEval.formType}</strong>
                      </p>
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
                          ? "bg-amber-50 text-amber-700 border-amber-200 font-medium"
                          : selectedEval.status === "RETURNED"
                          ? "bg-red-50 text-red-600 border-red-200 font-medium"
                          : "bg-slate-100 text-slate-700 font-medium"
                      }
                    >
                      {selectedEval.status === "SUBMITTED"
                        ? "Đã nộp hồ sơ"
                        : selectedEval.status === "RETURNED"
                        ? "Bị trả về"
                        : selectedEval.status === "PARTY_REVIEWED"
                        ? "Chi bộ đã nhận xét"
                        : selectedEval.status === "UNIT_APPROVED"
                        ? "Đơn vị đã duyệt"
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
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-primary">
                          Báo cáo thành tích CSTĐCS (Mẫu 06)
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleExportCstdcsDocx(selectedEval)}
                          className="h-8 text-xs bg-white flex items-center gap-1.5"
                        >
                          <Download className="h-4 w-4" />
                          Tải Mẫu 06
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
                          <div className="text-xs space-y-1.5 text-slate-800 bg-white p-3 rounded-lg border border-slate-200">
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
                      <div className="font-semibold text-xs text-slate-500 uppercase mb-1">
                        Ưu điểm nổi bật:
                      </div>
                      <div className="p-3 bg-white border border-slate-200 rounded text-xs leading-relaxed whitespace-pre-wrap">
                        {selectedEval.strengths}
                      </div>
                    </div>
                  )}

                  {selectedEval.weaknesses && (
                    <div>
                      <div className="font-semibold text-xs text-slate-500 uppercase mb-1">
                        Tồn tại, hạn chế:
                      </div>
                      <div className="p-3 bg-white border border-slate-200 rounded text-xs leading-relaxed whitespace-pre-wrap">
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
                    "p-4 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs",
                    isEditingReviewed
                      ? "bg-amber-50 border-amber-200 text-amber-700"
                      : "bg-emerald-50 border-emerald-200 text-emerald-700"
                  )}
                >
                  <div className="flex items-center gap-3">
                    {isEditingReviewed ? (
                      <Pen className="h-5 w-5 shrink-0" />
                    ) : (
                      <CheckCircle2 className="h-5 w-5 shrink-0" />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-primary">
                        {isEditingReviewed ? "Đang chỉnh sửa nhận xét" : "Đã gửi nhận xét Mẫu 03"}
                      </div>
                      {selectedEval.partyCellReview.reviewedAt && (
                        <div className="text-xs text-slate-600 mt-0.5">
                          Gửi lúc{" "}
                          <strong>
                            {new Date(selectedEval.partyCellReview.reviewedAt).toLocaleString("vi-VN")}
                          </strong>
                          {selectedEval.partyCellReview.reviewerName
                            ? ` bởi ${selectedEval.partyCellReview.reviewerName}`
                            : ""}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isEditingReviewed ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setIsEditingReviewed(false)}
                        className="gap-1.5 bg-white text-xs"
                      >
                        <Lock className="h-4 w-4" />
                        Khóa lại
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setIsEditingReviewed(true)}
                        className="gap-1.5 bg-white text-xs"
                      >
                        <Pen className="h-4 w-4" />
                        Chỉnh sửa
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Review Form Card */}
              <Card
                className={cn(
                  "border-slate-200 shadow-xs transition-all",
                  selectedEval.partyCellReview && !isEditingReviewed && "opacity-60 pointer-events-none select-none bg-slate-50/70"
                )}
              >
                <CardHeader className="pb-3 border-b border-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base font-semibold">
                      Nhận xét của cấp ủy Chi bộ
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      {selectedEval.partyCellReview && !isEditingReviewed && (
                        <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 flex items-center gap-1 text-xs">
                          <Lock className="h-4 w-4" />
                          Đã khóa
                        </Badge>
                      )}
                      {/* Nút tiện ích điền nhanh nhận xét mẫu — công cụ kiểm thử */}
                      {devTools && <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                        className="h-8 gap-1.5 text-xs"
                        onClick={() => {
                          setPoliticalIdeology("Lập trường tư tưởng chính trị vững vàng, kiên định chủ nghĩa Mác - Lênin và tư tưởng Hồ Chí Minh; chấp hành nghiêm Cương lĩnh, Điều lệ Đảng, chính sách pháp luật của Nhà nước.");
                          setEthicsLifestyle("Giữ gìn phẩm chất đạo đức, lối sống trong sáng, gương mẫu; thực hiện tốt việc học tập và làm theo tư tưởng, đạo đức, phong cách Hồ Chí Minh.");
                          setDisciplineAwareness("Chấp hành nghiêm nguyên tắc tập trung dân chủ, nội quy, quy chế của cơ quan và sự phân công của tổ chức.");
                          setWorkStyle("Tác phong làm việc khoa học, gần gũi, trách nhiệm; thực hành tiết kiệm, không quan liêu, lãng phí.");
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
                        <FilePen className="h-4 w-4" />
                        Điền mẫu
                      </Button>}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5 pt-4">
                  {dynamic03 && (
                    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Theo biểu mẫu Mẫu 03 của đợt; mục có dấu * bắt buộc.</p>
                      <MarkerTemplateForm key={`dyn03-${selectedEval.id}-${dyn03.map((x) => x.field.name).join(",")}`}
                        fields={dyn03.map((x) => x.field)} initialValues={dyn03Values as never}
                        readOnly={!!selectedEval.partyCellReview && !isEditingReviewed}
                        onChange={(v) => applyDyn03(v as Record<string, unknown>)}
                        onSubmit={async () => { toast.success("Nhận xét hợp lệ."); }} submitLabel="Kiểm tra nhận xét" />
                    </div>
                  )}
                  {!dynamic03 && (<>
                  {/* Mục 1 — Ưu điểm (đề mục chính thức của Mẫu 03) */}
                  <div className="space-y-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="font-semibold text-sm text-slate-900 border-b border-slate-200 pb-1">
                      1. Ưu điểm
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs font-semibold text-slate-700">
                        1.1. Về tư tưởng chính trị, phẩm chất đạo đức, lối sống; ý thức tổ chức kỷ luật <span className="text-red-500">*</span>
                      </Label>
                      <div className="space-y-1 pl-3">
                        <Label className="text-xs font-medium text-slate-600">- Về tư tưởng chính trị</Label>
                        <Textarea
                          rows={2}
                          placeholder="Trung thành với chủ nghĩa Mác - Lênin, tư tưởng Hồ Chí Minh và đường lối đổi mới của Đảng; chấp hành, tuyên truyền chủ trương, chính sách..."
                          value={politicalIdeology}
                          onChange={(e) => setPoliticalIdeology(e.target.value)}
                          disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                          className="text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1 pl-3">
                        <Label className="text-xs font-medium text-slate-600">- Về phẩm chất đạo đức, lối sống</Label>
                        <Textarea
                          rows={2}
                          placeholder="Học tập và làm theo tư tưởng, đạo đức, phong cách Hồ Chí Minh; giữ gìn đạo đức, lối sống, tính tiền phong, gương mẫu..."
                          value={ethicsLifestyle}
                          onChange={(e) => setEthicsLifestyle(e.target.value)}
                          disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                          className="text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1 pl-3">
                        <Label className="text-xs font-medium text-slate-600">- Về ý thức tổ chức kỷ luật</Label>
                        <Textarea
                          rows={2}
                          placeholder="Thực hiện nghiêm nguyên tắc tập trung dân chủ; gương mẫu chấp hành nghị quyết, chỉ thị, quyết định, sự phân công của tổ chức..."
                          value={disciplineAwareness}
                          onChange={(e) => setDisciplineAwareness(e.target.value)}
                          disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                          className="text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1 pl-3">
                        <Label className="text-xs font-medium text-slate-600">- Tác phong, lề lối làm việc</Label>
                        <Textarea
                          rows={2}
                          placeholder="Thực hành tiết kiệm, không quan liêu, tham nhũng, lãng phí; xây dựng cơ quan, đơn vị, giữ gìn đoàn kết..."
                          value={workStyle}
                          onChange={(e) => setWorkStyle(e.target.value)}
                          disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                          className="text-xs bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-slate-700">
                        1.2. Về thực hiện chức trách, nhiệm vụ được giao <span className="text-red-500">*</span>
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

                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-slate-700">
                        1.3. Về năng lực lãnh đạo, quản lý; tinh thần đoàn kết nội bộ <span className="text-red-500">*</span>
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

                  {/* Mục 2 — Khuyết điểm, hạn chế (đề mục chính thức của Mẫu 03) */}
                  <div className="space-y-1.5 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <Label className="text-xs font-semibold text-slate-700">
                      2. Khuyết điểm, hạn chế <span className="text-red-600">*</span>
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

                  </>)}
                  {/* Chữ ký Bí thư Chi bộ */}
                  <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-xs font-semibold text-slate-700">
                        Chữ ký Bí thư Chi bộ <span className="text-red-500">*</span>
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!!selectedEval.partyCellReview && !isEditingReviewed}
                        onClick={() => setOpenSigModal(true)}
                        className="h-8 gap-1.5 text-xs"
                      >
                        <Pen className="h-4 w-4" />
                        {secretarySignature ? "Đổi chữ ký" : "Ký xác nhận"}
                      </Button>
                    </div>
                    {secretarySignature ? (
                      <div className="flex items-center gap-3">
                        <div className="bg-white p-2 rounded border border-slate-200 shadow-2xs max-h-16 flex items-center">
                          <img src={secretarySignature} alt="Chữ ký Bí thư" className="max-h-12 object-contain" />
                        </div>
                        <span className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                          <CheckCircle2 className="h-4 w-4" />
                          Đã ký
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">Chưa ký</p>
                    )}
                  </div>

                  {/* Document export */}
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleExportMau03Docx}
                      className="h-8 gap-1.5 text-xs"
                    >
                      <Download className="h-4 w-4" />
                      Xuất Mẫu 03
                    </Button>
                  </div>

                  {/* Chi bộ chỉ nhận xét hồ sơ đang chờ duyệt và trước hạn duyệt; trả về là việc của trưởng đơn vị */}
                  {!canReviewSelected && (
                    <p className="flex items-start gap-1.5 rounded-md border border-slate-200 bg-slate-50 p-2 text-xs text-slate-600">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      {selectedEval.status === "UNIT_APPROVED" || selectedEval.status === "UNIT_REVIEWED" || selectedEval.status === "FINAL_APPROVED"
                        ? "Hồ sơ đã được đơn vị duyệt, không thể sửa nhận xét."
                        : selectedEval.status === "RETURNED"
                          ? "Hồ sơ đang bị trả về, chờ cán bộ nộp lại."
                          : `Đã qua hạn duyệt hồ sơ${selectedEval.reviewDeadline ? ` (${new Date(selectedEval.reviewDeadline).toLocaleString("vi-VN")})` : ""}, danh sách bình xét đã chốt.`}
                    </p>
                  )}

                  {/* Mẫu bổ sung của đợt cho chi bộ (theo hồ sơ cá nhân này) */}
                  {selectedPeriodId && (
                    <SupplementForms periodId={selectedPeriodId} ownerType="PARTY" ownerId={selectedEval.id} readOnly={!canReviewSelected} />
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-200">
                    <p className="text-xs text-slate-500">Cần sửa hồ sơ? Ghi vào nhận xét — trưởng đơn vị quyết định trả về.</p>

                    {selectedEval.partyCellReview && !isEditingReviewed ? (
                      <Badge variant="outline" className="gap-1.5 bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-medium">
                        <CheckCircle2 className="h-4 w-4" />
                        Đã gửi Đơn vị
                      </Badge>
                    ) : (
                      <Button
                        onClick={handleSubmitReview}
                        disabled={submitting || !canReviewSelected}
                        loading={submitting}
                        className="gap-2 bg-[#21409A] hover:bg-[#1b347d] text-white"
                      >
                        {!submitting && <Send className="h-4 w-4" />}
                        {selectedEval.partyCellReview ? "Cập nhật nhận xét" : "Ký và gửi"}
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
                description="Chữ ký được chèn vào Mẫu 03 khi gửi nhận xét."
                onConfirm={(newSig) => {
                  setSecretarySignature(newSig);
                  toast.success(UNIT_REVIEW_MESSAGES.signatureSaved);
                }}
              />
            </>
          ) : (
            <Card className="p-12 text-center text-sm text-slate-500">
              Chọn một cán bộ ở danh sách bên trái để nhận xét.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
