import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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
  ArrowRight,
  ClipboardList,
  FlaskConical,
  Pen,
  Plus,
  Trash2,
  History,
  Eye,
  FileDown,
  RefreshCw,
  Unlock,
  Users,
} from "lucide-react";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { DOSSIER_MESSAGES } from "@/constants/messages-dossier";
import { getErrorMessage } from "@/lib/utils";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export interface HistoryRecord {
  year: string;
  content: string;
  decision: string;
}

export interface EvaluationHistoryItem {
  id: string;
  academicYear: string;
  formType: "Mẫu 01 (Viên chức)" | "Mẫu 02 (Người lao động)";
  selfRating: string;
  partyRating: string;
  unitRating: string;
  finalRating: string;
  registeredTitle: string;
  finalTitle: string;
  decisionNumber: string;
  status: "FINAL_APPROVED" | "UNIT_REVIEWED" | "SUBMITTED";
  submittedAt: string;
  politicalIdeology: string;
  ethicsLifestyle: string;
  workStyle: string;
  disciplineSense: string;
  taskPerformance: string;
  strengths: string;
  weaknesses: string;
  remedies: string;
}

const DEFAULT_HISTORY_RECORDS: EvaluationHistoryItem[] = [];

export interface CstdcsReportState {
  birthDate?: string;
  gender?: string;
  ethnicity?: string;
  homeTown?: string;
  residence?: string;
  educationLevel?: string;
  degree?: string;
  position?: string;
  duties: string;
  results: string;
  initiativeName: string;
  decisionNumber: string;
  initiativeSummary: string;
  ratingsHistory: HistoryRecord[];
  titlesHistory: HistoryRecord[];
  awardsHistory: HistoryRecord[];
}

const initialCstdcsReport: CstdcsReportState = {
  birthDate: "",
  gender: "",
  ethnicity: "",
  homeTown: "",
  residence: "",
  educationLevel: "",
  degree: "",
  position: "",
  duties: "",
  results: "",
  initiativeName: "",
  decisionNumber: "",
  initiativeSummary: "",
  ratingsHistory: [],
  titlesHistory: [],
  awardsHistory: [],
};

