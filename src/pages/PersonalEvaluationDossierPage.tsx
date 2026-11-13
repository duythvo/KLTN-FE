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
  Layers,
  ArrowRight,
  FileSignature,
  Pen,
  Plus,
  Trash2,
  History,
  Eye,
  FileDown,
  Calendar,
  Sparkles,
  Zap,
  Unlock,
  Users,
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

const DEFAULT_HISTORY_RECORDS: EvaluationHistoryItem[] = [
  {
    id: "hist-2025-2026",
    academicYear: "2025 - 2026",
    formType: "Mẫu 01 (Viên chức)",
    selfRating: "Hoàn thành xuất sắc nhiệm vụ",
    partyRating: "Hoàn thành xuất sắc nhiệm vụ",
    unitRating: "Hoàn thành xuất sắc nhiệm vụ",
    finalRating: "Hoàn thành xuất sắc nhiệm vụ",
    registeredTitle: "Chiến sĩ thi đua cơ sở (CSTĐCS)",
    finalTitle: "Chiến sĩ thi đua cơ sở",
    decisionNumber: "QĐ số 1045/QĐ-ĐHCN ngày 18/07/2026",
    status: "FINAL_APPROVED",
    submittedAt: "2026-06-15T09:30:00Z",
    politicalIdeology: "Chấp hành tuyệt đối đường lối, chủ trương chính sách của Đảng và pháp luật của Nhà nước.",
    ethicsLifestyle: "Giữ gìn phẩm chất đạo đức nhà giáo trong sáng, mẫu mực, lối sống giản dị, lành mạnh.",
    workStyle: "Tác phong làm việc khoa học, đúng giờ, tôn trọng sinh viên và đồng nghiệp.",
    disciplineSense: "Chấp hành nghiêm kỷ luật lao động và nội quy quy chế của Trường ĐH Công nghiệp TP.HCM.",
    taskPerformance: "Hoàn thành 120% định mức giờ chuẩn giảng dạy và có 02 bài báo quốc tế uy tín (Scopus/WoS).",
    strengths: "Năng nổ, nhiệt tình, có tinh thần trách nhiệm cao trong công tác chuyên môn và hướng dẫn NCKH cho sinh viên.",
    weaknesses: "Đôi lúc còn tập trung quá nhiều vào nghiên cứu mà chưa dành đủ thời gian tham gia các hoạt động ngoại khóa.",
    remedies: "Cân đối và bố trí thời gian khoa học hơn giữa giảng dạy, NCKH và sinh hoạt đoàn thể.",
  },
  {
    id: "hist-2024-2025",
    academicYear: "2024 - 2025",
    formType: "Mẫu 01 (Viên chức)",
    selfRating: "Hoàn thành tốt nhiệm vụ",
    partyRating: "Hoàn thành tốt nhiệm vụ",
    unitRating: "Hoàn thành tốt nhiệm vụ",
    finalRating: "Hoàn thành tốt nhiệm vụ",
    registeredTitle: "Lao động tiên tiến (LĐTT)",
    finalTitle: "Lao động tiên tiến",
    decisionNumber: "QĐ số 892/QĐ-ĐHCN ngày 15/07/2025",
    status: "FINAL_APPROVED",
    submittedAt: "2025-06-14T10:15:00Z",
    politicalIdeology: "Lập trường tư tưởng vững vàng, an tâm công tác.",
    ethicsLifestyle: "Trung thực, đoàn kết, gương mẫu trong lối sống và công tác.",
    workStyle: "Có tinh thần trách nhiệm, tích cực đổi mới phương pháp giảng dạy kết hợp công nghệ số.",
    disciplineSense: "Thực hiện tốt quy chế chuyên môn, giờ giấc giảng dạy nghiêm túc.",
    taskPerformance: "Hoàn thành đầy đủ khối lượng giảng dạy và 01 đề tài NCKH cấp cơ sở nghiệm thu đúng hạn.",
    strengths: "Có chuyên môn vững vàng, nhiệt tình giúp đỡ các đồng nghiệp trẻ trong bộ môn.",
    weaknesses: "Khả năng ứng dụng các công cụ AI trong soạn giảng còn hạn chế ở học kỳ đầu.",
    remedies: "Tham gia các khóa đào tạo tập huấn về chuyển đổi số và ứng dụng CNTT của Nhà trường.",
  },
  {
    id: "hist-2023-2024",
    academicYear: "2023 - 2024",
    formType: "Mẫu 01 (Viên chức)",
    selfRating: "Hoàn thành tốt nhiệm vụ",
    partyRating: "Hoàn thành tốt nhiệm vụ",
    unitRating: "Hoàn thành tốt nhiệm vụ",
    finalRating: "Hoàn thành tốt nhiệm vụ",
    registeredTitle: "Lao động tiên tiến (LĐTT)",
    finalTitle: "Lao động tiên tiến",
    decisionNumber: "QĐ số 768/QĐ-ĐHCN ngày 20/07/2024",
    status: "FINAL_APPROVED",
    submittedAt: "2024-06-18T08:45:00Z",
    politicalIdeology: "Chấp hành tốt chủ trương của Đảng và Nhà trường.",
    ethicsLifestyle: "Đạo đức trong sáng, có uy tín với sinh viên và đồng nghiệp.",
    workStyle: "Làm việc có kế hoạch, tôn trọng sự phân công của Ban Chủ nhiệm Khoa.",
    disciplineSense: "Không vi phạm quy chế đào tạo, chấp hành nghiêm quy định Nhà trường.",
    taskPerformance: "Hoàn thành khối lượng giảng dạy được phân công, hướng dẫn khóa luận tốt nghiệp đạt kết quả tốt.",
    strengths: "Nhiệt tình, trách nhiệm trong công việc giảng dạy và cố vấn học tập cho sinh viên.",
    weaknesses: "Chưa công bố được bài báo quốc tế trong năm học.",
    remedies: "Đẩy mạnh hợp tác nghiên cứu cùng nhóm nghiên cứu mạnh của Khoa.",
  },
  {
    id: "hist-2022-2023",
    academicYear: "2022 - 2023",
    formType: "Mẫu 01 (Viên chức)",
    selfRating: "Hoàn thành tốt nhiệm vụ",
    partyRating: "Hoàn thành tốt nhiệm vụ",
    unitRating: "Hoàn thành tốt nhiệm vụ",
    finalRating: "Hoàn thành tốt nhiệm vụ",
    registeredTitle: "Lao động tiên tiến (LĐTT)",
    finalTitle: "Lao động tiên tiến",
    decisionNumber: "QĐ số 634/QĐ-ĐHCN ngày 12/07/2023",
    status: "FINAL_APPROVED",
    submittedAt: "2023-06-20T11:00:00Z",
    politicalIdeology: "Tư tưởng chính trị vững vàng, yên tâm gắn bó với Nhà trường.",
    ethicsLifestyle: "Lối sống lành mạnh, có tinh thần tương thân tương ái.",
    workStyle: "Tác phong chuẩn mực, đúng giờ, thực hiện tốt nội quy.",
    disciplineSense: "Chấp hành nghiêm kỷ luật lao động.",
    taskPerformance: "Hoàn thành 100% nhiệm vụ giảng dạy và công tác kiểm định chất lượng CTĐT.",
    strengths: "Tận tụy với công tác giảng dạy, hỗ trợ sinh viên kịp thời.",
    weaknesses: "Còn ít tham gia các hội thảo khoa học chuyên ngành.",
    remedies: "Tích cực viết bài và tham gia các hội thảo học thuật trong và ngoài nước.",
  },
];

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
  birthDate: "15/05/1988",
  gender: "Nữ",
  ethnicity: "Kinh",
  homeTown: "Thái Bình",
  residence: "12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP.HCM",
  educationLevel: "Đại học chính quy",
  degree: "Thạc sĩ Công nghệ Thông tin",
  position: "Giảng viên",
  duties: "Thực hiện nhiệm vụ giảng dạy các học phần chuyên ngành CNTT, hướng dẫn đồ án tốt nghiệp và nghiên cứu khoa học theo phân công của Bộ môn và Khoa.",
  results: "Hoàn thành 100% định mức giờ chuẩn giảng dạy trong năm học; hoàn thành nghiệm thu đúng tiến độ 01 đề tài NCKH cấp cơ sở; tham gia đầy đủ các hoạt động chuyên môn và phong trào của Nhà trường.",
  initiativeName: "Giải pháp nâng cao chất lượng thực hành và ứng dụng nền tảng số trong giảng dạy chuyên ngành CNTT",
  decisionNumber: "158/QĐ-ĐHCN ngày 12/03/2025",
  initiativeSummary: "Sáng kiến đã được áp dụng hiệu quả vào giảng dạy thực hành tại Khoa CNTT, giúp sinh viên nâng cao kỹ năng thực chiến và rút ngắn thời gian làm quen với môi trường doanh nghiệp.",
  ratingsHistory: [
    { year: "2023 - 2024", content: "Hoàn thành tốt nhiệm vụ", decision: "QĐ số 892/QĐ-ĐHCN ngày 15/07/2024 của Trường ĐH Công nghiệp TP.HCM" }
  ],
  titlesHistory: [
    { year: "2023 - 2024", content: "Lao động tiên tiến", decision: "QĐ số 915/QĐ-ĐHCN ngày 20/07/2024 của Trường ĐH Công nghiệp TP.HCM" }
  ],
  awardsHistory: [
    { year: "2022 - 2023", content: "Giấy khen của Hiệu trưởng", decision: "QĐ số 654/QĐ-ĐHCN ngày 30/08/2023 của Trường ĐH Công nghiệp TP.HCM" }
  ]
};

