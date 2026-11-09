import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  Save,
  Send,
  CheckCircle2,
  ShieldAlert,
  Award,
  Info,
  AlertTriangle,
  Download,
  Layers,
  ArrowRight,
  FileSignature,
  Pen,
} from "lucide-react";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { exportDocxWithData } from "@/lib/docxExportHelper";
import { evaluationApi } from "@/features/evaluation/api";
import type {
  PeriodResponseDto,
  PersonalEvaluationResponseDto,
  PersonalEvaluationRequestDto,
  AnnualEvaluationRating,
  EvaluationFormType,
  PersonalEligibilitySummaryDto,
} from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function PersonalEvaluationDossierPage() {
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [dossier, setDossier] = useState<PersonalEvaluationResponseDto | null>(null);
  const [eligibility, setEligibility] = useState<PersonalEligibilitySummaryDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form states - Section II
  const [formType, setFormType] = useState<EvaluationFormType>("MAU_01_VIEN_CHUC");
  const [selfRating, setSelfRating] = useState<AnnualEvaluationRating>("HOAN_THANH_TOT_NHIEM_VU");
  const [registeredTitles, setRegisteredTitles] = useState<string[]>(["TITLE_LDTT_CN"]);
  const [strengths, setStrengths] = useState<string>("");
  const [weaknesses, setWeaknesses] = useState<string>("");
  const [remedies, setRemedies] = useState<string>("");

  // Form states - Section I (Tiêu chuẩn quy định tại Nghị định 90/2020/NĐ-CP & Mẫu 01/02)
  const [politicalIdeology, setPoliticalIdeology] = useState<string>("");
  const [ethicsLifestyle, setEthicsLifestyle] = useState<string>("");
  const [workStyle, setWorkStyle] = useState<string>("");
  const [disciplineSense, setDisciplineSense] = useState<string>("");
  const [taskPerformance, setTaskPerformance] = useState<string>("");
  const [serviceAttitude, setServiceAttitude] = useState<string>("");
  // Dành riêng cho viên chức quản lý
  const [unitOperationResult, setUnitOperationResult] = useState<string>("");
  const [leadershipCapacity, setLeadershipCapacity] = useState<string>("");
  const [solidarityCapacity, setSolidarityCapacity] = useState<string>("");

  // Chữ ký cá nhân & Báo cáo CSTĐCS
  const [signatureUrl, setSignatureUrl] = useState<string>("");
  const [openSigModal, setOpenSigModal] = useState<boolean>(false);
  const [cstdcsReport, setCstdcsReport] = useState<{
    initiativeName: string;
    decisionNumber: string;
    initiativeSummary: string;
  }>({
    initiativeName: "",
    decisionNumber: "",
    initiativeSummary: "",
  });

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        setPeriods(data);
        const active = data.find((p) => p.status === "OPEN") || data[0];
        if (active) {
          setSelectedPeriodId(active.id);
        }
      })
      .catch((err) => {
        const message = err?.response?.data?.message || err?.message || "Lỗi tải đợt đánh giá";
        toast.error(message);
      });
  }, []);

  const loadDossier = async (periodId: string) => {
    if (!periodId) return;
    setLoading(true);
    try {
      const [dossierRes, eligRes] = await Promise.allSettled([
        evaluationApi.getMyEvaluation(periodId),
        evaluationApi.getMyEligibility(periodId),
      ]);

      if (dossierRes.status === "fulfilled") {
        const data = dossierRes.value;
        setDossier(data);
        const rawForm = data.formType;
        const normalizedForm: EvaluationFormType =
          rawForm === "MAU_02_NGUOI_LAO_DONG" || rawForm === "MAU_06_NGUOI_LAO_DONG"
            ? "MAU_02_NGUOI_LAO_DONG"
            : "MAU_01_VIEN_CHUC";
        setFormType(normalizedForm);

        let initialRating = data.selfRating || "HOAN_THANH_TOT_NHIEM_VU";
        if (data.hasActiveDiscipline && initialRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU") {
          initialRating = "HOAN_THANH_TOT_NHIEM_VU";
        }
        setSelfRating(initialRating);

        const canEmulate = Boolean(data.isEligibleForEmulation && !data.isUnderSixMonths && !data.hasActiveDiscipline);
        setRegisteredTitles(canEmulate ? (data.registeredTitles || ["TITLE_LDTT_CN"]) : []);
        setStrengths(data.strengths || "");
        setWeaknesses(data.weaknesses || "");
        setRemedies(data.remedies || "");

        if (data.criteriaScoresJson) {
          try {
            const parsed = typeof data.criteriaScoresJson === "string" ? JSON.parse(data.criteriaScoresJson) : data.criteriaScoresJson;
            setPoliticalIdeology(parsed.politicalIdeology || "");
            setEthicsLifestyle(parsed.ethicsLifestyle || "");
            setWorkStyle(parsed.workStyle || "");
            setDisciplineSense(parsed.disciplineSense || "");
            setTaskPerformance(parsed.taskPerformance || "");
            setServiceAttitude(parsed.serviceAttitude || "");
            setUnitOperationResult(parsed.unitOperationResult || "");
            setLeadershipCapacity(parsed.leadershipCapacity || "");
            setSolidarityCapacity(parsed.solidarityCapacity || "");
          } catch (e) {
            console.warn("Lỗi parse criteriaScoresJson:", e);
          }
        }

        if (data.signatureUrl) {
          setSignatureUrl(data.signatureUrl);
        }
        if (data.cstdcsReportJson) {
          try {
            const parsed = typeof data.cstdcsReportJson === "string" ? JSON.parse(data.cstdcsReportJson) : data.cstdcsReportJson;
            setCstdcsReport((prev) => ({ ...prev, ...parsed }));
          } catch (e) {
            console.warn("Lỗi parse cstdcsReportJson:", e);
          }
        }
      } else {
        const err: any = dossierRes.reason;
        const message =
          err?.response?.data?.message || (err instanceof Error ? err.message : "Chưa thể lấy thông tin hồ sơ");
        toast.error(message);
      }

      if (eligRes.status === "fulfilled") {
        setEligibility(eligRes.value);
      } else {
        setEligibility(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPeriodId) {
      loadDossier(selectedPeriodId);
    }
  }, [selectedPeriodId]);

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const isPersonalDeadlinePassed =
    (selectedPeriod?.personalDeadline ? new Date() > new Date(selectedPeriod.personalDeadline) : false) ||
    (selectedPeriod?.activeStage ? selectedPeriod.activeStage !== "STAGE_1_INDIVIDUAL" : false);
  const isPeriodClosed = selectedPeriod?.status === "CLOSED";

  const isReadOnly =
    (dossier ? dossier.status !== "DRAFT" && dossier.status !== "RETURNED" : false) ||
    isPersonalDeadlinePassed ||
    isPeriodClosed;

  const formatDeadline = (dateStr?: string) => {
    if (!dateStr) return "17:00 ngày 10/07/2027";
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return "17:00 ngày 10/07/2027";
      const hours = date.getHours().toString().padStart(2, "0");
      const minutes = date.getMinutes().toString().padStart(2, "0");
      const day = date.getDate().toString().padStart(2, "0");
      const month = (date.getMonth() + 1).toString().padStart(2, "0");
      const year = date.getFullYear();
      return `${hours}:${minutes} ngày ${day}/${month}/${year}`;
    } catch {
      return "17:00 ngày 10/07/2027";
    }
  };

  const handleTitleToggle = (title: string) => {
    if (isReadOnly) return;
    setRegisteredTitles((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  const getCriteriaScoresJson = () => {
    return JSON.stringify({
      politicalIdeology,
      ethicsLifestyle,
      workStyle,
      disciplineSense,
      taskPerformance,
      serviceAttitude,
      unitOperationResult,
      leadershipCapacity,
      solidarityCapacity,
    });
  };

  const handleSaveDraft = async () => {
    if (!selectedPeriodId) return;
    const canEmulate = Boolean(dossier?.isEligibleForEmulation && !dossier?.isUnderSixMonths && !dossier?.hasActiveDiscipline);
    const finalTitles = canEmulate ? registeredTitles : [];

    setSaving(true);
    try {
      const req: PersonalEvaluationRequestDto = {
        periodId: selectedPeriodId,
        formType,
        selfRating,
        registeredTitles: finalTitles,
        strengths,
        weaknesses,
        remedies,
        criteriaScoresJson: getCriteriaScoresJson(),
        signatureUrl: signatureUrl || undefined,
        cstdcsReportJson: JSON.stringify(cstdcsReport),
        isProxy: false,
      };
      const res = await evaluationApi.saveDraft(req);
      setDossier(res);
      toast.success("Đã lưu bản nháp thành công!");
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { message?: string } }; message?: string };
      const message =
        anyErr?.response?.data?.message || (err instanceof Error ? err.message : "Lỗi lưu bản nháp");
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPeriodId) return;
    if (!strengths.trim()) {
      toast.error("Vui lòng ghi tóm tắt kết quả công tác và ưu điểm nổi bật");
      return;
    }

    if (isPersonalDeadlinePassed) {
      toast.error(
        `Đợt tự đánh giá cá nhân đã kết thúc vào lúc ${formatDeadline(selectedPeriod?.personalDeadline)}. Hệ thống đã khóa chức năng nộp hồ sơ.`
      );
      return;
    }

    if (!signatureUrl) {
      toast.info("Vui lòng thực hiện ký tên trước khi nộp hồ sơ chính thức.");
      setOpenSigModal(true);
      return;
    }

    const confirm = window.confirm(
      "Sau khi nộp chính thức, hồ sơ sẽ chuyển sang trạng thái đã nộp và không thể chỉnh sửa trừ khi được cấp thẩm quyền trả về. Bạn có chắc chắn muốn nộp?"
    );
    if (!confirm) return;

    const canEmulate = Boolean(dossier?.isEligibleForEmulation && !dossier?.isUnderSixMonths && !dossier?.hasActiveDiscipline);
    const finalTitles = canEmulate ? registeredTitles : [];

    setSaving(true);
    try {
      const req: PersonalEvaluationRequestDto = {
        periodId: selectedPeriodId,
        formType,
        selfRating,
        registeredTitles: finalTitles,
        strengths,
        weaknesses,
        remedies,
        criteriaScoresJson: getCriteriaScoresJson(),
        signatureUrl: signatureUrl || undefined,
        cstdcsReportJson: JSON.stringify(cstdcsReport),
        isProxy: false,
      };
      const res = await evaluationApi.submitEvaluation(req);
      setDossier(res);
      if (dossier?.isPartyMember) {
        toast.success("Nộp hồ sơ thành công! Hồ sơ của bạn (Đảng viên) đã được gửi đến Bí thư Chi bộ xem xét và ký xác nhận Mẫu 03.");
      } else {
        toast.success("Nộp hồ sơ tự đánh giá cá nhân thành công!");
      }
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { code?: number; message?: string } }; message?: string };
      const backendMessage = anyErr?.response?.data?.message || (err instanceof Error ? err.message : "");

      if (anyErr?.response?.data?.code === 3004 || backendMessage.toLowerCase().includes("hạn chót")) {
        toast.error(
          `Đợt tự đánh giá cá nhân đã kết thúc vào lúc ${formatDeadline(selectedPeriod?.personalDeadline)}. Hệ thống đã khóa chức năng nộp hồ sơ.`
        );
      } else {
        toast.error(backendMessage || "Nộp hồ sơ thất bại. Vui lòng thử lại sau.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleExportFilledDocx = async () => {
    try {
      const isNld =
        formType === "MAU_02_NGUOI_LAO_DONG" || formType === "MAU_06_NGUOI_LAO_DONG";
      const templatePath = isNld
        ? "/templates/02.MauNguoiLaodong_template.docx"
        : "/templates/01.MauVienChuc_template.docx";

      const ratingLabelMap: Record<string, string> = {
        HOAN_THANH_XUAT_SAC_NHIEM_VU: "Hoàn thành xuất sắc nhiệm vụ",
        HOAN_THANH_TOT_NHIEM_VU: "Hoàn thành tốt nhiệm vụ",
        HOAN_THANH_NHIEM_VU: "Hoàn thành nhiệm vụ",
        KHONG_HOAN_THANH_NHIEM_VU: "Không hoàn thành nhiệm vụ",
      };

      const selfRatingLabel = selfRating ? (ratingLabelMap[selfRating] || selfRating) : "Hoàn thành tốt nhiệm vụ";

      const combinedStrengths = [
        strengths ? `1. Ưu điểm nổi bật:\n${strengths}` : "",
        weaknesses ? `2. Tồn tại, hạn chế:\n${weaknesses}` : "",
        remedies ? `3. Phương hướng khắc phục:\n${remedies}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      const now = new Date(dossier?.submittedAt || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const isManager = Boolean(dossier?.isManager);
      const positionLabel = isNld
        ? "Nhân viên / Người lao động"
        : isManager
        ? "Cán bộ quản lý / Trưởng đơn vị"
        : "Giảng viên";

      const dataToMerge: Record<string, unknown> = {
        academicYear: selectedPeriod?.academicYear || "2026-2027",
        fullName: (dossier?.fullName || "TS. Lê Quản Trị Khoa").toUpperCase(),
        position: positionLabel,
        departmentName: dossier?.departmentName || "Khoa Công nghệ Thông tin",
        politicalIdeology: politicalIdeology || "Chấp hành tốt đường lối của Đảng, chính sách pháp luật của Nhà nước.",
        ethicsLifestyle: ethicsLifestyle || "Giữ gìn phẩm chất đạo đức nhà giáo, lối sống lành mạnh, trung thực.",
        workStyle: workStyle || "Có tinh thần trách nhiệm, tác phong làm việc khoa học, đúng giờ.",
        disciplineSense: disciplineSense || "Chấp hành tốt kỷ luật lao động và nội quy quy chế của Nhà trường.",
        taskPerformance: taskPerformance || "Hoàn thành đầy đủ khối lượng giảng dạy và chỉ tiêu nghiên cứu khoa học được giao.",
        serviceAttitude: serviceAttitude || "Tận tình, chu đáo, đúng chuẩn mực văn hóa ứng xử sư phạm.",
        unitOperationResult: isManager ? (unitOperationResult || "Đơn vị hoàn thành kế hoạch năm.") : "Không áp dụng (Không giữ chức vụ quản lý)",
        leadershipCapacity: isManager ? (leadershipCapacity || "Lãnh đạo, điều hành đơn vị đạt chỉ tiêu.") : "Không áp dụng (Không giữ chức vụ quản lý)",
        solidarityCapacity: isManager ? (solidarityCapacity || "Đoàn kết nội bộ vững mạnh.") : "Không áp dụng (Không giữ chức vụ quản lý)",
        strengthsWeaknessesRemedies: combinedStrengths || "Hoàn thành tốt mọi nhiệm vụ được giao.",
        selfRating: selfRatingLabel,
        signDay,
        signMonth,
        signYear,
        signatureImage: signatureUrl || dossier?.signatureUrl || "",
      };

      const outPrefix = isNld ? "02_Phieu_danh_gia_NLD" : "01_Phieu_danh_gia_VC";
      const outFileName = `${outPrefix}_${dossier?.personalId || "can_bo"}.docx`;

      await exportDocxWithData(templatePath, dataToMerge, outFileName);
      toast.success(`Đã xuất file Word ${isNld ? "Mẫu 02" : "Mẫu 01"} điền sẵn dữ liệu sạch đẹp thành công!`);
    } catch (err) {
      toast.error("Không thể xuất file Word: " + (err instanceof Error ? err.message : "Lỗi"));
    }
  };

  const handleExportCstdcsDocx = async () => {
    try {
      const now = new Date(dossier?.submittedAt || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const dataToMerge: Record<string, unknown> = {
        fullName: (dossier?.fullName || "TS. Nguyễn Văn A").toUpperCase(),
        departmentName: dossier?.departmentName || "Khoa Công nghệ Thông tin",
        position: dossier?.isManager ? "Trưởng đơn vị / Cán bộ quản lý" : "Giảng viên",
        birthDate: "...",
        gender: "Nam/Nữ",
        ethnicity: "Kinh",
        homeTown: "...",
        residence: "...",
        educationLevel: "Đại học",
        degree: "Tiến sĩ",
        initiativeName: cstdcsReport.initiativeName || "Sáng kiến đổi mới phương pháp giảng dạy và ứng dụng công nghệ thông tin",
        decisionNumber: cstdcsReport.decisionNumber || "Số ... /QĐ-ĐHCN",
        initiativeSummary: cstdcsReport.initiativeSummary || "Sáng kiến đã được áp dụng hiệu quả vào công tác đào tạo và nghiên cứu khoa học của Khoa và Nhà trường.",
        signDay,
        signMonth,
        signYear,
        signatureImage: signatureUrl || dossier?.signatureUrl || "",
      };

      await exportDocxWithData(
        "/templates/6 Bao cao thanh tich danh hieu CSTD Co So_template.docx",
        dataToMerge,
        `06_Bao_cao_CSTDCS_${dossier?.personalId || "can_bo"}.docx`
      );
      toast.success("Đã xuất file Word Báo cáo thành tích CSTĐCS thành công!");
    } catch (err) {
      toast.error("Không thể xuất file Word CSTĐCS: " + (err instanceof Error ? err.message : "Lỗi"));
    }
  };

  const renderStatusBadge = (status?: string) => {
    switch (status) {
      case "DRAFT":
        return <Badge variant="secondary" className="bg-slate-200 text-slate-700">Bản nháp (DRAFT)</Badge>;
      case "SUBMITTED":
        return <Badge className="bg-blue-600 text-white">Đã nộp (SUBMITTED)</Badge>;
      case "PARTY_REVIEWED":
        return <Badge className="bg-indigo-600 text-white">Chi bộ đã nhận xét</Badge>;
      case "UNIT_REVIEWED":
        return <Badge className="bg-amber-600 text-white">Đơn vị đã đánh giá</Badge>;
      case "FINAL_APPROVED":
        return <Badge className="bg-emerald-600 text-white">Trường đã phê duyệt</Badge>;
      case "RETURNED":
        return <Badge variant="destructive" className="bg-red-600 text-white">Bị trả về sửa lại</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="border-b pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <FileText className="h-6 w-6 text-[#21409A]" />
            Kê khai & Tự đánh giá Cá nhân
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Phiếu tự đánh giá, xếp loại chất lượng viên chức (Mẫu 01) và người lao động (Mẫu 02) theo biểu mẫu IUH.
          </p>
        </div>

        <div className="w-64">
          <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
            <SelectTrigger>
              <SelectValue placeholder="Chọn năm học" />
            </SelectTrigger>
            <SelectContent>
              {periods.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  Năm học {p.academicYear}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Lộ trình Giai đoạn Banner & Chuyển trang Hub */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl border border-blue-200 bg-linear-to-r from-blue-50/90 via-indigo-50/60 to-purple-50/40 shadow-2xs">
        <div className="flex items-center gap-3">
          <span className="p-2 bg-[#21409A] text-white rounded-lg shadow-2xs">
            <Layers className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <Badge className="bg-blue-600 hover:bg-blue-600 text-white text-[10px] px-1.5 py-0 font-bold">
                Giai đoạn 1
              </Badge>
              <span className="text-xs font-bold text-slate-900">
                Đang ở Giai đoạn: Cá nhân Tự đánh giá & Kê khai Mẫu 01/02
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Hạn chót nộp hồ sơ cá nhân: {selectedPeriod?.personalDeadline ? new Date(selectedPeriod.personalDeadline).toLocaleDateString("vi-VN") : "10/07"}. Bạn đang ở trang kê khai trực tiếp của Giai đoạn 1.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/evaluation/workflow")}
            className="h-8 text-xs font-semibold border-blue-300 text-[#21409A] hover:bg-blue-100/60 shadow-2xs"
          >
            Xem lộ trình 5 giai đoạn
            <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-slate-500">Đang tải hồ sơ tự đánh giá...</div>
      ) : !dossier ? (
        <div className="py-16 text-center text-slate-400">Không tìm thấy thông tin đợt đánh giá này.</div>
      ) : (
        <div className="space-y-6">
          {/* Overdue Banner (Case 2.1.3) */}
          {isPersonalDeadlinePassed && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-300 flex items-start gap-3 text-red-900 shadow-xs">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold text-red-800">
                  Cảnh báo: Đã quá hạn nộp hồ sơ tự đánh giá
                </strong>
                <p className="text-sm mt-0.5">
                  Đợt tự đánh giá cá nhân đã kết thúc vào lúc {formatDeadline(selectedPeriod?.personalDeadline)}. Hệ thống đã khóa chức năng nộp hồ sơ.
                </p>
              </div>
            </div>
          )}

          {/* Status Alert Banner */}
          {dossier.status === "RETURNED" && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-red-800">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-semibold">Hồ sơ bị trả về yêu cầu chỉnh sửa:</strong>
                <p className="text-sm mt-0.5">{dossier.returnReason || "Vui lòng xem lại nội dung tự đánh giá và nộp lại."}</p>
              </div>
            </div>
          )}

          {!isPersonalDeadlinePassed && isReadOnly && dossier.status !== "DRAFT" && dossier.status !== "RETURNED" && (
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center gap-3 text-blue-800 text-sm">
              <Info className="h-5 w-5 text-blue-600 shrink-0" />
              <span>
                Hồ sơ của bạn đang ở trạng thái <strong>{renderStatusBadge(dossier.status)}</strong> và đã được khóa chỉnh sửa. Cấp thẩm quyền đang tiến hành thẩm định.
              </span>
            </div>
          )}

          {/* Administrative Info Card */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="bg-slate-50/70 border-b pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base text-slate-800 font-bold">1. Thông tin Hành chính Viên chức</CardTitle>
                <div>{renderStatusBadge(dossier.status)}</div>
              </div>
              <CardDescription>Dữ liệu nhân sự được đồng bộ tự động từ hệ thống</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-xs text-slate-400 block">Họ và tên cán bộ:</span>
                <strong className="text-slate-800">{dossier.fullName}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Mã cán bộ / Viên chức:</span>
                <strong className="font-mono text-[#21409A]">{dossier.personalId}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Đơn vị / Khoa:</span>
                <strong className="text-slate-800">{dossier.departmentName || "Khoa Công nghệ Thông tin"}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Phân loại đối tượng:</span>
                <div className="flex gap-2 mt-1">
                  <Badge variant={dossier.isManager ? "default" : "outline"} className={dossier.isManager ? "bg-purple-600" : ""}>
                    {dossier.isManager ? "Cán bộ quản lý" : "Viên chức thường"}
                  </Badge>
                  <Badge variant={dossier.isPartyMember ? "default" : "outline"} className={dossier.isPartyMember ? "bg-rose-600" : ""}>
                    {dossier.isPartyMember ? "Đảng viên" : "Chưa vào Đảng"}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-400 block mb-1">Biểu mẫu áp dụng:</span>
                {!isReadOnly ? (
                  <Select
                    value={
                      formType === "MAU_02_NGUOI_LAO_DONG" || formType === "MAU_06_NGUOI_LAO_DONG"
                        ? "MAU_02_NGUOI_LAO_DONG"
                        : "MAU_01_VIEN_CHUC"
                    }
                    onValueChange={(val) => setFormType(val as EvaluationFormType)}
                  >
                    <SelectTrigger className="h-8 text-xs font-semibold">
                      <SelectValue placeholder="Chọn biểu mẫu" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MAU_01_VIEN_CHUC">
                        Mẫu 01 (Dành cho Viên chức / Giảng viên)
                      </SelectItem>
                      <SelectItem value="MAU_02_NGUOI_LAO_DONG">
                        Mẫu 02 (Dành cho Người lao động)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <strong className="text-slate-800">
                    {formType === "MAU_02_NGUOI_LAO_DONG" || formType === "MAU_06_NGUOI_LAO_DONG"
                      ? "Mẫu 02 (Dành cho Người lao động)"
                      : "Mẫu 01 (Dành cho Viên chức)"}
                  </strong>
                )}
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Thời gian nộp:</span>
                <span className="text-slate-600">
                  {dossier.submittedAt ? new Date(dossier.submittedAt).toLocaleString("vi-VN") : "Chưa nộp"}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* SECTION I: KẾT QUẢ TỰ ĐÁNH GIÁ (Theo Mẫu 01 / Mẫu 02) */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="bg-slate-50/70 border-b pb-3">
              <CardTitle className="text-base text-slate-800 font-bold uppercase">
                I. Kết quả tự đánh giá
              </CardTitle>
              <CardDescription>
                Tự đánh giá các tiêu chí theo quy định tại Mẫu số {formType === "MAU_02_NGUOI_LAO_DONG" ? "02 (Người lao động)" : "01 (Viên chức)"}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <Label htmlFor="politicalIdeology" className="text-sm font-semibold text-slate-700 block mb-1">
                  1. Chính trị tư tưởng:
                </Label>
                <Textarea
                  id="politicalIdeology"
                  rows={2}
                  disabled={isReadOnly}
                  value={politicalIdeology}
                  onChange={(e) => setPoliticalIdeology(e.target.value)}
                  placeholder="Chấp hành chủ trương, đường lối của Đảng, chính sách, pháp luật của Nhà nước..."
                />
              </div>

              <div>
                <Label htmlFor="ethicsLifestyle" className="text-sm font-semibold text-slate-700 block mb-1">
                  2. Đạo đức, lối sống:
                </Label>
                <Textarea
                  id="ethicsLifestyle"
                  rows={2}
                  disabled={isReadOnly}
                  value={ethicsLifestyle}
                  onChange={(e) => setEthicsLifestyle(e.target.value)}
                  placeholder="Giữ gìn phẩm chất đạo đức, lối sống lành mạnh, tinh thần đoàn kết..."
                />
              </div>

              <div>
                <Label htmlFor="workStyle" className="text-sm font-semibold text-slate-700 block mb-1">
                  3. Tác phong, lề lối làm việc:
                </Label>
                <Textarea
                  id="workStyle"
                  rows={2}
                  disabled={isReadOnly}
                  value={workStyle}
                  onChange={(e) => setWorkStyle(e.target.value)}
                  placeholder="Trách nhiệm trong công việc, đúng giờ, tôn trọng đồng nghiệp và người học..."
                />
              </div>

              <div>
                <Label htmlFor="disciplineSense" className="text-sm font-semibold text-slate-700 block mb-1">
                  4. Ý thức tổ chức kỷ luật:
                </Label>
                <Textarea
                  id="disciplineSense"
                  rows={2}
                  disabled={isReadOnly}
                  value={disciplineSense}
                  onChange={(e) => setDisciplineSense(e.target.value)}
                  placeholder="Chấp hành sự phân công của tổ chức, nội quy, quy chế của Nhà trường..."
                />
              </div>

              <div>
                <Label htmlFor="taskPerformance" className="text-sm font-semibold text-slate-700 block mb-1">
                  5. Kết quả thực hiện chức trách, nhiệm vụ được giao:
                </Label>
                <span className="text-xs text-slate-500 block mb-1">
                  (Xác định rõ nội dung công việc thực hiện; tỉ lệ hoàn thành, chất lượng, tiến độ công việc)
                </span>
                <Textarea
                  id="taskPerformance"
                  rows={3}
                  disabled={isReadOnly}
                  value={taskPerformance}
                  onChange={(e) => setTaskPerformance(e.target.value)}
                  placeholder="Khối lượng giảng dạy, NCKH, phục vụ cộng đồng và các nhiệm vụ chuyên môn được giao..."
                />
              </div>

              <div>
                <Label htmlFor="serviceAttitude" className="text-sm font-semibold text-slate-700 block mb-1">
                  6. Thái độ phục vụ phụ huynh, người học, khách đến liên hệ và các bên liên quan:
                </Label>
                <span className="text-xs text-slate-500 block mb-1">
                  (Đối với những vị trí tiếp xúc trực tiếp hoặc trực tiếp giải quyết công việc của phụ huynh, người học, khách đến liên hệ và các bên liên quan)
                </span>
                <Textarea
                  id="serviceAttitude"
                  rows={2}
                  disabled={isReadOnly}
                  value={serviceAttitude}
                  onChange={(e) => setServiceAttitude(e.target.value)}
                  placeholder="Tận tình, chu đáo, đúng chuẩn mực văn hóa công sở và đạo đức nhà giáo..."
                />
              </div>

              {/* PHẦN DÀNH RIÊNG CHO VIÊN CHỨC QUẢN LÝ */}
              {dossier.isManager && formType !== "MAU_02_NGUOI_LAO_DONG" && (
                <div className="pt-4 mt-4 border-t border-purple-200 bg-purple-50/30 p-4 rounded-xl space-y-4">
                  <div className="flex items-center gap-2 text-purple-900 font-bold text-sm uppercase">
                    <Award className="h-4 w-4 text-purple-600" />
                    Phần dành riêng cho viên chức quản lý
                  </div>

                  <div>
                    <Label htmlFor="unitOperationResult" className="text-sm font-semibold text-slate-700 block mb-1">
                      7. Kết quả hoạt động của cơ quan, tổ chức, đơn vị được giao quản lý, phụ trách:
                    </Label>
                    <Textarea
                      id="unitOperationResult"
                      rows={2}
                      disabled={isReadOnly}
                      value={unitOperationResult}
                      onChange={(e) => setUnitOperationResult(e.target.value)}
                      placeholder="Mức độ hoàn thành kế hoạch năm của bộ môn/khoa/phòng ban..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="leadershipCapacity" className="text-sm font-semibold text-slate-700 block mb-1">
                      8. Năng lực lãnh đạo, quản lý:
                    </Label>
                    <Textarea
                      id="leadershipCapacity"
                      rows={2}
                      disabled={isReadOnly}
                      value={leadershipCapacity}
                      onChange={(e) => setLeadershipCapacity(e.target.value)}
                      placeholder="Khả năng tổ chức, điều hành, đổi mới phương thức làm việc..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="solidarityCapacity" className="text-sm font-semibold text-slate-700 block mb-1">
                      9. Năng lực tập hợp, đoàn kết:
                    </Label>
                    <Textarea
                      id="solidarityCapacity"
                      rows={2}
                      disabled={isReadOnly}
                      value={solidarityCapacity}
                      onChange={(e) => setSolidarityCapacity(e.target.value)}
                      placeholder="Xây dựng nội bộ đoàn kết, giải quyết xung đột, phát huy sức mạnh tập thể..."
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* SECTION II: TỰ NHẬN XÉT, XẾP LOẠI CHẤT LƯỢNG */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="bg-slate-50/70 border-b pb-3">
              <CardTitle className="text-base text-slate-800 font-bold uppercase">
                II. Tự nhận xét, xếp loại chất lượng
              </CardTitle>
              <CardDescription>
                Tự nhận xét ưu khuyết điểm, chọn mức xếp loại và đăng ký danh hiệu thi đua
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-6">
              {/* 1. Tự nhận xét ưu, khuyết điểm */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-800 border-b pb-1">
                  1. Tự nhận xét ưu, khuyết điểm:
                </h4>
                <div>
                  <Label htmlFor="strengths" className="text-sm font-semibold text-slate-700 block mb-1">
                    - Ưu điểm <span className="text-red-500">*</span>:
                  </Label>
                  <Textarea
                    id="strengths"
                    rows={3}
                    disabled={isReadOnly}
                    value={strengths}
                    onChange={(e) => setStrengths(e.target.value)}
                    placeholder="Tóm tắt những ưu điểm nổi bật trong năm học..."
                  />
                </div>

                <div>
                  <Label htmlFor="weaknesses" className="text-sm font-semibold text-slate-700 block mb-1">
                    - Tồn tại, hạn chế:
                  </Label>
                  <Textarea
                    id="weaknesses"
                    rows={2}
                    disabled={isReadOnly}
                    value={weaknesses}
                    onChange={(e) => setWeaknesses(e.target.value)}
                    placeholder="Những tồn tại, hạn chế cần khắc phục..."
                  />
                </div>

                <div>
                  <Label htmlFor="remedies" className="text-sm font-semibold text-slate-700 block mb-1">
                    - Phương hướng, biện pháp khắc phục:
                  </Label>
                  <Textarea
                    id="remedies"
                    rows={2}
                    disabled={isReadOnly}
                    value={remedies}
                    onChange={(e) => setRemedies(e.target.value)}
                    placeholder="Kế hoạch, biện pháp khắc phục tồn tại trong năm học tới..."
                  />
                </div>
              </div>

              {/* 2. Tự xếp loại chất lượng */}
              <div className="pt-2 border-t space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-800">
                    2. Tự xếp loại chất lượng:
                  </h4>
                  {dossier.hasActiveDiscipline && (
                    <Badge variant="destructive" className="text-xs bg-red-600 text-white">
                      Có quyết định kỷ luật trong kỳ
                    </Badge>
                  )}
                </div>

                {dossier.hasActiveDiscipline && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-900 text-xs flex items-start gap-2.5 shadow-2xs">
                    <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-red-800">Cảnh báo kỷ luật:</strong> {dossier.activeDisciplineReason || "Cá nhân có quyết định kỷ luật trong năm học."} Theo quy chế, không thể tự xếp loại Hoàn thành xuất sắc nhiệm vụ.
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { value: "HOAN_THANH_XUAT_SAC_NHIEM_VU", label: "Hoàn thành xuất sắc nhiệm vụ", desc: "Đạt trọn vẹn các tiêu chí & có đổi mới sáng tạo" },
                    { value: "HOAN_THANH_TOT_NHIEM_VU", label: "Hoàn thành tốt nhiệm vụ", desc: "Hoàn thành tốt mọi nhiệm vụ được giao" },
                    { value: "HOAN_THANH_NHIEM_VU", label: "Hoàn thành nhiệm vụ", desc: "Đáp ứng định mức nhiệm vụ cơ bản" },
                    { value: "KHONG_HOAN_THANH_NHIEM_VU", label: "Không hoàn thành nhiệm vụ", desc: "Có tiêu chí không đạt hoặc bị kỷ luật" },
                  ].map((item) => {
                    const isOptionDisabled = isReadOnly || (item.value === "HOAN_THANH_XUAT_SAC_NHIEM_VU" && Boolean(dossier.hasActiveDiscipline));
                    return (
                      <label
                        key={item.value}
                        className={`p-3.5 rounded-xl border flex flex-col transition-all ${
                          selfRating === item.value
                            ? "border-[#21409A] bg-blue-50/50 ring-1 ring-[#21409A]/40 shadow-xs"
                            : "border-slate-200 hover:bg-slate-50"
                        } ${isOptionDisabled ? "opacity-50 cursor-not-allowed bg-slate-100" : "cursor-pointer"}`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="selfRating"
                            value={item.value}
                            checked={selfRating === item.value}
                            disabled={isOptionDisabled}
                            onChange={(e) => setSelfRating(e.target.value as AnnualEvaluationRating)}
                            className="h-4 w-4 text-[#21409A]"
                          />
                          <span className="font-semibold text-sm text-slate-800">{item.label}</span>
                          {item.value === "HOAN_THANH_XUAT_SAC_NHIEM_VU" && dossier.hasActiveDiscipline && (
                            <Badge variant="outline" className="text-[10px] text-red-600 border-red-300 ml-auto">
                              Đã khóa
                            </Badge>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 mt-1 ml-6">{item.desc}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 3. Đăng ký danh hiệu thi đua */}
              <div className="pt-2 border-t space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-800">
                    3. Đăng ký danh hiệu thi đua:
                  </h4>
                  {dossier.workingMonths !== undefined && (
                    <span className="text-xs text-slate-500 font-medium">
                      Thời gian công tác: <strong className="text-slate-800">{dossier.workingMonths} tháng</strong>
                    </span>
                  )}
                </div>

                {/* Case 1: Làm việc dưới 6 tháng */}
                {dossier.isUnderSixMonths ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 flex items-start gap-3 shadow-2xs">
                    <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-slate-900 font-semibold mb-0.5">
                        Không thuộc đối tượng đăng ký danh hiệu thi đua
                      </strong>
                      <p className="text-slate-600 leading-relaxed">
                        Thời gian làm việc thực tế trong năm học là <strong>{dossier.workingMonths ?? "< 6"} tháng</strong> (dưới 6 tháng theo quy định tại Luật Thi đua Khen thưởng & Nghị định 90/2020/NĐ-CP). Cán bộ chỉ thực hiện bản tự đánh giá hoàn thành nhiệm vụ và không tham gia bình xét danh hiệu thi đua cá nhân (LĐTT, CSTĐCS).
                      </p>
                    </div>
                  </div>
                ) : dossier.hasActiveDiscipline ? (
                  /* Case 2: Bị kỷ luật */
                  <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start gap-3 shadow-2xs">
                    <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-red-900 font-semibold mb-0.5">
                        Không thuộc diện xét tặng danh hiệu thi đua do có quyết định kỷ luật
                      </strong>
                      <p className="text-red-700 leading-relaxed">
                        Hồ sơ ghi nhận quyết định kỷ luật: <strong>{dossier.activeDisciplineReason || "Kỷ luật trong năm học"}</strong>. Theo Điều 23 Luật Thi đua, Khen thưởng, cá nhân bị xử lý kỷ luật từ hình thức Khiển trách trở lên không thuộc diện bình xét danh hiệu Lao động tiên tiến và Chiến sĩ thi đua cơ sở.
                      </p>
                    </div>
                  </div>
                ) : !dossier.isEligibleForEmulation ? (
                  /* Case 3: Không đủ điều kiện (chưa đủ 11 tháng công tác hoặc không đủ 11 tháng loại A / có tháng C/D) */
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-3 shadow-2xs">
                    <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-amber-950 font-semibold mb-0.5">
                        Chưa đủ điều kiện đăng ký danh hiệu thi đua
                      </strong>
                      <p className="text-amber-800 leading-relaxed mb-2">
                        {dossier.emulationIneligibleReason || "Cá nhân chưa đủ điều kiện tiêu chuẩn xét tặng danh hiệu thi đua theo quy định."}
                      </p>
                      <div className="flex flex-wrap gap-2 text-[11px] font-medium text-amber-900">
                        <span className="px-2 py-0.5 bg-amber-100 rounded">Tháng A: {dossier.countMonthsA ?? 0}/11</span>
                        <span className="px-2 py-0.5 bg-amber-100 rounded">Tháng B: {dossier.countMonthsB ?? 0}</span>
                        <span className="px-2 py-0.5 bg-amber-100 rounded">Tháng C: {dossier.countMonthsC ?? 0}</span>
                        <span className="px-2 py-0.5 bg-amber-100 rounded">Tháng D: {dossier.countMonthsD ?? 0}</span>
                        <span className="px-2 py-0.5 bg-amber-100 rounded">Công tác: {dossier.workingMonths ?? 0}/11 tháng</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Case 4: Đủ điều kiện bình thường */
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap gap-4">
                      <label
                        className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer ${
                          registeredTitles.includes("TITLE_LDTT_CN")
                            ? "border-blue-600 bg-blue-50/40 text-blue-900 font-medium"
                            : "border-slate-200"
                        } ${isReadOnly ? "opacity-80 cursor-not-allowed" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={registeredTitles.includes("TITLE_LDTT_CN")}
                          disabled={isReadOnly}
                          onChange={() => handleTitleToggle("TITLE_LDTT_CN")}
                          className="h-4 w-4 rounded text-blue-600"
                        />
                        <Award className="h-4 w-4 text-blue-600" />
                        <span>Lao động tiên tiến (LĐTT)</span>
                      </label>

                      <label
                        className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer ${
                          registeredTitles.includes("TITLE_CSTDCS")
                            ? "border-amber-600 bg-amber-50/40 text-amber-900 font-medium"
                            : "border-slate-200"
                        } ${isReadOnly ? "opacity-80 cursor-not-allowed" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={registeredTitles.includes("TITLE_CSTDCS")}
                          disabled={isReadOnly}
                          onChange={() => handleTitleToggle("TITLE_CSTDCS")}
                          className="h-4 w-4 rounded text-amber-600"
                        />
                        <Award className="h-4 w-4 text-amber-600" />
                        <span>Chiến sĩ thi đua cơ sở (CSTĐCS)</span>
                      </label>
                    </div>

                    {/* Warning Box Under Checkbox */}
                    {registeredTitles.includes("TITLE_CSTDCS") &&
                      eligibility &&
                      (!eligibility.snapshot?.hasApprovedInnovation || !eligibility.cstdcsResult?.eligible) && (
                        <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 text-xs flex items-start gap-2.5 shadow-xs max-w-xl animate-in fade-in duration-200">
                          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <strong className="text-amber-800">Cảnh báo:</strong> Bạn hiện chưa có sáng kiến được công nhận trong năm học này. Hội đồng đơn vị có thể bác bỏ đề xuất danh hiệu này.
                          </div>
                        </div>
                      )}
                    {/* Form Báo cáo CSTĐCS nếu tự khai CSTĐCS */}
                    {registeredTitles.includes("TITLE_CSTDCS") && (
                      <div className="mt-4 p-4 bg-amber-50/60 border border-amber-300 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="font-bold text-sm text-amber-900 flex items-center gap-2">
                            <Award className="h-4 w-4 text-amber-600" />
                            Kê khai Báo cáo thành tích Chiến sĩ thi đua cơ sở (Mẫu 06)
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleExportCstdcsDocx}
                            className="text-xs h-7 bg-white text-amber-900 border-amber-300 hover:bg-amber-100 flex items-center gap-1 font-semibold"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Xuất Báo cáo CSTĐCS (Word)
                          </Button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <Label className="text-xs font-semibold text-slate-700">Tên sáng kiến / Đề tài NCKH:</Label>
                            <input
                              value={cstdcsReport.initiativeName}
                              onChange={(e) => setCstdcsReport({ ...cstdcsReport, initiativeName: e.target.value })}
                              placeholder="Ví dụ: Đổi mới phương pháp giảng dạy..."
                              disabled={isReadOnly}
                              className="w-full mt-1 px-3 py-1.5 border border-slate-300 rounded-md text-xs bg-white"
                            />
                          </div>
                          <div>
                            <Label className="text-xs font-semibold text-slate-700">Số quyết định / Giấy công nhận sáng kiến:</Label>
                            <input
                              value={cstdcsReport.decisionNumber}
                              onChange={(e) => setCstdcsReport({ ...cstdcsReport, decisionNumber: e.target.value })}
                              placeholder="Ví dụ: Số 123/QĐ-ĐHCN ngày 15/05/2025"
                              disabled={isReadOnly}
                              className="w-full mt-1 px-3 py-1.5 border border-slate-300 rounded-md text-xs bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <Label className="text-xs font-semibold text-slate-700">Tóm tắt hiệu quả áp dụng & đóng góp cho Nhà trường:</Label>
                          <Textarea
                            rows={2}
                            value={cstdcsReport.initiativeSummary}
                            onChange={(e) => setCstdcsReport({ ...cstdcsReport, initiativeSummary: e.target.value })}
                            placeholder="Nêu rõ giá trị làm lợi, phạm vi ảnh hưởng và hiệu quả đào tạo..."
                            disabled={isReadOnly}
                            className="mt-1 text-xs bg-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Party Cell Review Result (If Applicable) */}
          {dossier.partyCellReview && (
            <Card className="border border-indigo-200 bg-indigo-50/20 shadow-xs">
              <CardHeader className="border-b border-indigo-100 pb-3">
                <CardTitle className="text-base text-indigo-900 font-bold flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-indigo-600" />
                  Ý kiến Nhận xét của Cấp ủy Chi bộ
                </CardTitle>
                <CardDescription>
                  Người nhận xét: <strong>{dossier.partyCellReview.reviewerName || "Bí thư Chi bộ"}</strong> (
                  {new Date(dossier.partyCellReview.reviewedAt).toLocaleString("vi-VN")})
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-sm">
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">Về tư tưởng chính trị, đạo đức, lối sống:</span>
                  <p className="text-slate-800">{dossier.partyCellReview.politicalMoralAssessment}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">Về năng lực lãnh đạo, quản lý:</span>
                  <p className="text-slate-800">{dossier.partyCellReview.leadershipAssessment}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">Chi bộ đề xuất mức xếp loại:</span>
                  <strong className="text-indigo-800">{dossier.partyCellReview.suggestedRating}</strong>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Chữ ký cá nhân xác nhận */}
          <Card className="border border-blue-200 bg-blue-50/20 shadow-xs">
            <CardHeader className="border-b border-blue-100 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm text-blue-900 font-bold flex items-center gap-2">
                  <FileSignature className="h-4 w-4 text-[#21409A]" />
                  Chữ ký cá nhân xác nhận (Đóng dấu biểu mẫu Word tự động)
                </CardTitle>
                {!isReadOnly && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setOpenSigModal(true)}
                    className="text-xs h-7 border-blue-300 text-blue-800 hover:bg-blue-100 flex items-center gap-1 font-semibold"
                  >
                    <Pen className="w-3.5 h-3.5" />
                    {signatureUrl ? "Thay đổi chữ ký" : "Ký tên điện tử"}
                  </Button>
                )}
              </div>
              <CardDescription>
                Ảnh chữ ký này sẽ được chèn tự động vào đúng vị trí chữ ký trong Mẫu 01/02 và Báo cáo CSTĐCS
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-3">
              {signatureUrl ? (
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-white border border-slate-200 rounded-lg shadow-xs max-h-20 flex items-center justify-center">
                    <img src={signatureUrl} alt="Chữ ký cá nhân" className="max-h-16 object-contain" />
                  </div>
                  <div className="space-y-0.5 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Chữ ký số đã sẵn sàng
                    </div>
                    <p className="text-slate-500">
                      Người ký: <strong>{dossier.fullName}</strong> ({dossier.personalId})
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center justify-between">
                  <span>Chưa có chữ ký. Bạn vui lòng ký tên trực tiếp trên giao diện để hoàn tất nộp hồ sơ.</span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setOpenSigModal(true)}
                    className="text-xs h-7 bg-[#21409A] text-white hover:bg-[#1a347d]"
                  >
                    Ký ngay
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Alert đặc biệt cho Đảng viên */}
          {dossier.isPartyMember && (
            <div className="p-4 bg-rose-50 border border-rose-300 rounded-xl flex items-start gap-3 shadow-xs">
              <Award className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-900 space-y-1">
                <strong className="block text-sm font-bold text-rose-800">
                  Quy trình dành cho Cán bộ / Viên chức là Đảng viên:
                </strong>
                <p>
                  Theo quy định của Đảng ủy Trường và CV 882/ĐHCN-TCHC, sau khi Đồng chí nhấn nút <strong>"Ký và Nộp hồ sơ"</strong>, bản tự kê khai sẽ được chuyển tự động đến <strong>Bí thư Chi bộ</strong> để họp Chi bộ nhận xét và ký xác nhận trên <strong>Mẫu 03</strong> trước khi chuyển lên cấp Đơn vị (Khoa).
                </p>
              </div>
            </div>
          )}

          {/* Document Export Buttons */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <Download className="h-4 w-4 text-[#21409A]" />
              <span className="font-semibold">Xuất hồ sơ đánh giá cá nhân (Microsoft Word):</span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={
                  formType === "MAU_02_NGUOI_LAO_DONG"
                    ? "/templates/02.MauNguoiLaodong.docx"
                    : "/templates/01.MauVienChuc.docx"
                }
                download
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1.5 transition-colors shadow-2xs"
              >
                <Download className="h-3.5 w-3.5" />
                Tải Biểu Mẫu Gốc (Word Trắng)
              </a>
              <Button
                type="button"
                onClick={handleExportFilledDocx}
                className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs px-3 py-1.5 h-auto rounded-lg flex items-center gap-1.5 shadow-2xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" />
                Xuất Mẫu {formType === "MAU_02_NGUOI_LAO_DONG" ? "02" : "01"} Điền Sẵn & Ký Tên (Word)
              </Button>
            </div>
          </div>

          {/* Action Buttons */}
          {!isReadOnly && (
            <div className="flex items-center justify-end gap-3 pt-4 border-t">
              <Button
                variant="outline"
                disabled={saving}
                onClick={handleSaveDraft}
                className="flex items-center gap-1.5"
              >
                <Save className="h-4 w-4" />
                Lưu bản nháp
              </Button>
              <Button
                disabled={saving}
                onClick={handleSubmit}
                className="bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-1.5 shadow-sm font-bold"
              >
                <Send className="h-4 w-4" />
                Ký và Nộp hồ sơ tự đánh giá
              </Button>
            </div>
          )}

          <SignatureCaptureModal
            open={openSigModal}
            onOpenChange={setOpenSigModal}
            initialSignatureUrl={signatureUrl || undefined}
            onConfirm={(newSig) => {
              setSignatureUrl(newSig);
              toast.success("Đã ghi nhận chữ ký cá nhân!");
            }}
          />
        </div>
      )}
    </div>
  );
}