export default function PersonalEvaluationDossierPage() {
  const navigate = useNavigate();
  const [confirm, confirmDialog] = useConfirmDialog();
  const [searchParams] = useSearchParams();
  const queryPeriodId = searchParams.get("periodId");

  const [activeMainTab, setActiveMainTab] = useState<"current" | "history">("current");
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
  const [cstdcsReport, setCstdcsReport] = useState<CstdcsReportState>(initialCstdcsReport);

  // Lịch sử kê khai
  const [historyRecords, setHistoryRecords] = useState<EvaluationHistoryItem[]>(() => {
    try {
      const stored = localStorage.getItem("evaluation_history_records");
      return stored ? JSON.parse(stored) : DEFAULT_HISTORY_RECORDS;
    } catch {
      return DEFAULT_HISTORY_RECORDS;
    }
  });
  const [selectedHistoryDetail, setSelectedHistoryDetail] = useState<EvaluationHistoryItem | null>(null);
  const [isAddingPastYear, setIsAddingPastYear] = useState<boolean>(false);
  const [newPastYear, setNewPastYear] = useState({
    academicYear: "",
    selfRating: "Hoàn thành tốt nhiệm vụ",
    finalRating: "Hoàn thành tốt nhiệm vụ",
    finalTitle: "Lao động tiên tiến",
    decisionNumber: "",
    strengths: "",
  });

  const handleSaveHistoryRecords = (newRecords: EvaluationHistoryItem[]) => {
    setHistoryRecords(newRecords);
    try {
      localStorage.setItem("evaluation_history_records", JSON.stringify(newRecords));
    } catch {
      // ignore
    }
  };

  const handleSyncAllHistoryToCstdcs = () => {
    const ratings: HistoryRecord[] = historyRecords.map((r) => ({
      year: r.academicYear,
      content: r.finalRating,
      decision: r.decisionNumber,
    }));
    const titles: HistoryRecord[] = historyRecords
      .filter((r) => r.finalTitle && r.finalTitle !== "Không")
      .map((r) => ({
        year: r.academicYear,
        content: r.finalTitle,
        decision: r.decisionNumber,
      }));
    const awards: HistoryRecord[] = historyRecords
      .slice(0, 3)
      .map((r) => ({
        year: r.academicYear,
        content: r.finalRating === "Hoàn thành xuất sắc nhiệm vụ" ? "Giấy khen của Hiệu trưởng" : "Đạt danh hiệu thi đua cấp Trường",
        decision: r.decisionNumber,
      }));

    setCstdcsReport((prev) => ({
      ...prev,
      ratingsHistory: ratings,
      titlesHistory: titles,
      awardsHistory: awards,
    }));
    toast.success(DOSSIER_MESSAGES.syncHistorySuccess);
  };

  const handleExportHistoricalDocx = async (item: EvaluationHistoryItem) => {
    try {
      const dataToMerge: Record<string, unknown> = {
        academicYear: item.academicYear,
        fullName: (dossier?.fullName || "").toUpperCase(),
        position: item.formType.includes("lao động") ? "Nhân viên / Người lao động" : "Giảng viên",
        departmentName: dossier?.departmentName || "",
        politicalIdeology: item.politicalIdeology || "Chấp hành tốt đường lối của Đảng, chính sách pháp luật của Nhà nước.",
        ethicsLifestyle: item.ethicsLifestyle || "Giữ gìn phẩm chất đạo đức nhà giáo, lối sống lành mạnh, trung thực.",
        workStyle: item.workStyle || "Có tinh thần trách nhiệm, tác phong làm việc khoa học, đúng giờ.",
        disciplineSense: item.disciplineSense || "Chấp hành tốt kỷ luật lao động và nội quy quy chế của Nhà trường.",
        taskPerformance: item.taskPerformance || "Hoàn thành đầy đủ khối lượng giảng dạy và chỉ tiêu nghiên cứu khoa học được giao.",
        serviceAttitude: "Tận tình, chu đáo, đúng chuẩn mực văn hóa ứng xử sư phạm.",
        unitOperationResult: "Không áp dụng",
        leadershipCapacity: "Không áp dụng",
        solidarityCapacity: "Đoàn kết nội bộ vững mạnh.",
        strengths: item.strengths || "Hoàn thành tốt mọi nhiệm vụ được giao.",
        weaknesses: item.weaknesses || "Đôi lúc còn chưa chủ động trong công tác tự nghiên cứu.",
        remedies: item.remedies || "Tiếp tục trau dồi chuyên môn, nâng cao kỹ năng sư phạm.",
        strengthsWeaknessesRemedies: `1. Ưu điểm nổi bật:\n${item.strengths}\n\n2. Tồn tại, hạn chế:\n${item.weaknesses}\n\n3. Phương hướng khắc phục:\n${item.remedies}`,
        selfRating: item.selfRating,
        signDay: "15",
        signMonth: "06",
        signYear: item.academicYear.split("-")[0]?.trim() || "2025",
        signatureImage: signatureUrl || dossier?.signatureUrl || "",
      };

      const tpl = item.formType.includes("lao động")
        ? "/templates/02.MauNguoiLaodong_template.docx"
        : "/templates/01.MauVienChuc_template.docx";

      await exportDocxWithData(
        tpl,
        dataToMerge,
        `Phieu_danh_gia_${item.academicYear.replace(/[^a-zA-Z0-9]/g, "_")}_${dossier?.personalId || "can_bo"}.docx`
      );
      toast.success(DOSSIER_MESSAGES.exportFormSuccess);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, DOSSIER_MESSAGES.exportFormFailed));
    }
  };

  const handleAddNewPastYear = () => {
    if (!newPastYear.academicYear.trim()) {
      toast.error(DOSSIER_MESSAGES.academicYearRequired);
      return;
    }
    const record: EvaluationHistoryItem = {
      id: "hist-" + Date.now(),
      academicYear: newPastYear.academicYear,
      formType: "Mẫu 01 (Viên chức)",
      selfRating: newPastYear.selfRating,
      partyRating: newPastYear.selfRating,
      unitRating: newPastYear.finalRating,
      finalRating: newPastYear.finalRating,
      registeredTitle: newPastYear.finalTitle,
      finalTitle: newPastYear.finalTitle,
      decisionNumber: newPastYear.decisionNumber,
      status: "FINAL_APPROVED",
      submittedAt: new Date().toISOString(),
      politicalIdeology: "Chấp hành tốt đường lối của Đảng, chính sách pháp luật.",
      ethicsLifestyle: "Giữ gìn phẩm chất đạo đức, lối sống lành mạnh.",
      workStyle: "Tác phong làm việc khoa học, đúng giờ.",
      disciplineSense: "Chấp hành tốt nội quy quy chế của Nhà trường.",
      taskPerformance: "Hoàn thành nhiệm vụ công tác năm học được giao.",
      strengths: newPastYear.strengths,
      weaknesses: "Cần nâng cao trình độ ngoại ngữ và nghiên cứu khoa học.",
      remedies: "Tiếp tục tự bồi dưỡng chuyên môn nghiệp vụ.",
    };

    handleSaveHistoryRecords([record, ...historyRecords]);
    setIsAddingPastYear(false);
    toast.success(DOSSIER_MESSAGES.addPastYearSuccess);
  };

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        // Khóa lại chỉ hiển thị đợt đang mở
        const openPeriods = (data || []).filter((p) => p.status === "OPEN");
        setPeriods(openPeriods.length > 0 ? openPeriods : (data || []));
        if (openPeriods.length > 0) {
          setSelectedPeriodId(openPeriods[0].id);
        } else if (data && data.length > 0) {
          setSelectedPeriodId(data[0].id);
        }
      })
      .catch((err) => {
        toast.error(getErrorMessage(err, DOSSIER_MESSAGES.loadPeriodsFailed));
      });
  }, [queryPeriodId]);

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

        const isGeneralIneligible = Boolean(
          data.isUnderSixMonths ||
          data.hasActiveDiscipline ||
          !data.isEligibleForEmulation
        );

        let initialTitles: string[] = [];
        if (!isGeneralIneligible) {
          if (initialRating === "HOAN_THANH_NHIEM_VU" || initialRating === "KHONG_HOAN_THANH_NHIEM_VU") {
            initialTitles = [];
          } else if (data.registeredTitles && data.registeredTitles.length > 0) {
            if (initialRating === "HOAN_THANH_TOT_NHIEM_VU") {
              initialTitles = data.registeredTitles.filter((t) => !t.includes("CSTDCS") && !t.includes("CSTĐCS"));
              if (initialTitles.length === 0 && data.registeredTitles.length > 0) {
                initialTitles = ["TITLE_LDTT_CN"];
              }
            } else {
              initialTitles = data.registeredTitles;
            }
          } else {
            initialTitles = ["TITLE_LDTT_CN"];
          }
        }
        setRegisteredTitles(initialTitles);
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

        // Restore local draft if exists and not yet submitted
        if (data.status === "DRAFT" || data.status === "RETURNED") {
          const localDraftKey = `eval_draft_${periodId}_${data.userId || "me"}`;
          const localRaw = localStorage.getItem(localDraftKey);
          if (localRaw) {
            try {
              const localData = JSON.parse(localRaw);
              if (localData) {
                if (!data.strengths && localData.strengths) setStrengths(localData.strengths);
                if (!data.weaknesses && localData.weaknesses) setWeaknesses(localData.weaknesses);
                if (!data.remedies && localData.remedies) setRemedies(localData.remedies);
                if (localData.selfRating) setSelfRating(localData.selfRating);
                if (localData.registeredTitles) setRegisteredTitles(localData.registeredTitles);
                if (localData.politicalIdeology && !data.criteriaScoresJson) setPoliticalIdeology(localData.politicalIdeology);
                if (localData.ethicsLifestyle && !data.criteriaScoresJson) setEthicsLifestyle(localData.ethicsLifestyle);
                if (localData.workStyle && !data.criteriaScoresJson) setWorkStyle(localData.workStyle);
                if (localData.disciplineSense && !data.criteriaScoresJson) setDisciplineSense(localData.disciplineSense);
                if (localData.taskPerformance && !data.criteriaScoresJson) setTaskPerformance(localData.taskPerformance);
                if (localData.serviceAttitude && !data.criteriaScoresJson) setServiceAttitude(localData.serviceAttitude);
                if (localData.cstdcsReport && !data.cstdcsReportJson) setCstdcsReport((prev) => ({ ...prev, ...localData.cstdcsReport }));
              }
            } catch (err) {
              console.warn("Lỗi đọc local draft:", err);
            }
          }
        }
      } else {
        toast.error(getErrorMessage(dossierRes.reason, DOSSIER_MESSAGES.loadDossierFailed));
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
  const isPersonalDeadlinePassed = selectedPeriod?.personalDeadline
    ? new Date() > new Date(selectedPeriod.personalDeadline)
    : false;
  const isPeriodClosed = selectedPeriod?.status === "CLOSED";

  // Form is editable as long as it is a DRAFT or RETURNED and period is not CLOSED
  const isReadOnly =
    (dossier ? dossier.status !== "DRAFT" && dossier.status !== "RETURNED" : false) ||
    isPeriodClosed;

  // Auto-save draft to LocalStorage when user changes inputs
  useEffect(() => {
    if (!selectedPeriodId || isReadOnly) return;
    const key = `eval_draft_${selectedPeriodId}_${dossier?.userId || "me"}`;
    const timer = setTimeout(() => {
      try {
        const payload = {
          selfRating,
          registeredTitles,
          strengths,
          weaknesses,
          remedies,
          politicalIdeology,
          ethicsLifestyle,
          workStyle,
          disciplineSense,
          taskPerformance,
          serviceAttitude,
          unitOperationResult,
          leadershipCapacity,
          solidarityCapacity,
          cstdcsReport,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(key, JSON.stringify(payload));
      } catch {
        // quota ignored
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [
    selectedPeriodId,
    dossier?.userId,
    isReadOnly,
    selfRating,
    registeredTitles,
    strengths,
    weaknesses,
    remedies,
    politicalIdeology,
    ethicsLifestyle,
    workStyle,
    disciplineSense,
    taskPerformance,
    serviceAttitude,
    unitOperationResult,
    leadershipCapacity,
    solidarityCapacity,
    cstdcsReport,
  ]);

  const formatDeadline = (dateStr?: string) => {
    if (!dateStr) return "—";
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return "—";
      const hours = date.getHours().toString().padStart(2, "0");
      const minutes = date.getMinutes().toString().padStart(2, "0");
      const day = date.getDate().toString().padStart(2, "0");
      const month = (date.getMonth() + 1).toString().padStart(2, "0");
      const year = date.getFullYear();
      return `${hours}:${minutes} ngày ${day}/${month}/${year}`;
    } catch {
      return "—";
    }
  };

  // 1. Kiểm tra điều kiện chung theo quy định (Thời gian làm việc, Kỷ luật, Tiêu chuẩn tháng)
  const isGeneralIneligible = Boolean(
    dossier?.isUnderSixMonths ||
    dossier?.hasActiveDiscipline ||
    (dossier && !dossier.isEligibleForEmulation)
  );

  const generalIneligibleReason = dossier?.isUnderSixMonths
    ? `Thời gian làm việc thực tế trong năm học là ${dossier.workingMonths ?? "< 6"} tháng (dưới 6 tháng theo quy định), không thuộc diện bình xét danh hiệu thi đua.`
    : dossier?.hasActiveDiscipline
    ? `Hồ sơ có ghi nhận quyết định kỷ luật (${dossier.activeDisciplineReason || "Kỷ luật trong năm học"}), không thuộc diện bình xét danh hiệu thi đua theo Điều 23 Luật Thi đua Khen thưởng.`
    : dossier && !dossier.isEligibleForEmulation
    ? (dossier.emulationIneligibleReason || "Cá nhân chưa đủ điều kiện tiêu chuẩn thi đua (cần tối thiểu 11 tháng công tác và không có tháng xếp loại C/D).")
    : "";

  // 2. Kiểm tra điều kiện theo mức tự xếp loại chất lượng (selfRating)
  const isRatingBelowGood = selfRating === "HOAN_THANH_NHIEM_VU" || selfRating === "KHONG_HOAN_THANH_NHIEM_VU";
  const isRatingGoodOnly = selfRating === "HOAN_THANH_TOT_NHIEM_VU";
  const isRatingExcellent = selfRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU";

  // Quyền chọn LĐTT (Lao động tiên tiến)
  const canSelectLdtt = !isReadOnly && !isGeneralIneligible && !isRatingBelowGood;
  const ldttDisabledReason = isGeneralIneligible
    ? generalIneligibleReason
    : isRatingBelowGood
    ? `Mức tự xếp loại "${selfRating === "HOAN_THANH_NHIEM_VU" ? "Hoàn thành nhiệm vụ" : "Không hoàn thành nhiệm vụ"}" không thuộc diện bình xét danh hiệu Lao động tiên tiến.`
    : "";

  // Quyền chọn CSTĐCS (Chiến sĩ thi đua cơ sở)
  const canSelectCstdcs = !isReadOnly && !isGeneralIneligible && isRatingExcellent;
  const cstdcsDisabledReason = isGeneralIneligible
    ? generalIneligibleReason
    : isRatingBelowGood
    ? `Mức tự xếp loại "${selfRating === "HOAN_THANH_NHIEM_VU" ? "Hoàn thành nhiệm vụ" : "Không hoàn thành nhiệm vụ"}" không thuộc diện bình xét Chiến sĩ thi đua cơ sở.`
    : isRatingGoodOnly
    ? 'Mức tự xếp loại "Hoàn thành tốt nhiệm vụ" chỉ được đăng ký Lao động tiên tiến. Yêu cầu tự xếp loại "Hoàn thành xuất sắc nhiệm vụ" mới có thể đăng ký Chiến sĩ thi đua cơ sở.'
    : "";

  const selectedTitleOption: "NONE" | "TITLE_LDTT_CN" | "TITLE_CSTDCS" =
    registeredTitles.some((t) => t.includes("CSTDCS") || t.includes("CSTĐCS"))
      ? "TITLE_CSTDCS"
      : registeredTitles.some((t) => t.includes("LDTT") || t.includes("LĐTT"))
      ? "TITLE_LDTT_CN"
      : "NONE";

  const handleRatingSelect = (val: AnnualEvaluationRating) => {
    if (isReadOnly) return;
    if (val === "HOAN_THANH_XUAT_SAC_NHIEM_VU" && dossier?.hasActiveDiscipline) {
      toast.warning(DOSSIER_MESSAGES.disciplineBlocksExcellent);
      return;
    }
    setSelfRating(val);

    // Tự động điều chỉnh danh hiệu thi đua tương ứng theo quy định
    if (val === "HOAN_THANH_NHIEM_VU" || val === "KHONG_HOAN_THANH_NHIEM_VU") {
      if (registeredTitles.length > 0) {
        setRegisteredTitles([]);
        toast.info(DOSSIER_MESSAGES.titleResetToNone);
      }
    } else if (val === "HOAN_THANH_TOT_NHIEM_VU") {
      const hasCstdcs = registeredTitles.some((t) => t.includes("CSTDCS") || t.includes("CSTĐCS"));
      if (hasCstdcs) {
        setRegisteredTitles(["TITLE_LDTT_CN"]);
        toast.info(DOSSIER_MESSAGES.titleDowngradedToLdtt);
      }
    }
  };

  const handleTitleOptionChange = (val: "NONE" | "TITLE_LDTT_CN" | "TITLE_CSTDCS") => {
    if (isReadOnly) return;
    if (val === "TITLE_CSTDCS") {
      if (!canSelectCstdcs) {
        toast.warning(DOSSIER_MESSAGES.cstdcsIneligible);
        return;
      }
      setRegisteredTitles(["TITLE_LDTT_CN", "TITLE_CSTDCS"]);
    } else if (val === "TITLE_LDTT_CN") {
      if (!canSelectLdtt) {
        toast.warning(DOSSIER_MESSAGES.ldttIneligible);
        return;
      }
      setRegisteredTitles(["TITLE_LDTT_CN"]);
    } else {
      setRegisteredTitles([]);
    }
  };

  const getCleanRegisteredTitles = () => {
    if (isGeneralIneligible || isRatingBelowGood) return [];
    if (isRatingGoodOnly) {
      return registeredTitles.filter((t) => !t.includes("CSTDCS") && !t.includes("CSTĐCS"));
    }
    return registeredTitles;
  };

  const addHistoryRow = (table: "ratings" | "titles" | "awards") => {
    if (isReadOnly) return;
    const newRow: HistoryRecord = { year: "", content: "", decision: "" };
    if (table === "ratings") {
      setCstdcsReport((prev) => ({ ...prev, ratingsHistory: [...(prev.ratingsHistory || []), newRow] }));
    } else if (table === "titles") {
      setCstdcsReport((prev) => ({ ...prev, titlesHistory: [...(prev.titlesHistory || []), newRow] }));
    } else {
      setCstdcsReport((prev) => ({ ...prev, awardsHistory: [...(prev.awardsHistory || []), newRow] }));
    }
  };

  const removeHistoryRow = (table: "ratings" | "titles" | "awards", index: number) => {
    if (isReadOnly) return;
    if (table === "ratings") {
      setCstdcsReport((prev) => ({
        ...prev,
        ratingsHistory: prev.ratingsHistory.filter((_, i) => i !== index),
      }));
    } else if (table === "titles") {
      setCstdcsReport((prev) => ({
        ...prev,
        titlesHistory: prev.titlesHistory.filter((_, i) => i !== index),
      }));
    } else {
      setCstdcsReport((prev) => ({
        ...prev,
        awardsHistory: prev.awardsHistory.filter((_, i) => i !== index),
      }));
    }
  };

  const updateHistoryRow = (
    table: "ratings" | "titles" | "awards",
    index: number,
    field: keyof HistoryRecord,
    val: string
  ) => {
    if (isReadOnly) return;
    if (table === "ratings") {
      setCstdcsReport((prev) => {
        const next = [...prev.ratingsHistory];
        next[index] = { ...next[index], [field]: val };
        return { ...prev, ratingsHistory: next };
      });
    } else if (table === "titles") {
      setCstdcsReport((prev) => {
        const next = [...prev.titlesHistory];
        next[index] = { ...next[index], [field]: val };
        return { ...prev, titlesHistory: next };
      });
    } else {
      setCstdcsReport((prev) => {
        const next = [...prev.awardsHistory];
        next[index] = { ...next[index], [field]: val };
        return { ...prev, awardsHistory: next };
      });
    }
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
    const finalTitles = getCleanRegisteredTitles();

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
      toast.success(DOSSIER_MESSAGES.saveDraftSuccess);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, DOSSIER_MESSAGES.saveDraftFailed));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPeriodId) return;
    if (!strengths.trim()) {
      toast.error(DOSSIER_MESSAGES.strengthsRequired);
      return;
    }

    if (isPersonalDeadlinePassed) {
      toast.error(DOSSIER_MESSAGES.deadlinePassed);
      return;
    }

    if (!signatureUrl) {
      toast.info(DOSSIER_MESSAGES.signatureRequired);
      setOpenSigModal(true);
      return;
    }

    const confirmed = await confirm({
      title: "Nộp hồ sơ tự đánh giá?",
      description: "Sau khi nộp, hồ sơ bị khóa chỉnh sửa cho đến khi được trả về.",
      confirmText: "Nộp",
      destructive: false,
    });
    if (!confirmed) return;

    const finalTitles = getCleanRegisteredTitles();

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

      // Purge local storage draft on successful submission
      try {
        localStorage.removeItem(`eval_draft_${selectedPeriodId}_${dossier?.userId || "me"}`);
      } catch {
        // ignore
      }

      // Smooth scroll to top to see completion banner
      window.scrollTo({ top: 0, behavior: "smooth" });

      if (dossier?.isPartyMember) {
        toast.success(DOSSIER_MESSAGES.submitSuccessParty);
      } else {
        toast.success(DOSSIER_MESSAGES.submitSuccess);
      }
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { code?: number; message?: string } }; message?: string };
      const backendMessage = anyErr?.response?.data?.message || (err instanceof Error ? err.message : "");

      if (anyErr?.response?.data?.code === 3004 || backendMessage.toLowerCase().includes("hạn chót")) {
        toast.error(DOSSIER_MESSAGES.deadlinePassed);
      } else {
        toast.error(getErrorMessage(err, DOSSIER_MESSAGES.submitFailed));
      }
    } finally {
      setSaving(false);
    }
  };

  // ===================== DEV TEST UTILITIES =====================
  const generateMockSignaturePng = (printedName: string, strokeColor = "#21409A"): string => {
    if (typeof document === "undefined") return "";
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 300;
      canvas.height = 100;
      const ctx = canvas.getContext("2d");
      if (!ctx) return "";

      ctx.clearRect(0, 0, 300, 100);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Cursive signature strokes
      ctx.beginPath();
      ctx.moveTo(35, 60);
      ctx.bezierCurveTo(70, 15, 110, 85, 160, 40);
      ctx.bezierCurveTo(185, 20, 220, 75, 265, 35);
      ctx.stroke();

      // Flop flourish underline
      ctx.beginPath();
      ctx.moveTo(45, 68);
      ctx.quadraticCurveTo(150, 85, 260, 62);
      ctx.stroke();

      // Printed name
      ctx.fillStyle = "#555555";
      ctx.font = "italic 13px Arial, sans-serif";
      ctx.fillText(printedName, 50, 88);

      return canvas.toDataURL("image/png");
    } catch {
      return "";
    }
  };

  const handleFillNormalLecturerSample = () => {
    setFormType("MAU_01_VIEN_CHUC");
    setSelfRating("HOAN_THANH_TOT_NHIEM_VU");
    setRegisteredTitles(["TITLE_LDTT_CN"]);
    setPoliticalIdeology(
      "Chấp hành nghiêm chỉnh chủ trương, đường lối của Đảng, chính sách, pháp luật của Nhà nước và nội quy, quy chế của Nhà trường; có lập trường tư tưởng vững vàng, an tâm công tác."
    );
    setEthicsLifestyle(
      "Giữ gìn phẩm chất đạo đức nhà giáo trong sáng, mẫu mực, trung thực, khiêm tốn; có lối sống lành mạnh, đoàn kết và giúp đỡ đồng nghiệp, gương mẫu trước sinh viên."
    );
    setWorkStyle(
      "Có tinh thần trách nhiệm cao, tác phong làm việc khoa học, đúng giờ, thực hiện nghiêm túc quy chế đào tạo và giảng dạy."
    );
    setDisciplineSense(
      "Chấp hành tốt kỷ luật lao động, không vi phạm các quy định về chuẩn mực đạo đức nhà giáo và quy định phát ngôn của Nhà trường."
    );
    setTaskPerformance(
      "Hoàn thành 100% định mức giờ chuẩn giảng dạy được phân công; hoàn thành nghiệm thu 01 đề tài NCKH cấp cơ sở đúng tiến độ; hướng dẫn khóa luận tốt nghiệp đạt yêu cầu."
    );
    setServiceAttitude(
      "Tận tình, chu đáo, tôn trọng sinh viên và phụ huynh; thực hiện đúng chuẩn mực văn hóa ứng xử sư phạm IUH."
    );
    setStrengths(
      "Tận tụy, nhiệt tình trong công tác giảng dạy; luôn chủ động cập nhật kiến thức mới vào bài giảng; đoàn kết, phối hợp tốt với đồng nghiệp trong Bộ môn."
    );
    setWeaknesses(
      "Thời gian dành cho công tác nghiên cứu khoa học chuyên sâu còn hạn chế do khối lượng giờ giảng nhiều."
    );
    setRemedies(
      "Chủ động tham gia nhóm nghiên cứu mạnh của Khoa, bố trí thời gian khoa học để đẩy mạnh công bố bài báo khoa học."
    );
    if (!signatureUrl) {
      setSignatureUrl(generateMockSignaturePng("Nguyen Van Thuong", "#21409A"));
    }
    toast.success(DOSSIER_MESSAGES.fillLecturerSampleSuccess);
  };

  const handleFillPartyMemberCstdcsSample = () => {
    setFormType("MAU_01_VIEN_CHUC");
    setSelfRating("HOAN_THANH_XUAT_SAC_NHIEM_VU");
    setRegisteredTitles(["TITLE_LDTT_CN", "TITLE_CSTDCS"]);
    setPoliticalIdeology(
      "Tuyệt đối trung thành với mục tiêu lý tưởng cách mạng của Đảng; chấp hành nghiêm Cương lĩnh, Điều lệ Đảng; gương mẫu đi đầu trong việc học tập và làm theo tư tưởng, đạo đức, phong cách Hồ Chí Minh."
    );
    setEthicsLifestyle(
      "Đạo đức trong sáng, lối sống giản dị, cần kiệm liêm chính, chí công vô tư; giữ vững tinh thần đoàn kết nội bộ, có uy tín cao trong tập thể Chi bộ và Khoa."
    );
    setWorkStyle(
      "Năng động, sáng tạo, dám nghĩ dám làm, làm việc có phương pháp khoa học, hiệu quả cao; luôn đổi mới phương pháp giảng dạy lấy người học làm trung tâm."
    );
    setDisciplineSense(
      "Chấp hành nghiêm chỉnh nguyên tắc tập trung dân chủ, tự phê bình và phê bình; thực hiện nghiêm kỷ luật Đảng và quy chế Nhà trường."
    );
    setTaskPerformance(
      "Hoàn thành vượt mức 130% định mức giờ chuẩn giảng dạy; chủ trì nghiệm thu 01 đề tài NCKH cấp Trường đạt loại Xuất sắc; công bố 02 bài báo khoa học trên tạp chí quốc tế uy tín (Scopus/WoS); hướng dẫn 02 nhóm sinh viên NCKH đạt giải cấp Trường."
    );
    setServiceAttitude(
      "Thái độ phục vụ tận tâm, hòa nhã, chuẩn mực; luôn lắng nghe và hỗ trợ sinh viên kịp thời trong học tập và rèn luyện."
    );
    setStrengths(
      "Lập trường tư tưởng vững vàng, phẩm chất đạo đức gương mẫu; năng lực chuyên môn và NCKH xuất sắc; có nhiều đóng góp tích cực cho phong trào thi đua của Khoa và Nhà trường."
    );
    setWeaknesses(
      "Công việc chuyên môn và quản lý nghiên cứu nhiều nên thời gian tham gia các hoạt động ngoại khóa đôi khi chưa phân bố đều các tháng."
    );
    setRemedies(
      "Ứng dụng thêm công nghệ số trong quản lý công việc và cân đối quỹ thời gian hợp lý hơn."
    );
    setCstdcsReport({
      birthDate: "15/05/1988",
      gender: "Nữ",
      ethnicity: "Kinh",
      homeTown: "Thái Bình",
      residence: "12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP.HCM",
      educationLevel: "Đại học chính quy",
      degree: "Thạc sĩ Công nghệ Thông tin",
      position: "Giảng viên",
      duties: "Thực hiện nhiệm vụ giảng dạy các học phần chuyên ngành CNTT, hướng dẫn đồ án tốt nghiệp và nghiên cứu khoa học theo phân công của Bộ môn và Khoa.",
      results: "Hoàn thành 130% định mức giờ chuẩn giảng dạy; chủ trì nghiệm thu 01 đề tài NCKH cấp Trường loại Xuất sắc; công bố 02 bài báo quốc tế Scopus; hướng dẫn sinh viên NCKH đạt giải.",
      initiativeName: "Giải pháp ứng dụng trí tuệ nhân tạo (AI) trong tự động hóa đánh giá và phân loại bài thực hành lập trình tại Trường Đại học Công nghiệp TP.HCM",
      decisionNumber: "128/QĐ-ĐHCN ngày 15/03/2025 của Hiệu trưởng Trường ĐH Công nghiệp TP.HCM",
      initiativeSummary: "Sáng kiến ứng dụng LLM và Unit Testing tự động giúp nâng cao 85% hiệu suất chấm bài thực hành lập trình cho hơn 1.200 sinh viên Khoa CNTT, phát hiện gian lận mã nguồn và cung cấp phản hồi học tập tức thì cho người học.",
      ratingsHistory: [
        { year: "2024 - 2025", content: "Hoàn thành xuất sắc nhiệm vụ", decision: "QĐ số 1045/QĐ-ĐHCN ngày 18/07/2025" },
        { year: "2023 - 2024", content: "Hoàn thành tốt nhiệm vụ", decision: "QĐ số 892/QĐ-ĐHCN ngày 15/07/2024" },
        { year: "2022 - 2023", content: "Hoàn thành tốt nhiệm vụ", decision: "QĐ số 768/QĐ-ĐHCN ngày 20/07/2023" },
      ],
      titlesHistory: [
        { year: "2024 - 2025", content: "Chiến sĩ thi đua cơ sở", decision: "QĐ số 1045/QĐ-ĐHCN ngày 18/07/2025" },
        { year: "2023 - 2024", content: "Lao động tiên tiến", decision: "QĐ số 915/QĐ-ĐHCN ngày 20/07/2024" },
        { year: "2022 - 2023", content: "Lao động tiên tiến", decision: "QĐ số 780/QĐ-ĐHCN ngày 22/07/2023" },
      ],
      awardsHistory: [
        { year: "2024 - 2025", content: "Giấy khen của Hiệu trưởng", decision: "QĐ số 1050/QĐ-ĐHCN ngày 30/08/2025" },
        { year: "2023 - 2024", content: "Giấy khen của Hiệu trưởng", decision: "QĐ số 899/QĐ-ĐHCN ngày 28/08/2024" },
      ],
    });
    if (!signatureUrl) {
      setSignatureUrl(generateMockSignaturePng("Tran Thi Dang Vien", "#C026D3"));
    }
    toast.success(DOSSIER_MESSAGES.fillPartySampleSuccess);
  };

  const handleFillManagerSample = () => {
    handleFillPartyMemberCstdcsSample();
    setUnitOperationResult("Lãnh đạo đơn vị hoàn thành 100% các chỉ tiêu kế hoạch năm học và kiểm định chất lượng.");
    setLeadershipCapacity("Năng lực chỉ đạo điều hành tốt, phân công minh bạch, đẩy mạnh ứng dụng chuyển đổi số.");
    setSolidarityCapacity("Nội bộ đoàn kết nhất trí cao, không có khiếu nại tố cáo, xây dựng tập thể vững mạnh.");
    toast.success(DOSSIER_MESSAGES.fillManagerSampleSuccess);
  };

  const handleResetMyEvaluationDraft = async () => {
    if (!selectedPeriodId) return;
    try {
      await evaluationApi.resetMyEvaluationDraft(dossier?.personalId, selectedPeriodId);
      toast.success(DOSSIER_MESSAGES.resetDraftSuccess);
      await loadDossier(selectedPeriodId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, DOSSIER_MESSAGES.resetDraftFailed));
    }
  };

  const handleSeedDepartmentData = async () => {
    if (!selectedPeriodId) return;
    try {
      await evaluationApi.seedDepartmentEvaluations("CNTT", selectedPeriodId);
      toast.success(DOSSIER_MESSAGES.seedDepartmentSuccess);
      await loadDossier(selectedPeriodId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, DOSSIER_MESSAGES.seedDepartmentFailed));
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
        academicYear: selectedPeriod?.academicYear || "",
        fullName: (dossier?.fullName || "").toUpperCase(),
        position: positionLabel,
        departmentName: dossier?.departmentName || "",
        politicalIdeology: politicalIdeology || "Chấp hành tốt đường lối của Đảng, chính sách pháp luật của Nhà nước.",
        ethicsLifestyle: ethicsLifestyle || "Giữ gìn phẩm chất đạo đức nhà giáo, lối sống lành mạnh, trung thực.",
        workStyle: workStyle || "Có tinh thần trách nhiệm, tác phong làm việc khoa học, đúng giờ.",
        disciplineSense: disciplineSense || "Chấp hành tốt kỷ luật lao động và nội quy quy chế của Nhà trường.",
        taskPerformance: taskPerformance || "Hoàn thành đầy đủ khối lượng giảng dạy và chỉ tiêu nghiên cứu khoa học được giao.",
        serviceAttitude: serviceAttitude || "Tận tình, chu đáo, đúng chuẩn mực văn hóa ứng xử sư phạm.",
        unitOperationResult: isManager ? (unitOperationResult || "Đơn vị hoàn thành kế hoạch năm.") : "Không áp dụng (Không giữ chức vụ quản lý)",
        leadershipCapacity: isManager ? (leadershipCapacity || "Lãnh đạo, điều hành đơn vị đạt chỉ tiêu.") : "Không áp dụng (Không giữ chức vụ quản lý)",
        solidarityCapacity: isManager ? (solidarityCapacity || "Đoàn kết nội bộ vững mạnh.") : "Không áp dụng (Không giữ chức vụ quản lý)",
        strengths: strengths || "Hoàn thành tốt mọi nhiệm vụ được giao, có tinh thần trách nhiệm và tích cực tham gia các phong trào.",
        weaknesses: weaknesses || "Đôi lúc tiến độ một số báo cáo chuyên môn còn phải chờ đôn đốc.",
        remedies: remedies || "Chủ động sắp xếp thời gian khoa học hơn, tiếp tục nghiên cứu đổi mới phương pháp giảng dạy.",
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
      toast.success(DOSSIER_MESSAGES.exportFormSuccess);
    } catch (err) {
      toast.error(getErrorMessage(err, DOSSIER_MESSAGES.exportFormFailed));
    }
  };

  const handleExportCstdcsDocx = async () => {
    try {
      const now = new Date(dossier?.submittedAt || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      // Chuẩn bị dữ liệu cho 3 bảng trong Báo cáo CSTĐCS Mẫu 06
      const ratings = (cstdcsReport.ratingsHistory && cstdcsReport.ratingsHistory.length > 0)
        ? cstdcsReport.ratingsHistory
        : historyRecords.map((r) => ({
            year: r.academicYear,
            content: r.finalRating,
            decision: r.decisionNumber,
          }));

      const titles = (cstdcsReport.titlesHistory && cstdcsReport.titlesHistory.length > 0)
        ? cstdcsReport.titlesHistory
        : historyRecords
            .filter((r) => r.finalTitle && r.finalTitle !== "Không")
            .map((r) => ({
              year: r.academicYear,
              content: r.finalTitle,
              decision: r.decisionNumber,
            }));

      const awards = (cstdcsReport.awardsHistory && cstdcsReport.awardsHistory.length > 0)
        ? cstdcsReport.awardsHistory
        : historyRecords.slice(0, 3).map((r) => ({
            year: r.academicYear,
            content: r.finalRating === "Hoàn thành xuất sắc nhiệm vụ" ? "Giấy khen của Hiệu trưởng" : "Đạt danh hiệu thi đua cấp Trường",
            decision: r.decisionNumber,
          }));

      const finalRatingsHistory = ratings;
      const finalTitlesHistory = titles;
      const finalAwardsHistory = awards;

      const dataToMerge: Record<string, unknown> = {
        fullName: (dossier?.fullName || "").toUpperCase(),
        departmentName: dossier?.departmentName || "",
        position: cstdcsReport.position || (dossier?.isManager ? "Trưởng đơn vị / Cán bộ quản lý" : "Giảng viên"),
        birthDate: cstdcsReport.birthDate || "",
        gender: cstdcsReport.gender || "",
        ethnicity: cstdcsReport.ethnicity || "",
        homeTown: cstdcsReport.homeTown || "",
        residence: cstdcsReport.residence || "",
        educationLevel: cstdcsReport.educationLevel || "",
        degree: cstdcsReport.degree || "",
        duties: cstdcsReport.duties || "Thực hiện đầy đủ nhiệm vụ giảng dạy, NCKH và công tác chuyên môn được giao.",
        results: cstdcsReport.results || "Hoàn thành xuất sắc nhiệm vụ giảng dạy và nghiên cứu khoa học theo định mức của Nhà trường.",
        initiativeName: cstdcsReport.initiativeName || "Sáng kiến đổi mới phương pháp giảng dạy và ứng dụng công nghệ thông tin",
        decisionNumber: cstdcsReport.decisionNumber || "Số ... /QĐ-ĐHCN",
        initiativeSummary: cstdcsReport.initiativeSummary || "Sáng kiến đã được áp dụng hiệu quả vào công tác đào tạo và nghiên cứu khoa học của Khoa và Nhà trường.",
        ratingsHistory: finalRatingsHistory,
        titlesHistory: finalTitlesHistory,
        awardsHistory: finalAwardsHistory,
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
      toast.success(DOSSIER_MESSAGES.exportCstdcsSuccess);
    } catch (err) {
      toast.error(getErrorMessage(err, DOSSIER_MESSAGES.exportCstdcsFailed));
    }
  };

  const renderStatusBadge = (status?: string) => {
    switch (status) {
      case "DRAFT":
        return <Badge variant="outline" className="border-slate-200 bg-slate-100 text-xs font-medium text-slate-700">Bản nháp</Badge>;
      case "SUBMITTED":
        return <Badge variant="outline" className="border-amber-200 bg-amber-50 text-xs font-medium text-amber-700">Đã nộp</Badge>;
      case "PARTY_REVIEWED":
        return <Badge variant="outline" className="border-amber-200 bg-amber-50 text-xs font-medium text-amber-700">Chi bộ đã nhận xét</Badge>;
      case "UNIT_REVIEWED":
        return <Badge variant="outline" className="border-amber-200 bg-amber-50 text-xs font-medium text-amber-700">Đơn vị đã đánh giá</Badge>;
      case "FINAL_APPROVED":
        return <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">Trường đã phê duyệt</Badge>;
      case "RETURNED":
        return <Badge variant="outline" className="border-red-200 bg-red-50 text-xs font-medium text-red-600">Bị trả về</Badge>;
      default:
        return <Badge variant="outline" className="text-xs">{status}</Badge>;

    }
  };

  const historyStatusLabel: Record<EvaluationHistoryItem["status"], string> = {
    FINAL_APPROVED: "Trường đã phê duyệt",
    UNIT_REVIEWED: "Đơn vị đã đánh giá",
    SUBMITTED: "Đã nộp",
  };

  const renderCstdcsHistoryTable = (
    table: "ratings" | "titles" | "awards",
    label: string,
    contentHeader: string,
    rows: HistoryRecord[] | undefined
  ) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-semibold text-slate-900">{label}</Label>
        {!isReadOnly && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => addHistoryRow(table)}
            className="h-7 gap-1 border-slate-200 bg-white px-2 text-xs text-slate-700"
          >
            <Plus className="h-4 w-4" /> Thêm dòng
          </Button>
        )}
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <Table className="text-xs">
          <TableHeader>
            <TableRow className="bg-slate-50 hover:bg-slate-50">
              <TableHead className="w-12 text-center text-xs">STT</TableHead>
              <TableHead className="w-36 text-xs">Năm học</TableHead>
              <TableHead className="text-xs">{contentHeader}</TableHead>
              <TableHead className="text-xs">Số QĐ, ngày ký</TableHead>
              {!isReadOnly && <TableHead className="w-12 text-center text-xs">Xóa</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows && rows.length > 0 ? (
              rows.map((row, idx) => (
                <TableRow key={idx}>
                  <TableCell className="text-center text-slate-500">{idx + 1}</TableCell>
                  <TableCell>
                    <Input
                      value={row.year}
                      disabled={isReadOnly}
                      onChange={(e) => updateHistoryRow(table, idx, "year", e.target.value)}
                      placeholder="2024 - 2025"
                      className="h-8 text-xs"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      value={row.content}
                      disabled={isReadOnly}
                      onChange={(e) => updateHistoryRow(table, idx, "content", e.target.value)}
                      className="h-8 text-xs"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      value={row.decision}
                      disabled={isReadOnly}
                      onChange={(e) => updateHistoryRow(table, idx, "decision", e.target.value)}
                      className="h-8 text-xs"
                    />
                  </TableCell>
                  {!isReadOnly && (
                    <TableCell className="text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Xóa dòng"
                        onClick={() => removeHistoryRow(table, idx)}
                        className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={isReadOnly ? 4 : 5} className="py-4 text-center text-xs text-slate-500">
                  Chưa có dữ liệu
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá cá nhân" }, { label: "Kê khai đánh giá" }]}
        title="Kê khai & Tự đánh giá cá nhân"
        badge={
          selectedPeriod ? (
            <>
              <Badge variant="outline" className="border-slate-200 bg-white text-xs font-medium text-slate-700">
                Năm học {selectedPeriod.academicYear}
              </Badge>
              {selectedPeriod.status === "OPEN" ? (
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">
                  Đang mở
                </Badge>
              ) : (
                <Badge variant="outline" className="border-slate-200 bg-slate-100 text-xs font-medium text-slate-600">
                  Đã đóng
                </Badge>
              )}
            </>
          ) : (
            <Badge variant="outline" className="border-slate-200 bg-slate-100 text-xs font-medium text-slate-600">
              Chưa có đợt đang mở
            </Badge>
          )
        }
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/evaluation/workflow")}
            className="gap-1.5 border-slate-200 text-xs text-slate-700 shadow-2xs"
          >
            Xem lộ trình
            <ArrowRight className="h-4 w-4" />
          </Button>
        }
      />

      {selectedPeriod?.personalDeadline && (
        <p className="text-sm text-slate-700">
          Hạn nộp hồ sơ cá nhân: <strong>{formatDeadline(selectedPeriod.personalDeadline)}</strong>
        </p>
      )}

      <Tabs
        value={activeMainTab}
        onValueChange={(v) => setActiveMainTab(v as "current" | "history")}
        className="w-full space-y-4"
      >
        <TabsList className="rounded-xl border border-slate-200 bg-slate-100 p-1">
          <TabsTrigger value="current" className="gap-1.5 rounded-lg text-xs font-semibold">
            <FileText className="h-4 w-4" />
            Đợt hiện tại
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5 rounded-lg text-xs font-semibold">
            <History className="h-4 w-4" />
            Lịch sử các năm
          </TabsTrigger>
        </TabsList>

      {activeMainTab === "history" ? (
        <div className="space-y-6">
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Card className="border border-slate-200 bg-white shadow-2xs">
              <CardContent className="p-4">
                <span className="block text-xs font-medium text-slate-500">Số năm đã đánh giá</span>
                <div className="mt-1 text-2xl font-semibold text-slate-900">{historyRecords.length}</div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-2xs">
              <CardContent className="p-4">
                <span className="block text-xs font-medium text-slate-500">Hoàn thành xuất sắc</span>
                <div className="mt-1 text-2xl font-semibold text-emerald-700">
                  {historyRecords.filter((r) => r.finalRating.toLowerCase().includes("xuất sắc")).length}
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-2xs">
              <CardContent className="p-4">
                <span className="block text-xs font-medium text-slate-500">Chiến sĩ thi đua cơ sở</span>
                <div className="mt-1 text-2xl font-semibold text-slate-900">
                  {historyRecords.filter((r) => r.finalTitle.toLowerCase().includes("cơ sở")).length}
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-2xs">
              <CardContent className="p-4">
                <span className="block text-xs font-medium text-slate-500">Lao động tiên tiến</span>
                <div className="mt-1 text-2xl font-semibold text-slate-900">
                  {historyRecords.filter((r) => r.finalTitle.toLowerCase().includes("tiên tiến")).length}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSyncAllHistoryToCstdcs}
              disabled={historyRecords.length === 0}
              className="h-8 gap-1.5 border-slate-200 text-xs text-slate-700"
              title="Điền lịch sử các năm vào 3 bảng của Báo cáo CSTĐCS"
            >
              <RefreshCw className="h-4 w-4" />
              Đồng bộ sang CSTĐCS
            </Button>

            <Button
              size="sm"
              onClick={() => setIsAddingPastYear(true)}
              className="h-8 gap-1.5 bg-[#21409A] text-xs text-white hover:bg-[#1a337a]"
            >
              <Plus className="h-4 w-4" />
              Thêm năm học
            </Button>
          </div>

          {/* Timeline Cards */}
          {historyRecords.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center shadow-2xs">
              <p className="text-sm text-slate-700">Chưa có dữ liệu đánh giá các năm trước.</p>
              <Button
                size="sm"
                onClick={() => setIsAddingPastYear(true)}
                className="mt-4 h-8 gap-1.5 bg-[#21409A] text-xs text-white hover:bg-[#1a337a]"
              >
                <Plus className="h-4 w-4" />
                Thêm năm học
              </Button>
            </div>
          ) : (
          <div className="space-y-4">
            {historyRecords.map((item, idx) => (
              <div
                key={item.id || idx}
                className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-slate-900">
                      Năm học {item.academicYear}
                    </span>
                    <Badge variant="outline" className="border-slate-200 bg-slate-50 text-xs font-normal">
                      {item.formType}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={
                        item.status === "FINAL_APPROVED"
                          ? "border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-xs font-medium text-amber-700"
                      }
                    >
                      {historyStatusLabel[item.status] ?? item.status}
                    </Badge>
                  </div>
                  {item.decisionNumber && (
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-500">
                      {item.decisionNumber}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 md:grid-cols-4">
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                    <span className="mb-0.5 block text-slate-500">Tự xếp loại</span>
                    <strong className="text-[13px] text-slate-900">{item.selfRating}</strong>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                    <span className="mb-0.5 block text-slate-500">Đơn vị xếp loại</span>
                    <strong className="text-[13px] text-slate-900">{item.unitRating}</strong>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                    <span className="mb-0.5 block text-emerald-700">Trường phê chuẩn</span>
                    <strong className="text-[13px] font-semibold text-emerald-700">{item.finalRating}</strong>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                    <span className="mb-0.5 block text-slate-500">Danh hiệu đạt được</span>
                    <strong className="text-[13px] font-semibold text-slate-900">{item.finalTitle}</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedHistoryDetail(item)}
                    className="h-8 gap-1 border-slate-200 text-xs text-slate-700"
                  >
                    <Eye className="h-4 w-4" />
                    Xem chi tiết
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleExportHistoricalDocx(item)}
                    className="h-8 gap-1 bg-[#21409A] text-xs text-white hover:bg-[#1a337a]"
                  >
                    <FileDown className="h-4 w-4" />
                    Tải Word
                  </Button>
                </div>
              </div>
            ))}
          </div>
          )}

          {/* Modal Xem chi tiết hồ sơ lịch sử */}
          {selectedHistoryDetail && (
            <Dialog open={Boolean(selectedHistoryDetail)} onOpenChange={(open) => !open && setSelectedHistoryDetail(null)}>
              <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="text-base font-semibold text-slate-900">
                    Phiếu đánh giá năm học {selectedHistoryDetail.academicYear}
                  </DialogTitle>
                  <DialogDescription>
                    {selectedHistoryDetail.formType}
                    {selectedHistoryDetail.decisionNumber ? ` - ${selectedHistoryDetail.decisionNumber}` : ""}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2 text-sm text-slate-700">
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div>
                      <span className="block text-xs text-slate-500">Xếp loại chất lượng</span>
                      <strong className="text-sm font-semibold text-emerald-700">{selectedHistoryDetail.finalRating}</strong>
                    </div>
                    <div>
                      <span className="block text-xs text-slate-500">Danh hiệu thi đua</span>
                      <strong className="text-sm font-semibold text-slate-900">{selectedHistoryDetail.finalTitle}</strong>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-slate-900">I. Tiêu chuẩn đánh giá</h4>
                    <div className="space-y-1.5 border-l-2 border-slate-200 pl-3">
                      <div>
                        <strong>Tư tưởng chính trị:</strong> {selectedHistoryDetail.politicalIdeology}
                      </div>
                      <div>
                        <strong>Đạo đức, lối sống:</strong> {selectedHistoryDetail.ethicsLifestyle}
                      </div>
                      <div>
                        <strong>Tác phong, lề lối làm việc:</strong> {selectedHistoryDetail.workStyle}
                      </div>
                      <div>
                        <strong>Ý thức tổ chức kỷ luật:</strong> {selectedHistoryDetail.disciplineSense}
                      </div>
                      <div>
                        <strong>Kết quả thực hiện chức trách, nhiệm vụ:</strong> {selectedHistoryDetail.taskPerformance}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-slate-900">II. Tự nhận xét ưu, khuyết điểm</h4>
                    <div className="space-y-1.5 border-l-2 border-slate-200 pl-3">
                      <div>
                        <strong>Ưu điểm:</strong> {selectedHistoryDetail.strengths}
                      </div>
                      <div>
                        <strong>Tồn tại, hạn chế:</strong> {selectedHistoryDetail.weaknesses}
                      </div>
                      <div>
                        <strong>Phương hướng khắc phục:</strong> {selectedHistoryDetail.remedies}
                      </div>
                    </div>
                  </div>
                </div>

                <DialogFooter className="flex items-center sm:justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedHistoryDetail(null)}
                  >
                    Đóng
                  </Button>
                  <Button
                    size="sm"
                    className="gap-1.5 bg-[#21409A] text-xs text-white hover:bg-[#1a337a]"
                    onClick={() => {
                      if (selectedHistoryDetail) handleExportHistoricalDocx(selectedHistoryDetail);
                    }}
                  >
                    <Download className="h-4 w-4" />
                    Tải Word
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}

          {/* Modal Thêm bản ghi năm học trước */}
          {isAddingPastYear && (
            <Dialog open={isAddingPastYear} onOpenChange={setIsAddingPastYear}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle className="text-base font-semibold text-slate-900">
                    Thêm năm học trước
                  </DialogTitle>
                </DialogHeader>

                <div className="space-y-3 py-2 text-xs">
                  <div>
                    <Label className="mb-1 block text-xs font-semibold text-slate-900">Năm học</Label>
                    <Input
                      value={newPastYear.academicYear}
                      onChange={(e) => setNewPastYear({ ...newPastYear, academicYear: e.target.value })}
                      placeholder="Ví dụ: 2021 - 2022"
                      className="h-8 text-xs"
                    />
                  </div>

                  <div>
                    <Label className="mb-1 block text-xs font-semibold text-slate-900">Kết quả xếp loại</Label>
                    <Select
                      value={newPastYear.finalRating}
                      onValueChange={(val) => setNewPastYear({ ...newPastYear, finalRating: val, selfRating: val })}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Hoàn thành xuất sắc nhiệm vụ">Hoàn thành xuất sắc nhiệm vụ</SelectItem>
                        <SelectItem value="Hoàn thành tốt nhiệm vụ">Hoàn thành tốt nhiệm vụ</SelectItem>
                        <SelectItem value="Hoàn thành nhiệm vụ">Hoàn thành nhiệm vụ</SelectItem>
                        <SelectItem value="Không hoàn thành nhiệm vụ">Không hoàn thành nhiệm vụ</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="mb-1 block text-xs font-semibold text-slate-900">Danh hiệu đạt được</Label>
                    <Select
                      value={newPastYear.finalTitle}
                      onValueChange={(val) => setNewPastYear({ ...newPastYear, finalTitle: val })}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Chiến sĩ thi đua cơ sở">Chiến sĩ thi đua cơ sở</SelectItem>
                        <SelectItem value="Lao động tiên tiến">Lao động tiên tiến</SelectItem>
                        <SelectItem value="Không">Không</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="mb-1 block text-xs font-semibold text-slate-900">Số quyết định</Label>
                    <Input
                      value={newPastYear.decisionNumber}
                      onChange={(e) => setNewPastYear({ ...newPastYear, decisionNumber: e.target.value })}
                      placeholder="QĐ số .../QĐ-ĐHCN ngày ..."
                      className="h-8 text-xs"
                    />
                  </div>

                  <div>
                    <Label className="mb-1 block text-xs font-semibold text-slate-900">Ưu điểm nổi bật</Label>
                    <Textarea
                      value={newPastYear.strengths}
                      onChange={(e) => setNewPastYear({ ...newPastYear, strengths: e.target.value })}
                      rows={2}
                      className="text-xs"
                    />
                  </div>
                </div>

                <DialogFooter>
                  <Button variant="outline" size="sm" onClick={() => setIsAddingPastYear(false)}>
                    Hủy
                  </Button>
                  <Button size="sm" onClick={handleAddNewPastYear} className="bg-[#21409A] text-white hover:bg-[#1a337a]">
                    Lưu
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      ) : loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Đang tải hồ sơ...</div>
      ) : !dossier ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
          Không tìm thấy hồ sơ của đợt đánh giá này.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Completion banner */}
          {dossier.status !== "DRAFT" && dossier.status !== "RETURNED" && (
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-2xs md:flex-row md:items-center">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm font-semibold text-emerald-700">Đã nộp hồ sơ tự đánh giá</strong>
                    {renderStatusBadge(dossier.status)}
                  </div>
                  <p className="mt-1 text-xs text-slate-700">
                    Nộp lúc {new Date(dossier.submittedAt || Date.now()).toLocaleString("vi-VN")}.{" "}
                    {dossier.isPartyMember
                      ? "Hồ sơ đang chờ Bí thư Chi bộ nhận xét Mẫu 03 trước khi chuyển lên Đơn vị."
                      : "Hồ sơ đã chuyển đến Hội đồng cấp Đơn vị (Khoa) để bình xét."}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                <Button
                  size="sm"
                  onClick={handleExportFilledDocx}
                  className="h-8 gap-1.5 bg-[#21409A] text-xs text-white hover:bg-[#1a337a]"
                >
                  <Download className="h-4 w-4" />
                  Tải Mẫu {formType === "MAU_02_NGUOI_LAO_DONG" ? "02" : "01"}
                </Button>
                {registeredTitles.includes("TITLE_CSTDCS") && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExportCstdcsDocx}
                    className="h-8 gap-1.5 border-slate-200 bg-white text-xs text-slate-700"
                  >
                    <Download className="h-4 w-4" />
                    Tải Mẫu 06
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Overdue Banner */}
          {isPersonalDeadlinePassed && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-600 shadow-2xs">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <strong className="block text-sm font-semibold">Đã quá hạn nộp hồ sơ</strong>
                <p className="mt-0.5 text-sm">
                  Hạn nộp đã kết thúc lúc {formatDeadline(selectedPeriod?.personalDeadline)}, chức năng nộp hồ sơ đã bị khóa.
                </p>
              </div>
            </div>
          )}

          {/* Returned Banner */}
          {dossier.status === "RETURNED" && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-600 shadow-2xs">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <strong className="block text-sm font-semibold">Hồ sơ bị trả về</strong>
                <p className="mt-0.5 text-sm">{dossier.returnReason || "Vui lòng xem lại nội dung tự đánh giá và nộp lại."}</p>
              </div>
            </div>
          )}

          {!isPersonalDeadlinePassed && isReadOnly && dossier.status !== "DRAFT" && dossier.status !== "RETURNED" && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <Info className="h-5 w-5 shrink-0 text-[#21409A]" />
              <span>
                Hồ sơ ở trạng thái {renderStatusBadge(dossier.status)} và đã khóa chỉnh sửa.
              </span>
            </div>
          )}

          {/* Dev test toolbar */}
          <div className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-slate-500" />
                <h4 className="text-sm font-semibold text-slate-900">Công cụ kiểm thử</h4>
              </div>

              {dossier.status !== "DRAFT" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleResetMyEvaluationDraft}
                  className="h-8 gap-1.5 self-end border-amber-200 bg-amber-50 text-xs text-amber-700 hover:bg-amber-100 sm:self-auto"
                  title="Đưa hồ sơ về trạng thái nháp để chỉnh sửa và nộp lại"
                >
                  <Unlock className="h-4 w-4" />
                  Mở khóa về nháp
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleFillNormalLecturerSample}
                className="h-8 gap-1.5 border-slate-200 bg-white text-xs text-slate-700"
              >
                <ClipboardList className="h-4 w-4" />
                Mẫu Giảng viên
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleFillPartyMemberCstdcsSample}
                className="h-8 gap-1.5 border-slate-200 bg-white text-xs text-slate-700"
              >
                <ClipboardList className="h-4 w-4" />
                Mẫu Đảng viên CSTĐCS
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleFillManagerSample}
                className="h-8 gap-1.5 border-slate-200 bg-white text-xs text-slate-700"
              >
                <ClipboardList className="h-4 w-4" />
                Mẫu Cán bộ quản lý
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleSeedDepartmentData}
                className="h-8 gap-1.5 border-slate-200 bg-white text-xs text-slate-700 sm:ml-auto"
                title="Tạo và nộp hồ sơ cho 10 viên chức Khoa CNTT để kiểm thử các bước sau"
              >
                <Users className="h-4 w-4" />
                Tạo dữ liệu Khoa
              </Button>
            </div>
          </div>

          {/* Administrative Info Card */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold text-slate-900">Thông tin hành chính</CardTitle>
                <div>{renderStatusBadge(dossier.status)}</div>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 pt-4 text-sm md:grid-cols-3">
              <div>
                <span className="block text-xs text-slate-500">Họ và tên</span>
                <strong className="font-semibold text-slate-900">{dossier.fullName}</strong>
              </div>
              <div>
                <span className="block text-xs text-slate-500">Mã viên chức</span>
                <strong className="font-mono text-[#21409A]">{dossier.personalId}</strong>
              </div>
              <div>
                <span className="block text-xs text-slate-500">Đơn vị</span>
                <strong className="font-semibold text-slate-900">{dossier.departmentName || "—"}</strong>
              </div>
              <div>
                <span className="block text-xs text-slate-500">Phân loại đối tượng</span>
                <div className="mt-1 flex gap-2">
                  <Badge variant="outline" className="border-slate-200 bg-slate-50 text-xs font-medium text-slate-700">
                    {dossier.isManager ? "Cán bộ quản lý" : "Viên chức thường"}
                  </Badge>
                  <Badge variant="outline" className="border-slate-200 bg-slate-50 text-xs font-medium text-slate-700">
                    {dossier.isPartyMember ? "Đảng viên" : "Chưa vào Đảng"}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="mb-1 block text-xs text-slate-500">Biểu mẫu áp dụng</span>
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
                  <strong className="font-semibold text-slate-900">
                    {formType === "MAU_02_NGUOI_LAO_DONG" || formType === "MAU_06_NGUOI_LAO_DONG"
                      ? "Mẫu 02 (Dành cho Người lao động)"
                      : "Mẫu 01 (Dành cho Viên chức)"}
                  </strong>
                )}
              </div>
              <div>
                <span className="block text-xs text-slate-500">Thời gian nộp</span>
                <span className="text-slate-700">
                  {dossier.submittedAt ? new Date(dossier.submittedAt).toLocaleString("vi-VN") : "Chưa nộp"}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* SECTION I (Mẫu 01 / Mẫu 02) */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="text-base font-semibold text-slate-900">
                I. Kết quả tự đánh giá
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div>
                <Label htmlFor="politicalIdeology" className="mb-1 block text-sm font-semibold text-slate-700">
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
                <Label htmlFor="ethicsLifestyle" className="mb-1 block text-sm font-semibold text-slate-700">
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
                <Label htmlFor="workStyle" className="mb-1 block text-sm font-semibold text-slate-700">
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
                <Label htmlFor="disciplineSense" className="mb-1 block text-sm font-semibold text-slate-700">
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
                <Label htmlFor="taskPerformance" className="mb-1 block text-sm font-semibold text-slate-700">
                  5. Kết quả thực hiện chức trách, nhiệm vụ được giao:
                </Label>
                <span className="mb-1 block text-xs text-slate-500">
                  Nêu rõ nội dung công việc, tỉ lệ hoàn thành, chất lượng và tiến độ.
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
                <Label htmlFor="serviceAttitude" className="mb-1 block text-sm font-semibold text-slate-700">
                  6. Thái độ phục vụ phụ huynh, người học, khách đến liên hệ và các bên liên quan:
                </Label>
                <span className="mb-1 block text-xs text-slate-500">
                  Chỉ áp dụng cho vị trí trực tiếp tiếp xúc, giải quyết công việc với các đối tượng trên.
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
                <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-sm font-semibold text-slate-900">
                    Phần dành riêng cho viên chức quản lý
                  </div>

                  <div>
                    <Label htmlFor="unitOperationResult" className="mb-1 block text-sm font-semibold text-slate-700">
                      7. Kết quả hoạt động của cơ quan, tổ chức, đơn vị được giao quản lý, phụ trách:
                    </Label>
                    <Textarea
                      id="unitOperationResult"
                      rows={2}
                      disabled={isReadOnly}
                      value={unitOperationResult}
                      onChange={(e) => setUnitOperationResult(e.target.value)}
                      placeholder="Mức độ hoàn thành kế hoạch năm của bộ môn/khoa/phòng ban..."
                      className="bg-white"
                    />
                  </div>

                  <div>
                    <Label htmlFor="leadershipCapacity" className="mb-1 block text-sm font-semibold text-slate-700">
                      8. Năng lực lãnh đạo, quản lý:
                    </Label>
                    <Textarea
                      id="leadershipCapacity"
                      rows={2}
                      disabled={isReadOnly}
                      value={leadershipCapacity}
                      onChange={(e) => setLeadershipCapacity(e.target.value)}
                      placeholder="Khả năng tổ chức, điều hành, đổi mới phương thức làm việc..."
                      className="bg-white"
                    />
                  </div>

                  <div>
                    <Label htmlFor="solidarityCapacity" className="mb-1 block text-sm font-semibold text-slate-700">
                      9. Năng lực tập hợp, đoàn kết:
                    </Label>
                    <Textarea
                      id="solidarityCapacity"
                      rows={2}
                      disabled={isReadOnly}
                      value={solidarityCapacity}
                      onChange={(e) => setSolidarityCapacity(e.target.value)}
                      placeholder="Xây dựng nội bộ đoàn kết, giải quyết xung đột, phát huy sức mạnh tập thể..."
                      className="bg-white"
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* SECTION II: TỰ NHẬN XÉT, XẾP LOẠI CHẤT LƯỢNG */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="text-base font-semibold text-slate-900">
                II. Tự nhận xét, xếp loại chất lượng
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-4">
              {/* Tự nhận xét ưu, khuyết điểm */}
              <div className="space-y-4">
                <h4 className="border-b border-slate-200 pb-1 text-sm font-semibold text-slate-900">
                  Tự nhận xét ưu, khuyết điểm
                </h4>
                <div>
                  <Label htmlFor="strengths" className="mb-1 block text-sm font-semibold text-slate-700">
                    Ưu điểm <span className="text-red-600">*</span>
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
                  <Label htmlFor="weaknesses" className="mb-1 block text-sm font-semibold text-slate-700">
                    Tồn tại, hạn chế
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
                  <Label htmlFor="remedies" className="mb-1 block text-sm font-semibold text-slate-700">
                    Phương hướng khắc phục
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

              {/* Tự xếp loại chất lượng */}
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Tự xếp loại chất lượng
                  </h4>
                  {dossier.hasActiveDiscipline && (
                    <Badge variant="outline" className="border-red-200 bg-red-50 text-xs font-medium text-red-600">
                      Có kỷ luật trong kỳ
                    </Badge>
                  )}
                </div>

                {dossier.hasActiveDiscipline && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600 shadow-2xs">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      {dossier.activeDisciplineReason || "Cá nhân có quyết định kỷ luật trong năm học."} Không thể tự xếp loại Hoàn thành xuất sắc nhiệm vụ.
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    { value: "HOAN_THANH_XUAT_SAC_NHIEM_VU", label: "Hoàn thành xuất sắc nhiệm vụ", desc: "Đạt trọn vẹn các tiêu chí & có đổi mới sáng tạo" },
                    { value: "HOAN_THANH_TOT_NHIEM_VU", label: "Hoàn thành tốt nhiệm vụ", desc: "Hoàn thành tốt mọi nhiệm vụ được giao" },
                    { value: "HOAN_THANH_NHIEM_VU", label: "Hoàn thành nhiệm vụ", desc: "Đáp ứng định mức nhiệm vụ cơ bản" },
                    { value: "KHONG_HOAN_THANH_NHIEM_VU", label: "Không hoàn thành nhiệm vụ", desc: "Có tiêu chí không đạt hoặc bị kỷ luật" },
                  ].map((item) => {
                    const isOptionDisabled = isReadOnly || (item.value === "HOAN_THANH_XUAT_SAC_NHIEM_VU" && Boolean(dossier.hasActiveDiscipline));
                    return (
                      <div
                        key={item.value}
                        onClick={() => !isOptionDisabled && handleRatingSelect(item.value as AnnualEvaluationRating)}
                        className={`flex flex-col rounded-xl border p-3.5 transition-colors ${
                          selfRating === item.value
                            ? "border-[#21409A] bg-slate-50 ring-1 ring-[#21409A]/40 shadow-xs"
                            : "border-slate-200 hover:bg-slate-50"
                        } ${isOptionDisabled ? "cursor-not-allowed bg-slate-100 opacity-50" : "cursor-pointer"}`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="selfRating"
                            value={item.value}
                            checked={selfRating === item.value}
                            disabled={isOptionDisabled}
                            onChange={() => handleRatingSelect(item.value as AnnualEvaluationRating)}
                            className="h-4 w-4 cursor-pointer accent-[#21409A]"
                          />
                          <span className="text-sm font-semibold text-slate-900">{item.label}</span>
                          {item.value === "HOAN_THANH_XUAT_SAC_NHIEM_VU" && dossier.hasActiveDiscipline && (
                            <Badge variant="outline" className="ml-auto border-red-200 text-xs text-red-600">
                              Đã khóa
                            </Badge>
                          )}
                        </div>
                        <span className="ml-6 mt-1 text-xs text-slate-500">{item.desc}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Đăng ký danh hiệu thi đua */}
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Đăng ký danh hiệu thi đua
                  </h4>
                  {dossier.workingMonths !== undefined && (
                    <span className="text-xs font-medium text-slate-500">
                      Thời gian công tác: <strong className="text-slate-900">{dossier.workingMonths} tháng</strong>
                    </span>
                  )}
                </div>

                {/* Quy định điều kiện đăng ký danh hiệu */}
                {isGeneralIneligible ? (
                  <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-600 shadow-2xs">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                    <div className="space-y-1">
                      <strong className="block text-sm font-semibold">
                        Không đủ điều kiện đăng ký danh hiệu thi đua
                      </strong>
                      <p className="leading-relaxed text-slate-700">
                        {generalIneligibleReason} Chỉ kê khai tự xếp loại mức độ hoàn thành nhiệm vụ.
                      </p>
                      {dossier.workingMonths !== undefined && (
                        <div className="flex flex-wrap gap-2 pt-1 text-xs font-medium">
                          <span className="rounded bg-red-100 px-2 py-0.5 text-red-600">Thời gian công tác: {dossier.workingMonths}/11 tháng</span>
                          {dossier.countMonthsA !== undefined && (
                            <span className="rounded bg-red-100 px-2 py-0.5 text-red-600">Tháng A: {dossier.countMonthsA}/11</span>
                          )}
                          {dossier.countMonthsB !== undefined && dossier.countMonthsB > 0 && (
                            <span className="rounded bg-red-100 px-2 py-0.5 text-red-600">Tháng B: {dossier.countMonthsB}</span>
                          )}
                          {dossier.countMonthsC !== undefined && dossier.countMonthsC > 0 && (
                            <span className="rounded bg-red-100 px-2 py-0.5 text-red-600">Tháng C: {dossier.countMonthsC}</span>
                          )}
                          {dossier.countMonthsD !== undefined && dossier.countMonthsD > 0 && (
                            <span className="rounded bg-red-100 px-2 py-0.5 text-red-600">Tháng D: {dossier.countMonthsD}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : isRatingBelowGood ? (
                  <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700 shadow-2xs">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <p className="leading-relaxed">
                      Cần tự xếp loại từ <strong>Hoàn thành tốt nhiệm vụ</strong> trở lên để đăng ký LĐTT, và <strong>Hoàn thành xuất sắc nhiệm vụ</strong> để đăng ký CSTĐCS.
                    </p>
                  </div>
                ) : isRatingGoodOnly ? (
                  <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 shadow-2xs">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#21409A]" />
                    <p className="leading-relaxed">
                      Mức <strong>Hoàn thành tốt nhiệm vụ</strong> chỉ được đăng ký LĐTT; CSTĐCS yêu cầu <strong>Hoàn thành xuất sắc nhiệm vụ</strong>.
                    </p>
                  </div>
                ) : (
                  <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 shadow-2xs">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <p className="leading-relaxed">Đủ điều kiện đăng ký LĐTT hoặc CSTĐCS.</p>
                  </div>
                )}

                {/* 3 Radio options */}
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {/* Option 1: Không đăng ký */}
                    <div
                      onClick={() => !isReadOnly && handleTitleOptionChange("NONE")}
                      className={`flex cursor-pointer flex-col rounded-xl border p-3.5 transition-colors ${
                        selectedTitleOption === "NONE"
                          ? "border-slate-500 bg-slate-50 ring-1 ring-slate-400"
                          : "border-slate-200 hover:bg-slate-50"
                      } ${isReadOnly ? "cursor-not-allowed opacity-80" : ""}`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="titleOption"
                          value="NONE"
                          checked={selectedTitleOption === "NONE"}
                          disabled={isReadOnly}
                          onChange={() => handleTitleOptionChange("NONE")}
                          className="h-4 w-4 cursor-pointer accent-[#21409A]"
                        />
                        <span className="text-xs font-semibold text-slate-900">Không đăng ký</span>
                      </div>
                      <span className="ml-6 mt-1 text-[11px] text-slate-500">Chỉ xét xếp loại mức độ hoàn thành nhiệm vụ</span>
                    </div>

                    {/* Option 2: Lao động tiên tiến */}
                    <div
                      title={!canSelectLdtt ? ldttDisabledReason || undefined : undefined}
                      onClick={() => {
                        if (isReadOnly) return;
                        if (!canSelectLdtt) {
                          toast.warning(DOSSIER_MESSAGES.ldttIneligible);
                          return;
                        }
                        handleTitleOptionChange("TITLE_LDTT_CN");
                      }}
                      className={`flex flex-col rounded-xl border p-3.5 transition-colors ${
                        selectedTitleOption === "TITLE_LDTT_CN"
                          ? "border-[#21409A] bg-slate-50 ring-1 ring-[#21409A]/40 shadow-xs"
                          : "border-slate-200 hover:bg-slate-50"
                      } ${
                        !canSelectLdtt
                          ? "cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-60"
                          : "cursor-pointer"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="titleOption"
                          value="TITLE_LDTT_CN"
                          checked={selectedTitleOption === "TITLE_LDTT_CN"}
                          disabled={!canSelectLdtt || isReadOnly}
                          onChange={() => canSelectLdtt && handleTitleOptionChange("TITLE_LDTT_CN")}
                          className="h-4 w-4 accent-[#21409A]"
                        />
                        <Award className={`h-4 w-4 ${canSelectLdtt ? "text-[#21409A]" : "text-slate-400"}`} />
                        <span className={`text-xs font-semibold ${canSelectLdtt ? "text-slate-900" : "text-slate-500"}`}>
                          Lao động tiên tiến (LĐTT)
                        </span>
                        {!canSelectLdtt && (
                          <Badge variant="outline" className="ml-auto border-slate-300 text-xs text-slate-500">
                            Đã khóa
                          </Badge>
                        )}
                      </div>
                      <span className="ml-6 mt-1 text-[11px] text-slate-500">
                        {canSelectLdtt
                          ? "Đạt loại Hoàn thành tốt trở lên & đủ tháng công tác"
                          : "Yêu cầu xếp loại Hoàn thành tốt trở lên & hồ sơ đạt chuẩn"}
                      </span>
                    </div>

                    {/* Option 3: Chiến sĩ thi đua cơ sở */}
                    <div
                      title={!canSelectCstdcs ? cstdcsDisabledReason || undefined : undefined}
                      onClick={() => {
                        if (isReadOnly) return;
                        if (!canSelectCstdcs) {
                          toast.warning(DOSSIER_MESSAGES.cstdcsIneligible);
                          return;
                        }
                        handleTitleOptionChange("TITLE_CSTDCS");
                      }}
                      className={`flex flex-col rounded-xl border p-3.5 transition-colors ${
                        selectedTitleOption === "TITLE_CSTDCS"
                          ? "border-[#21409A] bg-slate-50 ring-1 ring-[#21409A]/40 shadow-xs"
                          : "border-slate-200 hover:bg-slate-50"
                      } ${
                        !canSelectCstdcs
                          ? "cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-60"
                          : "cursor-pointer"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="titleOption"
                          value="TITLE_CSTDCS"
                          checked={selectedTitleOption === "TITLE_CSTDCS"}
                          disabled={!canSelectCstdcs || isReadOnly}
                          onChange={() => canSelectCstdcs && handleTitleOptionChange("TITLE_CSTDCS")}
                          className="h-4 w-4 accent-[#21409A]"
                        />
                        <Award className={`h-4 w-4 ${canSelectCstdcs ? "text-[#21409A]" : "text-slate-400"}`} />
                        <span className={`text-xs font-semibold ${canSelectCstdcs ? "text-slate-900" : "text-slate-500"}`}>
                          Chiến sĩ thi đua cơ sở (CSTĐCS)
                        </span>
                        {!canSelectCstdcs && (
                          <Badge
                            variant="outline"
                            className={`ml-auto text-xs ${
                              isRatingGoodOnly
                                ? "border-amber-200 bg-amber-50 text-amber-700"
                                : "border-slate-300 text-slate-500"
                            }`}
                          >
                            {isRatingGoodOnly ? "Cần HT Xuất sắc" : "Đã khóa"}
                          </Badge>
                        )}
                      </div>
                      <span className="ml-6 mt-1 text-[11px] text-slate-500">
                        {canSelectCstdcs
                          ? "Yêu cầu có sáng kiến & không quá 15% trần đơn vị"
                          : isRatingGoodOnly
                          ? "Chỉ mở khi tự xếp loại Hoàn thành xuất sắc nhiệm vụ"
                          : "Yêu cầu tự xếp loại Hoàn thành xuất sắc & hồ sơ đạt chuẩn"}
                      </span>
                    </div>
                  </div>

                    {/* Warning Box Under Option */}
                    {selectedTitleOption === "TITLE_CSTDCS" &&
                      eligibility &&
                      (!eligibility.snapshot?.hasApprovedInnovation || !eligibility.cstdcsResult?.eligible) && (
                        <div className="flex max-w-xl items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700 shadow-2xs">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          <div>
                            Bạn chưa có sáng kiến được công nhận trong năm học này; Hội đồng đơn vị có thể bác bỏ đề xuất CSTĐCS.
                          </div>
                        </div>
                      )}

                    {/* Form Báo cáo CSTĐCS (Mẫu 06) */}
                    {selectedTitleOption === "TITLE_CSTDCS" && (
                      <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 shadow-2xs">
                        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center">
                          <div className="text-sm font-semibold text-slate-900">
                            Báo cáo thành tích CSTĐCS (Mẫu 06)
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleExportCstdcsDocx}
                            className="h-8 shrink-0 gap-1.5 border-slate-200 bg-white text-xs text-slate-700"
                          >
                            <Download className="h-4 w-4" />
                            Xuất Mẫu 06
                          </Button>
                        </div>

                        {/* Sơ yếu lý lịch ứng viên CSTĐCS */}
                        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5">
                          <div className="border-b border-slate-200 pb-1.5 text-xs font-semibold text-slate-900">
                            Sơ yếu lý lịch
                          </div>
                          <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-4">
                            <div>
                              <Label className="text-xs font-medium text-slate-600">Ngày sinh</Label>
                              <Input
                                value={cstdcsReport.birthDate || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, birthDate: e.target.value })}
                                placeholder="dd/mm/yyyy"
                                disabled={isReadOnly}
                                className="mt-1 h-8 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <Label className="text-xs font-medium text-slate-600">Giới tính</Label>
                              <Input
                                value={cstdcsReport.gender || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, gender: e.target.value })}
                                placeholder="Nam / Nữ"
                                disabled={isReadOnly}
                                className="mt-1 h-8 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <Label className="text-xs font-medium text-slate-600">Dân tộc</Label>
                              <Input
                                value={cstdcsReport.ethnicity || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, ethnicity: e.target.value })}
                                placeholder="Kinh"
                                disabled={isReadOnly}
                                className="mt-1 h-8 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <Label className="text-xs font-medium text-slate-600">Chức vụ hiện nay</Label>
                              <Input
                                value={cstdcsReport.position || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, position: e.target.value })}
                                placeholder="Giảng viên"
                                disabled={isReadOnly}
                                className="mt-1 h-8 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <Label className="text-xs font-medium text-slate-600">Quê quán</Label>
                              <Input
                                value={cstdcsReport.homeTown || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, homeTown: e.target.value })}
                                placeholder="Xã/Huyện/Tỉnh..."
                                disabled={isReadOnly}
                                className="mt-1 h-8 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <Label className="text-xs font-medium text-slate-600">Nơi ở hiện nay</Label>
                              <Input
                                value={cstdcsReport.residence || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, residence: e.target.value })}
                                placeholder="Địa chỉ hiện tại..."
                                disabled={isReadOnly}
                                className="mt-1 h-8 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <Label className="text-xs font-medium text-slate-600">Trình độ chuyên môn</Label>
                              <Input
                                value={cstdcsReport.educationLevel || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, educationLevel: e.target.value })}
                                placeholder="Đại học chính quy"
                                disabled={isReadOnly}
                                className="mt-1 h-8 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <Label className="text-xs font-medium text-slate-600">Học vị / Học hàm</Label>
                              <Input
                                value={cstdcsReport.degree || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, degree: e.target.value })}
                                placeholder="Thạc sĩ / Tiến sĩ..."
                                disabled={isReadOnly}
                                className="mt-1 h-8 bg-white text-xs"
                              />
                            </div>
                          </div>
                        </div>

                        {/* I. Quyền hạn, nhiệm vụ được giao */}
                        <div className="space-y-1">
                          <Label className="text-xs font-semibold text-slate-900">
                            I. Quyền hạn, nhiệm vụ được giao trong năm học
                          </Label>
                          <Textarea
                            rows={2}
                            value={cstdcsReport.duties}
                            onChange={(e) => setCstdcsReport({ ...cstdcsReport, duties: e.target.value })}
                            placeholder="Ghi rõ khối lượng giảng dạy, NCKH, hướng dẫn tốt nghiệp và nhiệm vụ được phân công..."
                            disabled={isReadOnly}
                            className="bg-white text-xs"
                          />
                        </div>

                        {/* II. Kết quả đạt được */}
                        <div className="space-y-1">
                          <Label className="text-xs font-semibold text-slate-900">
                            II. Thành tích đạt được của cá nhân
                          </Label>
                          <Textarea
                            rows={2}
                            value={cstdcsReport.results}
                            onChange={(e) => setCstdcsReport({ ...cstdcsReport, results: e.target.value })}
                            placeholder="Khối lượng hoàn thành nhiệm vụ, năng suất, chất lượng, hiệu quả giảng dạy và công tác..."
                            disabled={isReadOnly}
                            className="bg-white text-xs"
                          />
                        </div>

                        {/* III. Sáng kiến, giải pháp */}
                        <div className="space-y-3 border-t border-slate-200 pt-3">
                          <span className="block text-xs font-semibold text-slate-900">
                            III. Sáng kiến, đề tài nghiên cứu khoa học được công nhận
                          </span>
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            <div>
                              <Label className="text-xs font-medium text-slate-700">Tên sáng kiến / Đề tài</Label>
                              <Input
                                value={cstdcsReport.initiativeName}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, initiativeName: e.target.value })}
                                placeholder="Ví dụ: Đổi mới phương pháp giảng dạy..."
                                disabled={isReadOnly}
                                className="mt-1 h-8 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <Label className="text-xs font-medium text-slate-700">Số quyết định công nhận</Label>
                              <Input
                                value={cstdcsReport.decisionNumber}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, decisionNumber: e.target.value })}
                                placeholder="Ví dụ: Số 123/QĐ-ĐHCN ngày 15/05/2025"
                                disabled={isReadOnly}
                                className="mt-1 h-8 bg-white text-xs"
                              />
                            </div>
                          </div>
                          <div>
                            <Label className="text-xs font-medium text-slate-700">Tóm tắt hiệu quả áp dụng</Label>
                            <Textarea
                              rows={2}
                              value={cstdcsReport.initiativeSummary}
                              onChange={(e) => setCstdcsReport({ ...cstdcsReport, initiativeSummary: e.target.value })}
                              placeholder="Nêu rõ giá trị làm lợi, phạm vi ảnh hưởng và hiệu quả đào tạo..."
                              disabled={isReadOnly}
                              className="mt-1 bg-white text-xs"
                            />
                          </div>
                        </div>

                        {/* 3 bảng lịch sử trong Mẫu 06 */}
                        <div className="space-y-4 border-t border-slate-200 pt-3">
                          {renderCstdcsHistoryTable(
                            "ratings",
                            "Kết quả đánh giá, xếp loại qua các năm",
                            "Mức xếp loại chất lượng",
                            cstdcsReport.ratingsHistory
                          )}
                          {renderCstdcsHistoryTable(
                            "titles",
                            "Danh hiệu thi đua qua các năm",
                            "Danh hiệu thi đua đạt được",
                            cstdcsReport.titlesHistory
                          )}
                          {renderCstdcsHistoryTable(
                            "awards",
                            "Hình thức khen thưởng qua các năm",
                            "Hình thức khen thưởng",
                            cstdcsReport.awardsHistory
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
            </CardContent>
          </Card>

          {/* Party Cell Review Result (If Applicable) */}
          {dossier.partyCellReview && (
            <Card className="border border-slate-200 shadow-xs">
              <CardHeader className="border-b border-slate-200 pb-3">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Nhận xét của Chi bộ
                </CardTitle>
                <CardDescription>
                  {dossier.partyCellReview.reviewerName || "Bí thư Chi bộ"} ·{" "}
                  {new Date(dossier.partyCellReview.reviewedAt).toLocaleString("vi-VN")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-sm">
                <div>
                  <span className="block text-xs font-semibold text-slate-500">Tư tưởng chính trị, đạo đức, lối sống</span>
                  <p className="text-slate-700">{dossier.partyCellReview.politicalMoralAssessment}</p>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-slate-500">Năng lực lãnh đạo, quản lý</span>
                  <p className="text-slate-700">{dossier.partyCellReview.leadershipAssessment}</p>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-slate-500">Mức xếp loại đề xuất</span>
                  <strong className="font-semibold text-slate-900">{dossier.partyCellReview.suggestedRating}</strong>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Chữ ký cá nhân xác nhận */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Chữ ký cá nhân
                </CardTitle>
                {!isReadOnly && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setOpenSigModal(true)}
                    className="h-8 gap-1 border-slate-200 text-xs text-slate-700"
                  >
                    <Pen className="h-4 w-4" />
                    {signatureUrl ? "Đổi chữ ký" : "Ký tên"}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              {signatureUrl ? (
                <div className="flex items-center gap-4">
                  <div className="flex max-h-20 items-center justify-center rounded-lg border border-slate-200 bg-white p-2 shadow-2xs">
                    <img src={signatureUrl} alt="Chữ ký cá nhân" className="max-h-16 object-contain" />
                  </div>
                  <div className="space-y-0.5 text-xs text-slate-700">
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Đã ký
                    </div>
                    <p className="text-slate-500">
                      Người ký: <strong>{dossier.fullName}</strong> ({dossier.personalId})
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
                  <span>Chưa có chữ ký. Cần ký tên trước khi nộp hồ sơ.</span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setOpenSigModal(true)}
                    className="h-8 bg-[#21409A] text-xs text-white hover:bg-[#1a347d]"
                  >
                    Ký ngay
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Lưu ý cho Đảng viên */}
          {dossier.isPartyMember && (
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 shadow-2xs">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#21409A]" />
              <p>
                Là Đảng viên, sau khi nộp hồ sơ sẽ được chuyển đến <strong>Bí thư Chi bộ</strong> nhận xét trên <strong>Mẫu 03</strong> trước khi lên cấp Đơn vị.
              </p>
            </div>
          )}

          {/* Document Export Buttons */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row">
            <span className="text-sm font-semibold text-slate-900">Xuất hồ sơ Word</span>
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 border-slate-200 text-xs text-slate-700">
                <a
                  href={
                    formType === "MAU_02_NGUOI_LAO_DONG"
                      ? "/templates/02.MauNguoiLaodong.docx"
                      : "/templates/01.MauVienChuc.docx"
                  }
                  download
                >
                  <Download className="h-4 w-4" />
                  Tải mẫu trống
                </a>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleExportFilledDocx}
                className="h-8 gap-1.5 bg-[#21409A] text-xs text-white hover:bg-[#1a337a]"
              >
                <FileDown className="h-4 w-4" />
                Xuất Mẫu {formType === "MAU_02_NGUOI_LAO_DONG" ? "02" : "01"}
              </Button>
            </div>
          </div>

          {/* Action Buttons */}
          {!isReadOnly && (
            <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
              <Button
                variant="outline"
                disabled={saving}
                onClick={handleSaveDraft}
                className="gap-1.5"
              >
                <Save className="h-4 w-4" />
                Lưu bản nháp
              </Button>
              <Button
                disabled={saving}
                onClick={handleSubmit}
                className="gap-1.5 bg-[#21409A] font-semibold text-white shadow-xs hover:bg-[#1a347d]"
              >
                <Send className="h-4 w-4" />
                Ký và nộp
              </Button>
            </div>
          )}

          <SignatureCaptureModal
            open={openSigModal}
            onOpenChange={setOpenSigModal}
            initialSignatureUrl={signatureUrl || undefined}
            onConfirm={(newSig) => {
              setSignatureUrl(newSig);
              toast.success(DOSSIER_MESSAGES.signatureSaved);
            }}
          />
        </div>
      )}
      </Tabs>

      {confirmDialog}
    </div>
  );
}