export default function PersonalEvaluationDossierPage() {
  const navigate = useNavigate();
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
    academicYear: "2021 - 2022",
    selfRating: "Hoàn thành tốt nhiệm vụ",
    finalRating: "Hoàn thành tốt nhiệm vụ",
    finalTitle: "Lao động tiên tiến",
    decisionNumber: "QĐ số 512/QĐ-ĐHCN ngày 15/07/2022",
    strengths: "Hoàn thành tốt nhiệm vụ giảng dạy và công tác được giao.",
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
    toast.success(
      `Đã tự động trích xuất và đồng bộ dữ liệu của ${historyRecords.length} năm học vào 3 bảng Báo cáo CSTĐCS thành công!`
    );
  };

  const handleExportHistoricalDocx = async (item: EvaluationHistoryItem) => {
    try {
      const dataToMerge: Record<string, unknown> = {
        academicYear: item.academicYear,
        fullName: (dossier?.fullName || "TS. Lê Quản Trị Khoa").toUpperCase(),
        position: item.formType.includes("lao động") ? "Nhân viên / Người lao động" : "Giảng viên",
        departmentName: dossier?.departmentName || "Khoa Công nghệ Thông tin",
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
      toast.success(`Đã xuất phiếu đánh giá năm học ${item.academicYear} thành công!`);
    } catch (err: unknown) {
      toast.error("Không thể xuất file Word: " + (err instanceof Error ? err.message : "Lỗi"));
    }
  };

  const handleAddNewPastYear = () => {
    if (!newPastYear.academicYear.trim()) {
      toast.error("Vui lòng nhập năm học!");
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
    toast.success(`Đã lưu bản ghi đánh giá năm học ${newPastYear.academicYear} vào Lịch sử kê khai!`);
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
        const message = err?.response?.data?.message || err?.message || "Lỗi tải đợt đánh giá";
        toast.error(message);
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
      toast.warning("Hồ sơ ghi nhận có quyết định kỷ luật, không thể tự xếp loại Hoàn thành xuất sắc nhiệm vụ.");
      return;
    }
    setSelfRating(val);

    // Tự động điều chỉnh danh hiệu thi đua tương ứng theo quy định
    if (val === "HOAN_THANH_NHIEM_VU" || val === "KHONG_HOAN_THANH_NHIEM_VU") {
      if (registeredTitles.length > 0) {
        setRegisteredTitles([]);
        toast.info(
          `Cá nhân tự xếp loại "${
            val === "HOAN_THANH_NHIEM_VU" ? "Hoàn thành nhiệm vụ" : "Không hoàn thành nhiệm vụ"
          }" không thuộc diện đăng ký danh hiệu thi đua. Đã chuyển về "Không đăng ký".`
        );
      }
    } else if (val === "HOAN_THANH_TOT_NHIEM_VU") {
      const hasCstdcs = registeredTitles.some((t) => t.includes("CSTDCS") || t.includes("CSTĐCS"));
      if (hasCstdcs) {
        setRegisteredTitles(["TITLE_LDTT_CN"]);
        toast.info(
          'Mức tự xếp loại "Hoàn thành tốt nhiệm vụ" chỉ được đăng ký Lao động tiên tiến. Đã chuyển từ CSTĐCS sang LĐTT.'
        );
      }
    }
  };

  const handleTitleOptionChange = (val: "NONE" | "TITLE_LDTT_CN" | "TITLE_CSTDCS") => {
    if (isReadOnly) return;
    if (val === "TITLE_CSTDCS") {
      if (!canSelectCstdcs) {
        toast.warning(cstdcsDisabledReason || "Không đủ điều kiện đăng ký danh hiệu Chiến sĩ thi đua cơ sở.");
        return;
      }
      setRegisteredTitles(["TITLE_LDTT_CN", "TITLE_CSTDCS"]);
    } else if (val === "TITLE_LDTT_CN") {
      if (!canSelectLdtt) {
        toast.warning(ldttDisabledReason || "Không đủ điều kiện đăng ký danh hiệu Lao động tiên tiến.");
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
    const newRow: HistoryRecord = { year: "2024 - 2025", content: "", decision: "" };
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
        toast.success("Nộp hồ sơ thành công! Hồ sơ của bạn (Đảng viên) đã được gửi đến Bí thư Chi bộ xem xét và ký xác nhận Mẫu 03.");
      } else {
        toast.success("Nộp hồ sơ tự đánh giá cá nhân thành công! Hồ sơ đã được chuyển đến Đơn vị.");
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
    toast.success("⚡ Đã điền nhanh dữ liệu mẫu Giảng viên Hoàn thành tốt nhiệm vụ (LĐTT - gv_normal)!");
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
    toast.success("⚡ Đã điền nhanh dữ liệu mẫu Đảng viên Xuất sắc + CSTĐCS (có Mẫu 06 - gv_dangvien)!");
  };

  const handleFillManagerSample = () => {
    handleFillPartyMemberCstdcsSample();
    setUnitOperationResult("Lãnh đạo đơn vị hoàn thành 100% các chỉ tiêu kế hoạch năm học và kiểm định chất lượng.");
    setLeadershipCapacity("Năng lực chỉ đạo điều hành tốt, phân công minh bạch, đẩy mạnh ứng dụng chuyển đổi số.");
    setSolidarityCapacity("Nội bộ đoàn kết nhất trí cao, không có khiếu nại tố cáo, xây dựng tập thể vững mạnh.");
    toast.success("⚡ Đã điền bổ sung tiêu chí Cán bộ Quản lý (Trưởng Khoa / Trưởng Bộ môn)!");
  };

  const handleResetMyEvaluationDraft = async () => {
    if (!selectedPeriodId) return;
    try {
      const msg = await evaluationApi.resetMyEvaluationDraft(dossier?.personalId, selectedPeriodId);
      toast.success(msg);
      await loadDossier(selectedPeriodId);
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(anyErr?.response?.data?.message || (err instanceof Error ? err.message : "Lỗi mở khóa"));
    }
  };

  const handleSeedDepartmentData = async () => {
    if (!selectedPeriodId) return;
    try {
      const msg = await evaluationApi.seedDepartmentEvaluations("CNTT", selectedPeriodId);
      toast.success(msg);
      await loadDossier(selectedPeriodId);
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(anyErr?.response?.data?.message || (err instanceof Error ? err.message : "Lỗi tạo dữ liệu"));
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

      const finalRatingsHistory = ratings.length > 0 ? ratings : [
        { year: "2023 - 2024", content: "Hoàn thành xuất sắc nhiệm vụ", decision: "QĐ số 915/QĐ-ĐHCN ngày 20/07/2024 của Trường ĐHCN TPHCM" }
      ];
      const finalTitlesHistory = titles.length > 0 ? titles : [
        { year: "2023 - 2024", content: "Chiến sĩ thi đua cơ sở", decision: "QĐ số 915/QĐ-ĐHCN ngày 20/07/2024 của Trường ĐHCN TPHCM" }
      ];
      const finalAwardsHistory = awards.length > 0 ? awards : [
        { year: "2023 - 2024", content: "Giấy khen của Hiệu trưởng", decision: "QĐ số 916/QĐ-ĐHCN ngày 20/07/2024 của Trường ĐHCN TPHCM" }
      ];

      const dataToMerge: Record<string, unknown> = {
        fullName: (dossier?.fullName || "TS. Nguyễn Văn A").toUpperCase(),
        departmentName: dossier?.departmentName || "Khoa Công nghệ Thông tin",
        position: cstdcsReport.position || (dossier?.isManager ? "Trưởng đơn vị / Cán bộ quản lý" : "Giảng viên"),
        birthDate: cstdcsReport.birthDate || "15/05/1988",
        gender: cstdcsReport.gender || "Nữ",
        ethnicity: cstdcsReport.ethnicity || "Kinh",
        homeTown: cstdcsReport.homeTown || "Thái Bình",
        residence: cstdcsReport.residence || "12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP.HCM",
        educationLevel: cstdcsReport.educationLevel || "Đại học chính quy",
        degree: cstdcsReport.degree || "Thạc sĩ Công nghệ Thông tin",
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

        <div className="flex items-center gap-2">
          {selectedPeriod ? (
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-sm font-semibold shadow-2xs">
              <Calendar className="h-4 w-4 text-emerald-600" />
              <span>Năm học: {selectedPeriod.academicYear}</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white">
                Đang mở
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 text-sm font-medium">
              <Calendar className="h-4 w-4" />
              <span>Chưa có đợt đang mở</span>
            </div>
          )}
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

      {/* Main Tabs Navigation */}
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveMainTab("current")}
          className={`px-4 py-2.5 text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors ${
            activeMainTab === "current"
              ? "border-[#21409A] text-[#21409A]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <FileText className="w-4 h-4" />
          Kê khai đợt đánh giá hiện tại ({selectedPeriod?.academicYear || "2026-2027"})
        </button>
        <button
          type="button"
          onClick={() => setActiveMainTab("history")}
          className={`px-4 py-2.5 text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors ${
            activeMainTab === "history"
              ? "border-[#21409A] text-[#21409A]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <History className="w-4 h-4" />
          Lịch sử kê khai & Đánh giá qua các năm
        </button>
      </div>

      {activeMainTab === "history" ? (
        /* TAB LỊCH SỬ KÊ KHAI & ĐÁNH GIÁ QUA CÁC NĂM */
        <div className="space-y-6">
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="border border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50/50 shadow-2xs">
              <CardContent className="p-4">
                <span className="text-xs font-medium text-blue-700 block">Tổng số năm đã đánh giá</span>
                <div className="text-2xl font-black text-blue-950 mt-1">{historyRecords.length} năm học</div>
                <span className="text-[11px] text-blue-600/80 mt-0.5 block">Lưu trữ hồ sơ số hóa đầy đủ</span>
              </CardContent>
            </Card>

            <Card className="border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50/50 shadow-2xs">
              <CardContent className="p-4">
                <span className="text-xs font-medium text-emerald-700 block">Số năm HT Xuất sắc</span>
                <div className="text-2xl font-black text-emerald-950 mt-1">
                  {historyRecords.filter((r) => r.finalRating.toLowerCase().includes("xuất sắc")).length} năm
                </div>
                <span className="text-[11px] text-emerald-600/80 mt-0.5 block">Xếp loại chất lượng cao nhất</span>
              </CardContent>
            </Card>

            <Card className="border border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50/50 shadow-2xs">
              <CardContent className="p-4">
                <span className="text-xs font-medium text-amber-800 block">Chiến sĩ thi đua cơ sở</span>
                <div className="text-2xl font-black text-amber-950 mt-1">
                  {historyRecords.filter((r) => r.finalTitle.toLowerCase().includes("cơ sở")).length} lần
                </div>
                <span className="text-[11px] text-amber-700/80 mt-0.5 block">Danh hiệu thi đua cá nhân</span>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-gradient-to-br from-slate-50 to-slate-100/50 shadow-2xs">
              <CardContent className="p-4">
                <span className="text-xs font-medium text-slate-700 block">Lao động tiên tiến</span>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  {historyRecords.filter((r) => r.finalTitle.toLowerCase().includes("tiên tiến")).length} lần
                </div>
                <span className="text-[11px] text-slate-500 mt-0.5 block">Danh hiệu cơ sở hàng năm</span>
              </CardContent>
            </Card>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-white border border-slate-200 rounded-xl shadow-2xs">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-[#21409A]" />
                Lịch Sử Đánh Giá & Xếp Loại Chất Lượng Cá Nhân Qua Các Năm Học
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Dữ liệu lưu trữ hồ sơ tự đánh giá, xếp loại của Chi bộ, Đơn vị và Quyết định phê chuẩn của Hiệu trưởng.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSyncAllHistoryToCstdcs}
                className="text-xs h-8 text-blue-700 border-blue-200 bg-blue-50/70 hover:bg-blue-100 hover:text-blue-900 font-semibold flex items-center gap-1.5"
                title="Trích xuất toàn bộ lịch sử các năm để điền vào 3 bảng trong Báo cáo CSTĐCS"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                Đồng bộ vào 3 bảng CSTĐCS
              </Button>

              <Button
                size="sm"
                onClick={() => setIsAddingPastYear(true)}
                className="text-xs h-8 bg-[#21409A] hover:bg-[#1a337a] text-white font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm năm học trước
              </Button>
            </div>
          </div>

          {/* Timeline Cards */}
          <div className="space-y-4">
            {historyRecords.map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-5 rounded-xl border border-slate-200 bg-white hover:border-blue-300 transition-all shadow-2xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-base text-slate-900 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-[#21409A]" />
                      Năm học {item.academicYear}
                    </span>
                    <Badge variant="outline" className="text-xs bg-slate-50 font-normal">
                      {item.formType}
                    </Badge>
                    <Badge className="bg-emerald-600 text-white text-xs">
                      Trường đã phê duyệt
                    </Badge>
                  </div>
                  <span className="text-xs text-slate-500 font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                    {item.decisionNumber}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50/80 border border-slate-100">
                    <span className="text-slate-500 block mb-0.5">Tự xếp loại:</span>
                    <strong className="text-slate-800 text-[13px]">{item.selfRating}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-purple-50/60 border border-purple-100">
                    <span className="text-purple-600 block mb-0.5">Đơn vị xếp loại:</span>
                    <strong className="text-purple-800 text-[13px]">{item.unitRating}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-100">
                    <span className="text-emerald-600 block mb-0.5">Kết quả trường phê chuẩn:</span>
                    <strong className="text-emerald-800 text-[13px] font-bold">{item.finalRating}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-100">
                    <span className="text-amber-700 block mb-0.5">Danh hiệu thi đua đạt được:</span>
                    <strong className="text-amber-900 text-[13px] font-bold flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      {item.finalTitle}
                    </strong>
                  </div>
                </div>

                {/* Actions per year */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <div className="text-xs text-slate-500">
                    Hồ sơ lưu trữ chính thức theo mẫu quy định ĐHCN TP.HCM
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedHistoryDetail(item)}
                      className="text-xs h-7 text-slate-700 hover:text-blue-700 hover:bg-blue-50 border-slate-200 flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Xem chi tiết kê khai
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleExportHistoricalDocx(item)}
                      className="text-xs h-7 bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-1"
                      title="Xuất phiếu đánh giá Word đã điền dữ liệu sạch đẹp của năm học này"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Tải file Word (.docx)
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Modal Xem chi tiết hồ sơ lịch sử */}
          {selectedHistoryDetail && (
            <Dialog open={Boolean(selectedHistoryDetail)} onOpenChange={(open) => !open && setSelectedHistoryDetail(null)}>
              <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-[#21409A]" />
                    Chi Tiết Phiếu Đánh Giá Năm Học {selectedHistoryDetail.academicYear}
                  </DialogTitle>
                  <DialogDescription>
                    {selectedHistoryDetail.formType} - Quyết định công nhận: {selectedHistoryDetail.decisionNumber}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 text-xs py-2">
                  <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-lg border">
                    <div>
                      <span className="text-slate-500 block">Xếp loại chất lượng:</span>
                      <strong className="text-emerald-700 font-bold text-sm">{selectedHistoryDetail.finalRating}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Danh hiệu thi đua:</span>
                      <strong className="text-amber-800 font-bold text-sm">{selectedHistoryDetail.finalTitle}</strong>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-bold text-slate-800">I. Tiêu chuẩn đánh giá:</h4>
                    <div className="space-y-1.5 pl-2 border-l-2 border-blue-300">
                      <div>
                        <strong>1. Tư tưởng chính trị:</strong> {selectedHistoryDetail.politicalIdeology}
                      </div>
                      <div>
                        <strong>2. Đạo đức, lối sống:</strong> {selectedHistoryDetail.ethicsLifestyle}
                      </div>
                      <div>
                        <strong>3. Tác phong, lề lối làm việc:</strong> {selectedHistoryDetail.workStyle}
                      </div>
                      <div>
                        <strong>4. Ý thức tổ chức kỷ luật:</strong> {selectedHistoryDetail.disciplineSense}
                      </div>
                      <div>
                        <strong>5. Kết quả thực hiện chức trách, nhiệm vụ:</strong> {selectedHistoryDetail.taskPerformance}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-bold text-slate-800">II. Tự nhận xét ưu, khuyết điểm:</h4>
                    <div className="space-y-1.5 pl-2 border-l-2 border-emerald-300">
                      <div>
                        <strong className="text-emerald-800">- Ưu điểm:</strong> {selectedHistoryDetail.strengths}
                      </div>
                      <div>
                        <strong className="text-amber-800">- Tồn tại, hạn chế:</strong> {selectedHistoryDetail.weaknesses}
                      </div>
                      <div>
                        <strong className="text-blue-800">- Phương hướng, biện pháp khắc phục:</strong> {selectedHistoryDetail.remedies}
                      </div>
                    </div>
                  </div>
                </div>

                <DialogFooter className="flex sm:justify-between items-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedHistoryDetail(null)}
                  >
                    Đóng
                  </Button>
                  <Button
                    size="sm"
                    className="bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-1.5 text-xs"
                    onClick={() => {
                      if (selectedHistoryDetail) handleExportHistoricalDocx(selectedHistoryDetail);
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Tải bản Word đầy đủ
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
                  <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Plus className="w-5 h-5 text-[#21409A]" />
                    Thêm Bản Ghi Đánh Giá Năm Học Trước
                  </DialogTitle>
                  <DialogDescription>
                    Nhập dữ liệu đánh giá các năm học trước khi hệ thống số hóa để hoàn thiện hồ sơ và tự động điền báo cáo CSTĐCS.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-3 text-xs py-2">
                  <div>
                    <Label className="text-xs font-semibold text-slate-800 block mb-1">Năm học</Label>
                    <Input
                      value={newPastYear.academicYear}
                      onChange={(e) => setNewPastYear({ ...newPastYear, academicYear: e.target.value })}
                      placeholder="Ví dụ: 2021 - 2022"
                      className="text-xs h-8"
                    />
                  </div>

                  <div>
                    <Label className="text-xs font-semibold text-slate-800 block mb-1">Kết quả xếp loại</Label>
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
                    <Label className="text-xs font-semibold text-slate-800 block mb-1">Danh hiệu thi đua đạt được</Label>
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
                    <Label className="text-xs font-semibold text-slate-800 block mb-1">Số Quyết định khen thưởng / phê chuẩn</Label>
                    <Input
                      value={newPastYear.decisionNumber}
                      onChange={(e) => setNewPastYear({ ...newPastYear, decisionNumber: e.target.value })}
                      placeholder="QĐ số .../QĐ-ĐHCN ngày ..."
                      className="text-xs h-8"
                    />
                  </div>

                  <div>
                    <Label className="text-xs font-semibold text-slate-800 block mb-1">Ưu điểm nổi bật trong năm</Label>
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
                  <Button size="sm" onClick={handleAddNewPastYear} className="bg-[#21409A] hover:bg-[#1a337a] text-white">
                    Lưu bản ghi
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      ) : loading ? (
        <div className="py-16 text-center text-slate-500">Đang tải hồ sơ tự đánh giá...</div>
      ) : !dossier ? (
        <div className="py-16 text-center text-slate-400">Không tìm thấy thông tin đợt đánh giá này.</div>
      ) : (
        <div className="space-y-6">
          {/* COMPLETION SUCCESS BANNER (POINT 4 & 10) */}
          {dossier.status !== "DRAFT" && dossier.status !== "RETURNED" && (
            <div className="p-5 rounded-xl bg-gradient-to-r from-emerald-50 via-teal-50 to-green-50 border-2 border-emerald-400 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 animate-in fade-in duration-300">
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 bg-emerald-600 text-white rounded-xl shadow-xs mt-0.5">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-base font-bold text-emerald-950">
                      BẠN ĐÃ HOÀN THÀNH KÊ KHAI & NỘP HỒ SƠ TỰ ĐÁNH GIÁ THÀNH CÔNG!
                    </strong>
                    <Badge className="bg-emerald-700 text-white text-[11px]">
                      {dossier.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-emerald-800 mt-1">
                    Thời gian nộp: <strong>{new Date(dossier.submittedAt || Date.now()).toLocaleString("vi-VN")}</strong>. Hồ sơ của bạn đã được ghi nhận trên hệ thống và khóa quyền chỉnh sửa để phục vụ thẩm định.
                  </p>
                  <p className="text-xs text-emerald-900/90 mt-1 font-medium">
                    {dossier.isPartyMember
                      ? "Tiến trình tiếp theo: Hồ sơ đã được chuyển đến Bí thư Chi bộ để họp nhận xét và ký xác nhận Mẫu 03 trước khi chuyển lên Đơn vị."
                      : "Tiến trình tiếp theo: Hồ sơ đã được chuyển đến Thư ký & Hội đồng cấp Đơn vị (Khoa) để chuẩn bị cho phiên họp đánh giá và bình xét thi đua."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  onClick={handleExportFilledDocx}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs h-9 px-3 font-semibold shadow-xs flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải Mẫu {formType === "MAU_02_NGUOI_LAO_DONG" ? "02" : "01"} đã nộp
                </Button>
                {registeredTitles.includes("TITLE_CSTDCS") && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExportCstdcsDocx}
                    className="border-emerald-600 text-emerald-800 hover:bg-emerald-100/60 text-xs h-9 px-3 font-semibold shadow-xs flex items-center gap-1.5 bg-white"
                  >
                    <Download className="w-3.5 h-3.5 text-amber-600" />
                    Tải Mẫu 06 CSTĐCS
                  </Button>
                )}
              </div>
            </div>
          )}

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

          {/* DEV TEST TOOLBAR BANNER */}
          <div className="p-4 rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-purple-50/70 to-pink-50/50 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-100 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-indigo-600 text-white rounded-lg shadow-2xs">
                  <Zap className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-indigo-950 flex items-center gap-2">
                    Bộ Công Cụ Điền Nhanh Dữ Liệu Mẫu & Kiểm Thử Quy Trình (Dev Test)
                  </h4>
                  <p className="text-xs text-indigo-700/80">
                    Tự động điền đầy đủ tiêu chí, sáng kiến Mẫu 06, chữ ký số để test nhanh chức năng mà không cần nhập tay từng ô.
                  </p>
                </div>
              </div>

              {/* Nút reset hồ sơ về nháp */}
              {dossier.status !== "DRAFT" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleResetMyEvaluationDraft}
                  className="text-xs h-8 border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 font-bold flex items-center gap-1.5 shadow-2xs self-end sm:self-auto"
                  title="Đưa hồ sơ trở lại trạng thái DRAFT để có thể chỉnh sửa và nộp lại"
                >
                  <Unlock className="w-3.5 h-3.5 text-amber-700" />
                  Mở khóa về Nháp (Draft)
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleFillNormalLecturerSample}
                className="text-xs h-8.5 bg-white border-blue-300 text-blue-900 hover:bg-blue-50 hover:text-blue-950 font-semibold flex items-center gap-1.5 shadow-2xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                1. Điền mẫu GV Hoàn thành Tốt (LĐTT - gv_normal)
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleFillPartyMemberCstdcsSample}
                className="text-xs h-8.5 bg-white border-purple-300 text-purple-900 hover:bg-purple-50 hover:text-purple-950 font-semibold flex items-center gap-1.5 shadow-2xs"
              >
                <Award className="w-3.5 h-3.5 text-purple-600" />
                2. Điền mẫu Đảng viên Xuất sắc + CSTĐCS (gv_dangvien)
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleFillManagerSample}
                className="text-xs h-8.5 bg-white border-emerald-300 text-emerald-900 hover:bg-emerald-50 hover:text-emerald-950 font-semibold flex items-center gap-1.5 shadow-2xs"
              >
                <FileSignature className="w-3.5 h-3.5 text-emerald-600" />
                3. Điền mẫu Cán bộ Quản lý (Trưởng khoa)
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handleSeedDepartmentData}
                className="text-xs h-8.5 bg-indigo-700 hover:bg-indigo-800 text-white font-semibold flex items-center gap-1.5 shadow-2xs sm:ml-auto"
                title="Tự động khởi tạo và nộp hồ sơ kê khai cho toàn bộ 10 viên chức trong Khoa CNTT để sẵn sàng test các bước Cuộc họp đơn vị và Hội đồng Trường"
              >
                <Users className="w-3.5 h-3.5" />
                ⚡ Tạo dữ liệu 10 viên chức toàn Khoa (cho các bước sau)
              </Button>
            </div>
          </div>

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
                      <div
                        key={item.value}
                        onClick={() => !isOptionDisabled && handleRatingSelect(item.value as AnnualEvaluationRating)}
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
                            onChange={() => handleRatingSelect(item.value as AnnualEvaluationRating)}
                            className="h-4 w-4 text-[#21409A] cursor-pointer"
                          />
                          <span className="font-semibold text-sm text-slate-800">{item.label}</span>
                          {item.value === "HOAN_THANH_XUAT_SAC_NHIEM_VU" && dossier.hasActiveDiscipline && (
                            <Badge variant="outline" className="text-[10px] text-red-600 border-red-300 ml-auto">
                              Đã khóa
                            </Badge>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 mt-1 ml-6">{item.desc}</span>
                      </div>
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

                {/* Advisory Warnings / Quy định điều kiện đăng ký danh hiệu */}
                {isGeneralIneligible ? (
                  <div className="p-4 bg-red-50/70 border border-red-200 rounded-xl text-xs text-red-900 flex items-start gap-3 shadow-2xs">
                    <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <strong className="block text-red-950 font-bold text-sm">
                        Không đủ điều kiện đăng ký danh hiệu thi đua
                      </strong>
                      <p className="text-red-800 leading-relaxed">
                        {generalIneligibleReason}
                      </p>
                      <p className="text-red-700 font-medium text-[11px] pt-0.5">
                        Theo quy định, hệ thống đã khóa các danh hiệu thi đua (LĐTT, CSTĐCS) và chuyển về "Không đăng ký". Cá nhân chỉ thực hiện kê khai tự xếp loại mức độ hoàn thành nhiệm vụ.
                      </p>
                      {dossier.workingMonths !== undefined && (
                        <div className="flex flex-wrap gap-2 text-[11px] font-medium pt-1">
                          <span className="px-2 py-0.5 bg-red-100 rounded text-red-900">Thời gian công tác: {dossier.workingMonths}/11 tháng</span>
                          {dossier.countMonthsA !== undefined && (
                            <span className="px-2 py-0.5 bg-red-100 rounded text-red-900">Tháng A: {dossier.countMonthsA}/11</span>
                          )}
                          {dossier.countMonthsB !== undefined && dossier.countMonthsB > 0 && (
                            <span className="px-2 py-0.5 bg-red-100 rounded text-red-900">Tháng B: {dossier.countMonthsB}</span>
                          )}
                          {dossier.countMonthsC !== undefined && dossier.countMonthsC > 0 && (
                            <span className="px-2 py-0.5 bg-red-100 rounded text-red-900">Tháng C: {dossier.countMonthsC}</span>
                          )}
                          {dossier.countMonthsD !== undefined && dossier.countMonthsD > 0 && (
                            <span className="px-2 py-0.5 bg-red-100 rounded text-red-900">Tháng D: {dossier.countMonthsD}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : isRatingBelowGood ? (
                  <div className="p-4 bg-blue-50/80 border border-blue-200 rounded-xl text-xs text-blue-950 flex items-start gap-3 shadow-2xs">
                    <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <strong className="block text-blue-950 font-bold text-sm">
                        Thông báo: Mức tự xếp loại "{selfRating === "HOAN_THANH_NHIEM_VU" ? "Hoàn thành nhiệm vụ" : "Không hoàn thành nhiệm vụ"}"
                      </strong>
                      <p className="text-blue-800 leading-relaxed">
                        Theo quy định thi đua khen thưởng, cá nhân phải tự xếp loại từ <strong>"Hoàn thành tốt nhiệm vụ"</strong> trở lên mới đủ điều kiện đăng ký danh hiệu <em>Lao động tiên tiến</em>, và xếp loại <strong>"Hoàn thành xuất sắc nhiệm vụ"</strong> mới có thể đăng ký <em>Chiến sĩ thi đua cơ sở</em>.
                      </p>
                      <p className="text-blue-700 font-medium text-[11px]">
                        Hệ thống đã khóa các danh hiệu thi đua và tự động chọn <strong>"Không đăng ký"</strong>.
                      </p>
                    </div>
                  </div>
                ) : isRatingGoodOnly ? (
                  <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs text-indigo-950 flex items-start gap-3 shadow-2xs">
                    <Info className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <strong className="block text-indigo-950 font-bold text-sm">
                        Quy định đăng ký danh hiệu cho mức "Hoàn thành tốt nhiệm vụ"
                      </strong>
                      <p className="text-indigo-800 leading-relaxed">
                        Với mức tự xếp loại <strong>"Hoàn thành tốt nhiệm vụ"</strong>, bạn có thể chọn đăng ký danh hiệu <strong>Lao động tiên tiến (LĐTT)</strong>. Tùy chọn <em>Chiến sĩ thi đua cơ sở (CSTĐCS)</em> sẽ tạm khóa vì chỉ áp dụng cho cá nhân tự xếp loại <strong>"Hoàn thành xuất sắc nhiệm vụ"</strong>.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-950 flex items-start gap-3 shadow-2xs">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-emerald-950 font-bold text-sm">
                        Đủ điều kiện đăng ký danh hiệu thi đua
                      </strong>
                      <p className="text-emerald-800 leading-relaxed">
                        Với mức tự xếp loại <strong>"Hoàn thành xuất sắc nhiệm vụ"</strong> và hồ sơ đạt tiêu chuẩn, bạn có thể lựa chọn đăng ký danh hiệu <strong>Lao động tiên tiến (LĐTT)</strong> hoặc <strong>Chiến sĩ thi đua cơ sở (CSTĐCS)</strong>.
                      </p>
                    </div>
                  </div>
                )}

                {/* 3 Radio options */}
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Option 1: Không đăng ký */}
                    <div
                      onClick={() => !isReadOnly && handleTitleOptionChange("NONE")}
                      className={`p-3.5 rounded-xl border flex flex-col cursor-pointer transition-all ${
                        selectedTitleOption === "NONE"
                          ? "border-slate-500 bg-slate-50 ring-1 ring-slate-400"
                          : "border-slate-200 hover:bg-slate-50"
                      } ${isReadOnly ? "opacity-80 cursor-not-allowed" : ""}`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="titleOption"
                          value="NONE"
                          checked={selectedTitleOption === "NONE"}
                          disabled={isReadOnly}
                          onChange={() => handleTitleOptionChange("NONE")}
                          className="h-4 w-4 text-slate-600 cursor-pointer"
                        />
                        <span className="font-semibold text-xs text-slate-800">Không đăng ký</span>
                      </div>
                      <span className="text-[11px] text-slate-500 mt-1 ml-6">Chỉ xét xếp loại mức độ hoàn thành nhiệm vụ</span>
                    </div>

                    {/* Option 2: Lao động tiên tiến */}
                    <div
                      onClick={() => {
                        if (isReadOnly) return;
                        if (!canSelectLdtt) {
                          toast.warning(ldttDisabledReason || "Không đủ điều kiện đăng ký danh hiệu Lao động tiên tiến.");
                          return;
                        }
                        handleTitleOptionChange("TITLE_LDTT_CN");
                      }}
                      className={`p-3.5 rounded-xl border flex flex-col transition-all ${
                        selectedTitleOption === "TITLE_LDTT_CN"
                          ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-500/50 shadow-xs"
                          : "border-slate-200 hover:bg-slate-50"
                      } ${
                        !canSelectLdtt
                          ? "opacity-60 bg-slate-100/70 cursor-not-allowed border-slate-200"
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
                          className="h-4 w-4 text-blue-600"
                        />
                        <Award className={`h-4 w-4 ${canSelectLdtt ? "text-blue-600" : "text-slate-400"}`} />
                        <span className={`font-semibold text-xs ${canSelectLdtt ? "text-blue-950" : "text-slate-600"}`}>
                          Lao động tiên tiến (LĐTT)
                        </span>
                        {!canSelectLdtt && (
                          <Badge variant="outline" className="text-[10px] text-slate-500 border-slate-300 ml-auto">
                            Đã khóa
                          </Badge>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 mt-1 ml-6">
                        {canSelectLdtt
                          ? "Đạt loại Hoàn thành tốt trở lên & đủ tháng công tác"
                          : "Yêu cầu xếp loại Hoàn thành tốt trở lên & hồ sơ đạt chuẩn"}
                      </span>
                    </div>

                    {/* Option 3: Chiến sĩ thi đua cơ sở */}
                    <div
                      onClick={() => {
                        if (isReadOnly) return;
                        if (!canSelectCstdcs) {
                          toast.warning(cstdcsDisabledReason || "Không đủ điều kiện đăng ký Chiến sĩ thi đua cơ sở.");
                          return;
                        }
                        handleTitleOptionChange("TITLE_CSTDCS");
                      }}
                      className={`p-3.5 rounded-xl border flex flex-col transition-all ${
                        selectedTitleOption === "TITLE_CSTDCS"
                          ? "border-amber-600 bg-amber-50/50 ring-1 ring-amber-500/50 shadow-xs"
                          : "border-slate-200 hover:bg-slate-50"
                      } ${
                        !canSelectCstdcs
                          ? "opacity-60 bg-slate-100/70 cursor-not-allowed border-slate-200"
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
                          className="h-4 w-4 text-amber-600"
                        />
                        <Award className={`h-4 w-4 ${canSelectCstdcs ? "text-amber-600" : "text-slate-400"}`} />
                        <span className={`font-semibold text-xs ${canSelectCstdcs ? "text-amber-950" : "text-slate-600"}`}>
                          Chiến sĩ thi đua cơ sở (CSTĐCS)
                        </span>
                        {!canSelectCstdcs && (
                          <Badge
                            variant="outline"
                            className={`text-[10px] ml-auto ${
                              isRatingGoodOnly
                                ? "text-amber-800 bg-amber-50 border-amber-300"
                                : "text-slate-500 border-slate-300"
                            }`}
                          >
                            {isRatingGoodOnly ? "Cần HT Xuất sắc" : "Đã khóa"}
                          </Badge>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 mt-1 ml-6">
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
                        <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 text-xs flex items-start gap-2.5 shadow-xs max-w-xl animate-in fade-in duration-200">
                          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <strong className="text-amber-800">Cảnh báo:</strong> Bạn hiện chưa có sáng kiến được công nhận trong năm học này. Hội đồng đơn vị có thể bác bỏ đề xuất danh hiệu này.
                          </div>
                        </div>
                      )}

                    {/* Form Báo cáo CSTĐCS nếu tự khai CSTĐCS theo Mẫu 06 */}
                    {selectedTitleOption === "TITLE_CSTDCS" && (
                      <div className="mt-4 p-5 bg-amber-50/60 border border-amber-300 rounded-xl space-y-4 shadow-2xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200 pb-3">
                          <div>
                            <div className="font-bold text-sm text-amber-950 flex items-center gap-2">
                              <Award className="h-4 w-4 text-amber-600" />
                              Kê khai Báo cáo thành tích đề nghị tặng danh hiệu Chiến sĩ thi đua cơ sở (Mẫu số 06)
                            </div>
                            <p className="text-[11px] text-amber-800 mt-0.5">
                              Theo mẫu chuẩn tại CV 882/ĐHCN-TCHC và biểu mẫu thi đua khen thưởng của IUH
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleExportCstdcsDocx}
                            className="text-xs h-8 bg-white text-amber-950 border-amber-300 hover:bg-amber-100 flex items-center gap-1.5 font-semibold shrink-0"
                          >
                            <Download className="w-3.5 h-3.5 text-amber-700" />
                            Xuất Báo cáo Mẫu 06 (Word)
                          </Button>
                        </div>

                        {/* Sơ yếu lý lịch ứng viên CSTĐCS */}
                        <div className="p-3.5 bg-white border border-amber-200 rounded-lg space-y-3">
                          <div className="font-semibold text-xs text-amber-950 flex items-center gap-1.5 uppercase tracking-wide border-b pb-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                            Thông tin sơ yếu lý lịch cá nhân (Chèn tự động vào Mẫu 06)
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                            <div>
                              <Label className="text-[11px] font-medium text-slate-600">Ngày sinh:</Label>
                              <input
                                value={cstdcsReport.birthDate || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, birthDate: e.target.value })}
                                placeholder="15/05/1988"
                                disabled={isReadOnly}
                                className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-medium text-slate-600">Giới tính:</Label>
                              <input
                                value={cstdcsReport.gender || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, gender: e.target.value })}
                                placeholder="Nam / Nữ"
                                disabled={isReadOnly}
                                className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-medium text-slate-600">Dân tộc:</Label>
                              <input
                                value={cstdcsReport.ethnicity || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, ethnicity: e.target.value })}
                                placeholder="Kinh"
                                disabled={isReadOnly}
                                className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-medium text-slate-600">Chức vụ hiện nay:</Label>
                              <input
                                value={cstdcsReport.position || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, position: e.target.value })}
                                placeholder="Giảng viên"
                                disabled={isReadOnly}
                                className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-medium text-slate-600">Quê quán:</Label>
                              <input
                                value={cstdcsReport.homeTown || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, homeTown: e.target.value })}
                                placeholder="Xã/Huyện/Tỉnh..."
                                disabled={isReadOnly}
                                className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-medium text-slate-600">Nơi ở hiện nay:</Label>
                              <input
                                value={cstdcsReport.residence || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, residence: e.target.value })}
                                placeholder="Địa chỉ hiện tại..."
                                disabled={isReadOnly}
                                className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-medium text-slate-600">Trình độ chuyên môn:</Label>
                              <input
                                value={cstdcsReport.educationLevel || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, educationLevel: e.target.value })}
                                placeholder="Đại học chính quy"
                                disabled={isReadOnly}
                                className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-medium text-slate-600">Học vị / Học hàm:</Label>
                              <input
                                value={cstdcsReport.degree || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, degree: e.target.value })}
                                placeholder="Thạc sĩ / Tiến sĩ..."
                                disabled={isReadOnly}
                                className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                              />
                            </div>
                          </div>
                        </div>

                        {/* I. Quyền hạn, nhiệm vụ được giao */}
                        <div className="space-y-1">
                          <Label className="text-xs font-semibold text-slate-800">
                            I. Quyền hạn, nhiệm vụ được giao trong năm học:
                          </Label>
                          <Textarea
                            rows={2}
                            value={cstdcsReport.duties}
                            onChange={(e) => setCstdcsReport({ ...cstdcsReport, duties: e.target.value })}
                            placeholder="Ghi rõ khối lượng giảng dạy, NCKH, hướng dẫn tốt nghiệp và nhiệm vụ được phân công..."
                            disabled={isReadOnly}
                            className="text-xs bg-white"
                          />
                        </div>

                        {/* II. Kết quả đạt được */}
                        <div className="space-y-1">
                          <Label className="text-xs font-semibold text-slate-800">
                            II. Thành tích đạt được của cá nhân:
                          </Label>
                          <Textarea
                            rows={2}
                            value={cstdcsReport.results}
                            onChange={(e) => setCstdcsReport({ ...cstdcsReport, results: e.target.value })}
                            placeholder="Khối lượng hoàn thành nhiệm vụ, năng suất, chất lượng, hiệu quả giảng dạy và công tác..."
                            disabled={isReadOnly}
                            className="text-xs bg-white"
                          />
                        </div>

                        {/* III. Sáng kiến, giải pháp */}
                        <div className="space-y-3 pt-2 border-t border-amber-200">
                          <span className="text-xs font-bold text-slate-800 block uppercase">
                            III. Sáng kiến, đề tài nghiên cứu khoa học được công nhận:
                          </span>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <Label className="text-xs font-medium text-slate-700">Tên sáng kiến / Đề tài NCKH:</Label>
                              <input
                                value={cstdcsReport.initiativeName}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, initiativeName: e.target.value })}
                                placeholder="Ví dụ: Đổi mới phương pháp giảng dạy..."
                                disabled={isReadOnly}
                                className="w-full mt-1 px-3 py-1.5 border border-slate-300 rounded-md text-xs bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-xs font-medium text-slate-700">Số quyết định / Giấy công nhận sáng kiến:</Label>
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
                            <Label className="text-xs font-medium text-slate-700">Tóm tắt hiệu quả áp dụng & đóng góp cho Nhà trường:</Label>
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

                        {/* 3 BẢNG LỊCH SỬ NẰM TRONG MẪU 06 */}
                        <div className="space-y-4 pt-3 border-t border-amber-200">
                          {/* Bảng 1: Kết quả đánh giá, xếp loại qua các năm */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-bold text-slate-800">
                                1. Kết quả đánh giá, xếp loại chất lượng viên chức qua các năm:
                              </Label>
                              {!isReadOnly && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => addHistoryRow("ratings")}
                                  className="h-6 text-[10px] px-2 bg-white text-blue-700 border-blue-300 hover:bg-blue-50 flex items-center gap-1 font-semibold"
                                >
                                  <Plus className="w-3 h-3" /> Thêm dòng
                                </Button>
                              )}
                            </div>
                            <div className="overflow-x-auto border rounded-lg bg-white">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="bg-slate-100 text-slate-700 font-semibold border-b">
                                    <th className="py-1.5 px-2 text-center w-12">STT</th>
                                    <th className="py-1.5 px-3 text-left w-36">Năm học</th>
                                    <th className="py-1.5 px-3 text-left">Mức xếp loại chất lượng</th>
                                    <th className="py-1.5 px-3 text-left">Số QĐ, ngày ký</th>
                                    {!isReadOnly && <th className="py-1.5 px-2 w-10 text-center">Xóa</th>}
                                  </tr>
                                </thead>
                                <tbody className="divide-y">
                                  {cstdcsReport.ratingsHistory?.map((row, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50">
                                      <td className="py-1.5 px-2 text-center text-slate-500">{idx + 1}</td>
                                      <td className="py-1.5 px-2">
                                        <input
                                          value={row.year}
                                          disabled={isReadOnly}
                                          onChange={(e) => updateHistoryRow("ratings", idx, "year", e.target.value)}
                                          className="w-full px-2 py-1 border rounded text-xs"
                                        />
                                      </td>
                                      <td className="py-1.5 px-2">
                                        <input
                                          value={row.content}
                                          disabled={isReadOnly}
                                          onChange={(e) => updateHistoryRow("ratings", idx, "content", e.target.value)}
                                          className="w-full px-2 py-1 border rounded text-xs"
                                        />
                                      </td>
                                      <td className="py-1.5 px-2">
                                        <input
                                          value={row.decision}
                                          disabled={isReadOnly}
                                          onChange={(e) => updateHistoryRow("ratings", idx, "decision", e.target.value)}
                                          className="w-full px-2 py-1 border rounded text-xs"
                                        />
                                      </td>
                                      {!isReadOnly && (
                                        <td className="py-1.5 px-2 text-center">
                                          <button
                                            type="button"
                                            onClick={() => removeHistoryRow("ratings", idx)}
                                            className="text-red-500 hover:text-red-700 p-1"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </td>
                                      )}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          {/* Bảng 2: Danh hiệu thi đua đạt được qua các năm */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-bold text-slate-800">
                                2. Danh hiệu thi đua đã đạt được qua các năm:
                              </Label>
                              {!isReadOnly && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => addHistoryRow("titles")}
                                  className="h-6 text-[10px] px-2 bg-white text-blue-700 border-blue-300 hover:bg-blue-50 flex items-center gap-1 font-semibold"
                                >
                                  <Plus className="w-3 h-3" /> Thêm dòng
                                </Button>
                              )}
                            </div>
                            <div className="overflow-x-auto border rounded-lg bg-white">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="bg-slate-100 text-slate-700 font-semibold border-b">
                                    <th className="py-1.5 px-2 text-center w-12">STT</th>
                                    <th className="py-1.5 px-3 text-left w-36">Năm học</th>
                                    <th className="py-1.5 px-3 text-left">Danh hiệu thi đua đạt được</th>
                                    <th className="py-1.5 px-3 text-left">Số QĐ, ngày ký</th>
                                    {!isReadOnly && <th className="py-1.5 px-2 w-10 text-center">Xóa</th>}
                                  </tr>
                                </thead>
                                <tbody className="divide-y">
                                  {cstdcsReport.titlesHistory?.map((row, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50">
                                      <td className="py-1.5 px-2 text-center text-slate-500">{idx + 1}</td>
                                      <td className="py-1.5 px-2">
                                        <input
                                          value={row.year}
                                          disabled={isReadOnly}
                                          onChange={(e) => updateHistoryRow("titles", idx, "year", e.target.value)}
                                          className="w-full px-2 py-1 border rounded text-xs"
                                        />
                                      </td>
                                      <td className="py-1.5 px-2">
                                        <input
                                          value={row.content}
                                          disabled={isReadOnly}
                                          onChange={(e) => updateHistoryRow("titles", idx, "content", e.target.value)}
                                          className="w-full px-2 py-1 border rounded text-xs"
                                        />
                                      </td>
                                      <td className="py-1.5 px-2">
                                        <input
                                          value={row.decision}
                                          disabled={isReadOnly}
                                          onChange={(e) => updateHistoryRow("titles", idx, "decision", e.target.value)}
                                          className="w-full px-2 py-1 border rounded text-xs"
                                        />
                                      </td>
                                      {!isReadOnly && (
                                        <td className="py-1.5 px-2 text-center">
                                          <button
                                            type="button"
                                            onClick={() => removeHistoryRow("titles", idx)}
                                            className="text-red-500 hover:text-red-700 p-1"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </td>
                                      )}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          {/* Bảng 3: Hình thức khen thưởng qua các năm */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-bold text-slate-800">
                                3. Hình thức khen thưởng đã đạt được qua các năm:
                              </Label>
                              {!isReadOnly && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => addHistoryRow("awards")}
                                  className="h-6 text-[10px] px-2 bg-white text-blue-700 border-blue-300 hover:bg-blue-50 flex items-center gap-1 font-semibold"
                                >
                                  <Plus className="w-3 h-3" /> Thêm dòng
                                </Button>
                              )}
                            </div>
                            <div className="overflow-x-auto border rounded-lg bg-white">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="bg-slate-100 text-slate-700 font-semibold border-b">
                                    <th className="py-1.5 px-2 text-center w-12">STT</th>
                                    <th className="py-1.5 px-3 text-left w-36">Năm học</th>
                                    <th className="py-1.5 px-3 text-left">Hình thức khen thưởng</th>
                                    <th className="py-1.5 px-3 text-left">Số QĐ, ngày ký</th>
                                    {!isReadOnly && <th className="py-1.5 px-2 w-10 text-center">Xóa</th>}
                                  </tr>
                                </thead>
                                <tbody className="divide-y">
                                  {cstdcsReport.awardsHistory?.map((row, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50">
                                      <td className="py-1.5 px-2 text-center text-slate-500">{idx + 1}</td>
                                      <td className="py-1.5 px-2">
                                        <input
                                          value={row.year}
                                          disabled={isReadOnly}
                                          onChange={(e) => updateHistoryRow("awards", idx, "year", e.target.value)}
                                          className="w-full px-2 py-1 border rounded text-xs"
                                        />
                                      </td>
                                      <td className="py-1.5 px-2">
                                        <input
                                          value={row.content}
                                          disabled={isReadOnly}
                                          onChange={(e) => updateHistoryRow("awards", idx, "content", e.target.value)}
                                          className="w-full px-2 py-1 border rounded text-xs"
                                        />
                                      </td>
                                      <td className="py-1.5 px-2">
                                        <input
                                          value={row.decision}
                                          disabled={isReadOnly}
                                          onChange={(e) => updateHistoryRow("awards", idx, "decision", e.target.value)}
                                          className="w-full px-2 py-1 border rounded text-xs"
                                        />
                                      </td>
                                      {!isReadOnly && (
                                        <td className="py-1.5 px-2 text-center">
                                          <button
                                            type="button"
                                            onClick={() => removeHistoryRow("awards", idx)}
                                            className="text-red-500 hover:text-red-700 p-1"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </td>
                                      )}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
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
