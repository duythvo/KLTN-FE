import { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Building2,
  Award,
  FileText,
  FileCheck,
  Save,
  Send,
  AlertTriangle,
  Users,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  X,
  Link2,
  CheckSquare,
  ArrowRight,
  Download,
  Sparkles,
  Plus,
  Trash2,
  History,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Layers,
  Printer,
} from "lucide-react";
import { exportDocxWithData } from "@/lib/docxExportHelper";
import { exportMau04BangTongHopExcel, exportMau03TongHopKhenThuongExcel } from "@/lib/excelExportHelper";
import { evaluationApi } from "@/features/evaluation/api";
import { departmentApi } from "@/features/departments/api";
import { userApi } from "@/features/users/api";
import type {
  PeriodResponseDto,
  UnitEvaluationResponseDto,
  UnitEvaluationRequestDto,
  EmulationDossierResponseDto,
  EmulationDossierRequestDto,
  EmulationNominationDto,
  UnitPrecheckSummaryDto,
  AnnualEvaluationRating,
  PersonalEvaluationResponseDto,
} from "@/services/evaluation.types";
import type { DepartmentResponse } from "@/services/department.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

// Reusable Attachment Uploader Component
interface AttachmentUploaderProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  helpText?: string;
}

function AttachmentUploader({
  label,
  value,
  onChange,
  disabled = false,
  required = false,
  placeholder = "https://storage.iuh.edu.vn/...",
  helpText,
}: AttachmentUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string>("");

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      toast.error("File tải lên vượt quá dung lượng tối đa cho phép (20MB)!");
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const simulatedUrl = `https://storage.iuh.edu.vn/dossiers/2026-2027/${safeName}`;
    setSelectedFileName(file.name);
    onChange(simulatedUrl);
    toast.success(`Đã đính kèm file: ${file.name}`);
  };

  const handleClear = () => {
    setSelectedFileName("");
    onChange("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const displayName = selectedFileName || (value ? value.split("/").pop() || value : "");

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-semibold text-slate-800">
          {label} {required && <span className="text-red-500">*</span>}
        </Label>
        {!disabled && (
          <button
            type="button"
            onClick={() => setShowUrlInput(!showUrlInput)}
            className="text-[11px] text-blue-600 hover:text-blue-800 flex items-center gap-1 underline underline-offset-2"
          >
            <Link2 className="h-3 w-3" />
            {showUrlInput ? "Ẩn nhập link" : "Nhập URL trực tiếp"}
          </button>
        )}
      </div>

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept=".pdf,.png,.jpg,.jpeg"
        onChange={handleFileSelect}
        disabled={disabled}
      />

      {value ? (
        <div className="flex items-center justify-between p-3 bg-emerald-50/70 border border-emerald-300 rounded-lg text-xs">
          <div className="flex items-center gap-2 overflow-hidden">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <div className="truncate">
              <div className="font-semibold text-emerald-950 truncate">{displayName}</div>
              <div className="text-[11px] text-emerald-700 truncate">{value}</div>
            </div>
          </div>
          {!disabled && (
            <div className="flex items-center gap-1 shrink-0 ml-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs bg-white hover:bg-emerald-100 border-emerald-300"
                onClick={() => fileInputRef.current?.click()}
              >
                Đổi file
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-slate-500 hover:text-red-600"
                onClick={handleClear}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div
          onClick={() => !disabled && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-lg p-3.5 text-center transition-colors ${
            disabled
              ? "bg-slate-50 border-slate-200 cursor-not-allowed"
              : "border-slate-300 hover:border-primary hover:bg-slate-50/80 cursor-pointer"
          }`}
        >
          <UploadCloud className="h-6 w-6 text-slate-400 mx-auto mb-1" />
          <span className="text-xs font-medium text-slate-700 block">
            Bấm vào đây để chọn file scan từ máy tính
          </span>
          <span className="text-[10px] text-slate-400 mt-0.5 block">
            Chấp nhận định dạng: .pdf, .jpg, .png (tối đa 20MB)
          </span>
        </div>
      )}

      {showUrlInput && (
        <div className="pt-1">
          <Input
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            className="text-xs h-8 bg-white"
          />
        </div>
      )}

      {helpText && <p className="text-[11px] text-muted-foreground">{helpText}</p>}
    </div>
  );
}

// Normalize tab key to one of: "individual" | "collective" | "proposal"
const normalizeTab = (tab: string | null): string => {
  if (!tab) return "individual";
  if (tab === "quality" || tab === "evaluation" || tab === "staff" || tab === "individual") return "individual";
  if (tab === "meeting" || tab === "unit" || tab === "collective") return "collective";
  if (tab === "emulation" || tab === "proposal" || tab === "submit" || tab === "dossier") return "proposal";
  return "individual";
};

export default function UnitEvaluationProposalMasterPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<string>(() => normalizeTab(searchParams.get("tab")));
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");

  const currentDept = departments.find((d) => d.id === selectedDeptId);
  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const [staffEvaluations, setStaffEvaluations] = useState<PersonalEvaluationResponseDto[]>([]);

  const [unitEval, setUnitEval] = useState<UnitEvaluationResponseDto | null>(null);
  const [dossier, setDossier] = useState<EmulationDossierResponseDto | null>(null);
  const [precheck, setPrecheck] = useState<UnitPrecheckSummaryDto | null>(null);
  const [saving, setSaving] = useState(false);

  // Sync tab from URL if changed externally
  useEffect(() => {
    const rawTab = searchParams.get("tab");
    if (rawTab) {
      const normalized = normalizeTab(rawTab);
      if (normalized !== activeTab) {
        setActiveTab(normalized);
      }
    }
  }, [searchParams]);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    setSearchParams({ tab: val });
  };

  // ── MẪU 06: Báo cáo công tác của đơn vị ───────────────────────────
  const [reportKetQua1, setReportKetQua1] = useState(
    "Chấp hành tốt chủ trương, đường lối, chính sách của Đảng, pháp luật của Nhà nước và nội quy của Nhà trường."
  );
  const [reportKetQua2, setReportKetQua2] = useState(
    "Hoàn thành 100% chỉ tiêu giảng dạy, nghiên cứu khoa học và các nhiệm vụ trọng tâm được giao trong năm học."
  );
  const [reportKetQua3, setReportKetQua3] = useState(
    "Đóng góp tích cực vào các đề án cải tiến chương trình đào tạo đạt chuẩn kiểm định quốc tế."
  );
  const [reportKetQua4, setReportKetQua4] = useState(
    "100% cán bộ, giảng viên các bộ môn hoàn thành tốt nhiệm vụ trở lên."
  );
  const [reportTonTai, setReportTonTai] = useState(
    "Một số đề tài nghiên cứu khoa học cấp cơ sở còn chậm tiến độ nộp báo cáo nghiệm thu."
  );
  const [reportNguyenNhan, setReportNguyenNhan] = useState(
    "Do khối lượng giờ giảng học kỳ 2 lớn và tập trung cho công tác kiểm định chất lượng."
  );
  const [reportPhuongHuong, setReportPhuongHuong] = useState(
    "Đẩy mạnh chuyển đổi số trong quản lý bộ môn và nâng cao số lượng bài báo quốc tế Scopus/WoS."
  );
  const [proposedRating, setProposedRating] =
    useState<AnnualEvaluationRating>("HOAN_THANH_XUAT_SAC_NHIEM_VU");

  // ── MẪU 07: Phiếu tự chấm điểm đơn vị (Thang 100 điểm chuẩn) ───────
  const [t1Score, setT1Score] = useState<number>(20);
  const [t2Score, setT2Score] = useState<number>(20);
  const [t3Score, setT3Score] = useState<number>(20);
  const [t4Score, setT4Score] = useState<number>(20);
  const [t5Score, setT5Score] = useState<number>(20);

  const [t2VcScore, setT2VcScore] = useState<number>(60); // 60, 50, 30, 0
  const [t2NvScore, setT2NvScore] = useState<number>(30); // 30, 25, 20, 15, 0
  const [t2OtherTaskCount, setT2OtherTaskCount] = useState<number>(5); // 0-5 nhiệm vụ (mỗi nv = 2đ, max 10đ)

  const scoreTieuChi1 = Math.min(100, Math.max(0, t1Score + t2Score + t3Score + t4Score + t5Score));
  const scoreTieuChi2 = Math.min(100, Math.max(0, t2VcScore + t2NvScore + Math.min(10, t2OtherTaskCount * 2)));
  const totalScore100 = Math.round(((scoreTieuChi1 + scoreTieuChi2) / 2) * 10) / 10;

  // ── THÔNG TIN CUỘC HỌP CHUNG CỦA ĐƠN VỊ (Mẫu 05, 08 & Biên bản 02) ────
  const [meetingDate, setMeetingDate] = useState("");
  const [meetingLocation, setMeetingLocation] = useState("Văn phòng Khoa CNTT (Nhà H)");
  const [totalStaffCount, setTotalStaffCount] = useState<number>(0);
  const [attendeeCount, setAttendeeCount] = useState<number>(0);
  const [absentCount, setAbsentCount] = useState<number>(0);
  const [meetingChairman, setMeetingChairman] = useState("TS. Lê Quản Trị Khoa - Trưởng Khoa");
  const [meetingSecretary, setMeetingSecretary] = useState("ThS. Trần Thị Thư Ký - Giảng viên");
  const [voteRatioQuality, setVoteRatioQuality] = useState<number>(100);
  const [scannedQualityMinutesUrl, setScannedQualityMinutesUrl] = useState("");
  const [scannedMinutesUrl, setScannedMinutesUrl] = useState("");

  // ── BÌNH XÉT THI ĐUA (Tờ trình 01, Bảng tổng hợp Mẫu 03) ──────────
  const [unitTitleProposed, setUnitTitleProposed] = useState("TITLE_LDXS_TT");
  const [proposalNumber, setProposalNumber] = useState("");
  const [proposalDate, setProposalDate] = useState("");
  const [meetingMinutesNumber, setMeetingMinutesNumber] = useState("");
  const [nominations, setNominations] = useState<EmulationNominationDto[]>([]);

  // ── BỘ FILE MINH CHỨNG SCAN NỘP CẤP TRƯỜNG ──
  const [scannedCollectiveReportUrl, setScannedCollectiveReportUrl] = useState("");
  const [scannedProposalUrl, setScannedProposalUrl] = useState("");
  const [scannedIndividualMinutesUrl, setScannedIndividualMinutesUrl] = useState("");
  const [scannedSummaryListUrl, setScannedSummaryListUrl] = useState("");

  // ── SỐ HÓA BÁO CÁO THÀNH TÍCH TẬP THỂ (MẪU 04/05) & LỊCH SỬ THI ĐUA ──
  const [isCollectiveReportOpen, setIsCollectiveReportOpen] = useState(true);
  const [collectiveReport, setCollectiveReport] = useState<{
    address: string;
    phone: string;
    website: string;
    establishmentHistory: string;
    organizationOverview: string;
    functionsAndTasks: string;
    tasksResult: string;
    measuresAndCauses: string;
    partyPolicyCompliance: string;
    partyAndUnionActivities: string;
    emulationHistory: Array<{ year: string; title: string; decisionInfo: string }>;
    awardHistory: Array<{ year: string; awardForm: string; decisionInfo: string }>;
  }>({
    address: "Số 12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP. Hồ Chí Minh",
    phone: "028 38940390",
    website: "https://fit.iuh.edu.vn",
    establishmentHistory: "Được thành lập từ năm 1999 theo quyết định của Hiệu trưởng, trải qua hơn 25 năm xây dựng và phát triển vững mạnh.",
    organizationOverview: "Hiện có 45 cán bộ, giảng viên cơ hữu; 100% đạt trình độ Thạc sĩ trở lên (trong đó có 12 Tiến sĩ, 2 Phó Giáo sư).",
    functionsAndTasks: "Đào tạo nguồn nhân lực chất lượng cao ngành Công nghệ thông tin; nghiên cứu khoa học và chuyển giao công nghệ.",
    tasksResult: "",
    measuresAndCauses: "",
    partyPolicyCompliance: "",
    partyAndUnionActivities: "",
    emulationHistory: [
      {
        year: "2023 - 2024",
        title: "Tập thể Lao động xuất sắc",
        decisionInfo: "Quyết định số 1520/QĐ-ĐHCN ngày 15/08/2024 của Hiệu trưởng Trường ĐHCN TP.HCM",
      },
      {
        year: "2022 - 2023",
        title: "Tập thể Lao động tiên tiến",
        decisionInfo: "Quyết định số 1102/QĐ-ĐHCN ngày 20/08/2023 của Hiệu trưởng Trường ĐHCN TP.HCM",
      },
      {
        year: "2021 - 2022",
        title: "Tập thể Lao động xuất sắc",
        decisionInfo: "Quyết định số 980/QĐ-ĐHCN ngày 18/08/2022 của Hiệu trưởng Trường ĐHCN TP.HCM",
      },
    ],
    awardHistory: [
      {
        year: "2023 - 2024",
        awardForm: "Giấy khen của Hiệu trưởng",
        decisionInfo: "Quyết định số 1521/QĐ-ĐHCN ngày 15/08/2024 của Hiệu trưởng Trường ĐHCN TP.HCM",
      },
    ],
  });

  // Giải trình đặc cách nếu vượt trần 15%
  const [hasExceptionExplanation, setHasExceptionExplanation] = useState(false);
  const [exceptionExplanationText, setExceptionExplanationText] = useState("");
  const [exceptionAttachmentUrl, setExceptionAttachmentUrl] = useState("");

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        setPeriods(data);
        const active = data.find((p) => p.status === "OPEN") || data[0];
        if (active) setSelectedPeriodId(active.id);
      })
      .catch((err) => toast.error(err.message || "Lỗi tải đợt đánh giá"));

    Promise.all([departmentApi.getAll({ size: 100 }), userApi.getMyInfo()])
      .then(([deptRes, userRes]) => {
        const depts = deptRes.data.result.content || [];
        setDepartments(depts);
        const u = userRes.data.result;
        const matched = depts.find((d) => d.departmentName === u.departmentName);
        if (matched) {
          setSelectedDeptId(matched.id);
        } else if (depts.length > 0) {
          setSelectedDeptId(depts[0].id);
        }
      })
      .catch(() => toast.error("Không thể tải thông tin đơn vị"));
  }, []);

  const loadData = async (periodId: string, deptId: string) => {
    if (!periodId || !deptId) return;
    try {
      const [evalData, dossierData, precheckData, staffEvals] = await Promise.all([
        evaluationApi.getUnitEvaluation(periodId, deptId),
        evaluationApi.getEmulationDossier(periodId, deptId),
        evaluationApi.getUnitPrecheckSummary(periodId, deptId),
        evaluationApi.getDepartmentEvaluations(periodId, deptId).catch(() => []),
      ]);

      setUnitEval(evalData);
      setDossier(dossierData);
      setPrecheck(precheckData);
      setStaffEvaluations(staffEvals);

      // Điền Mẫu 06
      if (evalData.workReportSummary) {
        try {
          const parsed = JSON.parse(evalData.workReportSummary);
          if (parsed.reportKetQua1) setReportKetQua1(parsed.reportKetQua1);
          if (parsed.reportKetQua2) setReportKetQua2(parsed.reportKetQua2);
          if (parsed.reportKetQua3) setReportKetQua3(parsed.reportKetQua3);
          if (parsed.reportKetQua4) setReportKetQua4(parsed.reportKetQua4);
          if (parsed.reportTonTai) setReportTonTai(parsed.reportTonTai);
          if (parsed.reportNguyenNhan) setReportNguyenNhan(parsed.reportNguyenNhan);
          if (parsed.reportPhuongHuong) setReportPhuongHuong(parsed.reportPhuongHuong);
        } catch {
          setReportKetQua1(evalData.workReportSummary);
        }
      }

      setProposedRating(evalData.proposedRating || "HOAN_THANH_XUAT_SAC_NHIEM_VU");

      // Điền Mẫu 07
      if (evalData.criteriaScoresJson) {
        try {
          const parsed = JSON.parse(evalData.criteriaScoresJson);
          if (parsed.t1) setT1Score(parsed.t1);
          if (parsed.t2) setT2Score(parsed.t2);
          if (parsed.t3) setT3Score(parsed.t3);
          if (parsed.t4) setT4Score(parsed.t4);
          if (parsed.t5) setT5Score(parsed.t5);
          if (parsed.t2VcScore !== undefined) setT2VcScore(parsed.t2VcScore);
          if (parsed.t2NvScore !== undefined) setT2NvScore(parsed.t2NvScore);
          if (parsed.t2OtherTaskCount !== undefined) setT2OtherTaskCount(parsed.t2OtherTaskCount);
        } catch {
          // ignore
        }
      }

      // Cuộc họp chung
      const dateCommon = dossierData.meetingDate || evalData.meetingDate;
      setMeetingDate(dateCommon ? dateCommon.split("T")[0] : "");
      setAttendeeCount(dossierData.attendeeCount || evalData.attendeeCount || precheckData.totalStaff);
      setTotalStaffCount(evalData.totalStaffCount || precheckData.totalStaff);
      setAbsentCount(dossierData.absentCount || 0);
      setVoteRatioQuality(evalData.voteRatio || 100);

      // Bộ File Scan Minh chứng
      setScannedCollectiveReportUrl(dossierData.scannedCollectiveReportUrl || "");
      setScannedProposalUrl(dossierData.scannedProposalUrl || "");
      setScannedIndividualMinutesUrl(dossierData.scannedIndividualMinutesUrl || "");
      setScannedQualityMinutesUrl(dossierData.scannedQualityMinutesUrl || "");
      setScannedMinutesUrl(dossierData.scannedMinutesUrl || "");
      setScannedSummaryListUrl(dossierData.scannedSummaryListUrl || "");

      // Số hóa Báo cáo thành tích tập thể & Lịch sử thi đua
      if (dossierData.collectiveReportJson) {
        try {
          const parsed = JSON.parse(dossierData.collectiveReportJson);
          setCollectiveReport((prev) => ({
            ...prev,
            ...parsed,
          }));
        } catch {
          // ignore parse error
        }
      }

      // Bình xét thi đua
      setProposalNumber(dossierData.proposalNumber || `.../TTr-${deptId}`);
      setProposalDate(dossierData.proposalDate ? dossierData.proposalDate.split("T")[0] : "");
      setUnitTitleProposed(dossierData.unitTitleProposed || "TITLE_LDXS_TT");
      setMeetingMinutesNumber(dossierData.meetingMinutesNumber || `.../BB-FIT`);
      if (dossierData.nominations && dossierData.nominations.length > 0) {
        setNominations(dossierData.nominations);
      } else if (staffEvals && staffEvals.length > 0) {
        const derived: EmulationNominationDto[] = staffEvals.map((s) => ({
          userId: s.userId,
          personalId: s.personalId || "",
          userFullName: s.fullName || "",
          nominationType: "INDIVIDUAL",
          awardTitle: s.registeredTitles?.[0] || "TITLE_LDTT_CN",
          voteCount: s.selfRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU" ? 1 : 0,
          voteTotal: 1,
          votePercentage: 100,
          isRecommended: s.isEligibleForEmulation ?? true,
          note: s.selfRating || "",
        }));
        setNominations(derived);
      } else {
        setNominations([]);
      }

      setHasExceptionExplanation(dossierData.hasExceptionExplanation || false);
      setExceptionExplanationText(dossierData.exceptionExplanationText || "");
      setExceptionAttachmentUrl(dossierData.exceptionAttachmentUrl || "");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Chưa thể lấy thông tin đánh giá & thi đua đơn vị";
      toast.error(msg);
    }
  };

  useEffect(() => {
    if (selectedPeriodId && selectedDeptId) {
      loadData(selectedPeriodId, selectedDeptId);
    }
  }, [selectedPeriodId, selectedDeptId]);

  // Helper format human-readable title
  const formatAwardTitle = (title?: string) => {
    if (!title) return "—";
    switch (title.toUpperCase()) {
      case "TITLE_LDTT_CN":
        return "Lao động tiên tiến (Cá nhân)";
      case "TITLE_CSTDCS":
      case "TITLE_CSTĐCS":
        return "Chiến sĩ thi đua cơ sở";
      case "TITLE_LDTT_TT":
        return "Tập thể Lao động tiên tiến";
      case "TITLE_LDXS_TT":
        return "Tập thể Lao động xuất sắc";
      case "TITLE_BK_BCT_TT":
        return "Bằng khen Bộ Công Thương (Tập thể)";
      case "TITLE_BK_TTCP_TT":
        return "Bằng khen Thủ tướng Chính phủ (Tập thể)";
      case "NONE":
        return "Không đề xuất";
      default:
        return title;
    }
  };

  // Realtime calculation of CSTĐCS nominations and LĐTT
  const cstdcsNominatedCount = nominations.filter(
    (n) =>
      (n.awardTitle?.toUpperCase() === "TITLE_CSTĐCS" || n.awardTitle?.toUpperCase() === "TITLE_CSTDCS") &&
      n.isRecommended
  ).length;

  const nominatedLdttCount = nominations.filter(
    (n) => n.awardTitle?.toUpperCase().includes("LDTT") && n.isRecommended
  ).length;

  const totalEligibleLdtt = Math.max(
    precheck?.eligibleLdttCount ?? 0,
    dossier?.totalEligibleLdtt ?? 0,
    nominatedLdttCount
  );

  // Quota = floor(LĐTT * 15%), nếu dưới 7 LĐTT thì trần = 0 (theo CV 882)
  const cstdcsQuota =
    precheck?.cstdcsQuota && precheck.cstdcsQuota > 0
      ? precheck.cstdcsQuota
      : totalEligibleLdtt >= 7
      ? Math.floor((totalEligibleLdtt * 15) / 100)
      : 0;

  const isCeilingExceeded = cstdcsNominatedCount > cstdcsQuota || (totalEligibleLdtt < 7 && cstdcsNominatedCount > 0);

  const handleToggleNomination = (index: number) => {
    setNominations((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], isRecommended: !updated[index].isRecommended };
      return updated;
    });
  };

  const handleUpdateVote = (index: number, count: number, total: number) => {
    setNominations((prev) => {
      const updated = [...prev];
      const percentage = total > 0 ? (count * 100) / total : 0;
      updated[index] = {
        ...updated[index],
        voteCount: count,
        voteTotal: total,
        votePercentage: Math.round(percentage * 10) / 10,
      };
      return updated;
    });
  };

  const handleSetAwardTitle = (index: number, title: string) => {
    setNominations((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], awardTitle: title };
      return updated;
    });
  };

  const buildEvaluationRequestDto = (): UnitEvaluationRequestDto => {
    const reportData = {
      reportKetQua1,
      reportKetQua2,
      reportKetQua3,
      reportKetQua4,
      reportTonTai,
      reportNguyenNhan,
      reportPhuongHuong,
      tuXepLoai: proposedRating,
    };

    const criteriaData = {
      t1: t1Score,
      t2: t2Score,
      t3: t3Score,
      t4: t4Score,
      t5: t5Score,
      t2VcScore,
      t2NvScore,
      t2OtherTaskCount,
      scoreTieuChi1,
      scoreTieuChi2,
      totalScore100,
    };

    return {
      periodId: selectedPeriodId,
      departmentId: selectedDeptId,
      workReportSummary: JSON.stringify(reportData),
      criteriaScoresJson: JSON.stringify(criteriaData),
      totalSelfScore: totalScore100,
      proposedRating,
      meetingMinutesSummary: `Cuộc họp tại ${meetingLocation}. Chủ trì: ${meetingChairman}, Thư ký: ${meetingSecretary}. Biểu quyết thống nhất xếp loại: ${voteRatioQuality}%.`,
      meetingDate: meetingDate || undefined,
      attendeeCount,
      totalStaffCount: totalStaffCount || precheck?.totalStaff || 0,
      voteRatio: voteRatioQuality,
    };
  };

  const buildDossierRequestDto = (): EmulationDossierRequestDto => {
    return {
      periodId: selectedPeriodId,
      departmentId: selectedDeptId,
      proposalNumber,
      proposalDate: proposalDate || undefined,
      unitTitleProposed,
      meetingMinutesNumber,
      meetingDate: meetingDate || undefined,
      attendeeCount,
      absentCount,
      nominations,
      hasExceptionExplanation: isCeilingExceeded ? hasExceptionExplanation : false,
      exceptionExplanationText: isCeilingExceeded ? exceptionExplanationText : undefined,
      exceptionAttachmentUrl: isCeilingExceeded ? exceptionAttachmentUrl : undefined,
      scannedCollectiveReportUrl,
      scannedProposalUrl,
      scannedIndividualMinutesUrl,
      scannedQualityMinutesUrl,
      scannedMinutesUrl,
      scannedSummaryListUrl,
      collectiveReportJson: JSON.stringify(collectiveReport),
    };
  };

  const handleSaveDraft = async () => {
    if (!selectedPeriodId || !selectedDeptId) return;
    setSaving(true);
    try {
      await Promise.all([
        evaluationApi.saveUnitEvaluationDraft(buildEvaluationRequestDto()),
        evaluationApi.saveEmulationDossierDraft(buildDossierRequestDto()),
      ]);
      toast.success("Lưu thành công toàn bộ hồ sơ Đánh giá & Bình xét đơn vị!");
      await loadData(selectedPeriodId, selectedDeptId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi lưu bản nháp";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPeriodId || !selectedDeptId) return;
    if (
      !scannedMinutesUrl.trim() &&
      !scannedProposalUrl.trim() &&
      !scannedQualityMinutesUrl.trim() &&
      !scannedCollectiveReportUrl.trim() &&
      !scannedIndividualMinutesUrl.trim() &&
      !scannedSummaryListUrl.trim()
    ) {
      toast.error("Bắt buộc phải đính kèm các bản scan minh chứng có chữ ký xác nhận của đơn vị!");
      return;
    }
    if (isCeilingExceeded && (!hasExceptionExplanation || !exceptionExplanationText.trim())) {
      toast.error(
        `Số lượng CSTĐCS đề xuất (${cstdcsNominatedCount}) vượt trần quy định (${cstdcsQuota}). Bắt buộc phải đính kèm văn bản giải trình đặc cách theo CV 882!`
      );
      return;
    }

    setSaving(true);
    try {
      await evaluationApi.saveUnitEvaluationDraft(buildEvaluationRequestDto());
      const submitted = await evaluationApi.submitEmulationDossier(buildDossierRequestDto());
      setDossier(submitted);
      if (submitted.status === "PENDING_COUNCIL_EXCEPTION") {
        toast.info("Đã nộp gói hồ sơ dạng giải trình đặc cách lên Hội đồng Trường!");
      } else {
        toast.success("Nộp chính thức gói hồ sơ Đánh giá & Thi đua cấp Đơn vị thành công!");
      }
      await loadData(selectedPeriodId, selectedDeptId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi nộp hồ sơ";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleExportCollectiveReportWithData = async () => {
    try {
      const now = new Date(proposalDate || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const isLdxs =
        unitTitleProposed === "TITLE_LDXS_TT" ||
        unitTitleProposed.toLowerCase().includes("xuất sắc");
      const templatePath = isLdxs
        ? "/templates/5 Bao cao thanh tich_tap the Lao Dong Xuat sac_template.docx"
        : "/templates/4 Bao cao thanh tich_tap the Lao Dong Tien tien_template.docx";

      const outputFileName = isLdxs
        ? `05_Bao_cao_thanh_tich_tap_the_LDXS_${currentDept?.departmentName || "DonVi"}.docx`
        : `04_Bao_cao_thanh_tich_tap_the_LDTT_${currentDept?.departmentName || "DonVi"}.docx`;

      const dataToMerge: Record<string, unknown> = {
        signDay,
        signMonth,
        signYear,
        departmentName: currentDept?.departmentName || "Khoa Công nghệ Thông tin",
        address: collectiveReport.address || "Số 12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP.HCM",
        phone: collectiveReport.phone || "028 38940390",
        website: collectiveReport.website || "https://fit.iuh.edu.vn",
        establishmentHistory:
          collectiveReport.establishmentHistory ||
          "Được thành lập từ năm 1999, qua hơn 25 năm xây dựng và phát triển vững mạnh.",
        organizationOverview:
          collectiveReport.organizationOverview ||
          `Hiện có ${totalStaffCount || precheck?.totalStaff || 45} cán bộ, giảng viên, nhân viên cơ hữu; 100% đạt chuẩn trình độ theo quy định.`,
        functionsAndTasks:
          collectiveReport.functionsAndTasks ||
          "Thực hiện công tác giảng dạy, nghiên cứu khoa học và phát triển chương trình đào tạo của Nhà trường.",
        tasksResult:
          collectiveReport.tasksResult ||
          reportKetQua2 ||
          "Hoàn thành xuất sắc nhiệm vụ giảng dạy, NCKH và các nhiệm vụ chính trị được giao trong năm học.",
        measuresAndCauses:
          collectiveReport.measuresAndCauses ||
          reportPhuongHuong ||
          "Phát động sâu rộng phong trào thi đua 'Dạy tốt - Học tốt', cải tiến phương pháp quản trị và công nghệ giáo dục.",
        partyPolicyCompliance:
          collectiveReport.partyPolicyCompliance ||
          reportKetQua1 ||
          "100% cán bộ, viên chức và người lao động chấp hành nghiêm túc chủ trương, đường lối của Đảng, pháp luật của Nhà nước.",
        partyAndUnionActivities:
          collectiveReport.partyAndUnionActivities ||
          reportKetQua3 ||
          "Chi bộ Đảng đạt tiêu chuẩn 'Trong sạch, vững mạnh'; Công đoàn và Đoàn thanh niên hoàn thành xuất sắc nhiệm vụ.",
        emulationHistory:
          collectiveReport.emulationHistory && collectiveReport.emulationHistory.length > 0
            ? collectiveReport.emulationHistory
            : [
                {
                  year: "2023 - 2024",
                  title: isLdxs ? "Tập thể Lao động xuất sắc" : "Tập thể Lao động tiên tiến",
                  decisionInfo: "Quyết định số 1520/QĐ-ĐHCN ngày 15/08/2024 của Hiệu trưởng",
                },
              ],
        awardHistory:
          collectiveReport.awardHistory && collectiveReport.awardHistory.length > 0
            ? collectiveReport.awardHistory
            : [
                {
                  year: "2023 - 2024",
                  awardForm: "Giấy khen của Hiệu trưởng",
                  decisionInfo: "Quyết định số 1521/QĐ-ĐHCN ngày 15/08/2024 của Hiệu trưởng",
                },
              ],
      };

      await exportDocxWithData(templatePath, dataToMerge, outputFileName);
      toast.success(
        `Đã xuất thành công Báo cáo thành tích tập thể (${isLdxs ? "Mẫu 05 - LĐXS" : "Mẫu 04 - LĐTT"})`
      );
    } catch (err: unknown) {
      console.error("Lỗi xuất file Word Báo cáo thành tích tập thể:", err);
      toast.error("Không thể xuất file Word Báo cáo thành tích. Vui lòng thử lại!");
    }
  };

  const handleExportToTrinhWithData = async () => {
    try {
      const now = new Date(proposalDate || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const dataToMerge: Record<string, unknown> = {
        departmentName: currentDept?.departmentName || "Khoa Công nghệ Thông tin",
        proposalNumber: proposalNumber || "25/TTr-FIT",
        academicYear: selectedPeriod?.academicYear || "2026 - 2027",
        signDay,
        signMonth,
        signYear,
        unitTitleProposed:
          unitTitleProposed === "TITLE_LDXS_TT"
            ? "Tập thể Lao động Xuất sắc"
            : unitTitleProposed === "TITLE_LDTT_TT"
            ? "Tập thể Lao động Tiên tiến"
            : "Không đề xuất",
        ldttCount: totalEligibleLdtt || 0,
        cstdcsCount: cstdcsNominatedCount || 0,
        bkBoTapThe: unitTitleProposed === "TITLE_LDXS_TT" ? (currentDept?.departmentName || "Khoa Công nghệ Thông tin") : "Không",
        bkBoCaNhan: "Theo danh sách kèm theo",
        cstdBoCount: 0,
      };

      await exportDocxWithData(
        "/templates/1 To Trinh_template.docx",
        dataToMerge,
        `01_ToTrinh_ThiDua_${currentDept?.departmentCode || "DonVi"}.docx`
      );
      toast.success("Xuất file Word Tờ trình số 01 tự động điền dữ liệu thành công!");
    } catch (err: unknown) {
      console.error("Lỗi xuất file Word Tờ trình:", err);
      toast.error("Không thể xuất file Word Tờ trình. Vui lòng thử lại!");
    }
  };

  const handleExportMauBienBanHop = async () => {
    try {
      const now = new Date(meetingDate || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const dataToMerge: Record<string, unknown> = {
        departmentName: currentDept?.departmentName || "Khoa Công nghệ Thông tin",
        academicYear: selectedPeriod?.academicYear || "2026 - 2027",
        meetingDate: meetingDate || `${signDay}/${signMonth}/${signYear}`,
        meetingLocation: meetingLocation || "Văn phòng Khoa",
        totalStaffCount: totalStaffCount || precheck?.totalStaff || 0,
        attendeeCount: attendeeCount || 0,
        absentCount: absentCount || 0,
        meetingChairman: meetingChairman || "Trưởng Đơn vị",
        meetingSecretary: meetingSecretary || "Thư ký Đơn vị",
        signDay,
        signMonth,
        signYear,
      };

      await exportDocxWithData(
        "/templates/05. MauBienbanhop.docx",
        dataToMerge,
        `05_MauBienBanHop_${currentDept?.departmentName || "DonVi"}.docx`
      );
      toast.success("Xuất Mẫu số 05 (Biên bản họp đánh giá cá nhân) thành công!");
    } catch (err: unknown) {
      console.error(err);
      toast.error("Không thể xuất Mẫu số 05. Vui lòng thử lại!");
    }
  };

  const handleExportMauBienBanDanhGiaDonVi = async () => {
    try {
      const now = new Date(meetingDate || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const ratingText =
        proposedRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
          ? "Hoàn thành xuất sắc nhiệm vụ"
          : proposedRating === "HOAN_THANH_TOT_NHIEM_VU"
          ? "Hoàn thành tốt nhiệm vụ"
          : "Hoàn thành nhiệm vụ";

      const dataToMerge: Record<string, unknown> = {
        departmentName: currentDept?.departmentName || "Khoa Công nghệ Thông tin",
        academicYear: selectedPeriod?.academicYear || "2026 - 2027",
        meetingDate: meetingDate || `${signDay}/${signMonth}/${signYear}`,
        meetingLocation: meetingLocation || "Văn phòng Khoa",
        attendeeCount: attendeeCount || 0,
        meetingChairman: meetingChairman || "Trưởng Đơn vị",
        meetingSecretary: meetingSecretary || "Thư ký Đơn vị",
        voteRatioQuality: voteRatioQuality || 100,
        proposedRating: ratingText,
        signDay,
        signMonth,
        signYear,
      };

      await exportDocxWithData(
        "/templates/08. MauBienbanhopdanhgiadonvi.docx",
        dataToMerge,
        `08_MauBienBanHopDanhGiaDonVi_${currentDept?.departmentName || "DonVi"}.docx`
      );
      toast.success("Xuất Mẫu số 08 (Biên bản họp đánh giá đơn vị) thành công!");
    } catch (err: unknown) {
      console.error(err);
      toast.error("Không thể xuất Mẫu số 08. Vui lòng thử lại!");
    }
  };

  const handleExportBienBanThiDuaDonVi = async () => {
    try {
      const now = new Date(meetingDate || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const dataToMerge: Record<string, unknown> = {
        departmentName: currentDept?.departmentName || "Khoa Công nghệ Thông tin",
        academicYear: selectedPeriod?.academicYear || "2026 - 2027",
        meetingDate: meetingDate || `${signDay}/${signMonth}/${signYear}`,
        meetingLocation: meetingLocation || "Văn phòng Khoa",
        meetingChairman: meetingChairman || "Trưởng Đơn vị",
        meetingSecretary: meetingSecretary || "Thư ký Đơn vị",
        unitTitleProposed:
          unitTitleProposed === "TITLE_LDXS_TT"
            ? "Tập thể Lao động Xuất sắc"
            : "Tập thể Lao động Tiên tiến",
        ldttCount: totalEligibleLdtt,
        cstdcsCount: cstdcsNominatedCount,
        signDay,
        signMonth,
        signYear,
      };

      await exportDocxWithData(
        "/templates/2 Bien ban hop thi dua don vi.docx",
        dataToMerge,
        `02_BienBanHopThiDua_${currentDept?.departmentName || "DonVi"}.docx`
      );
      toast.success("Xuất Biên bản họp bình xét thi đua số 02 thành công!");
    } catch (err: unknown) {
      console.error(err);
      toast.error("Không thể xuất Biên bản họp thi đua số 02. Vui lòng thử lại!");
    }
  };

  const handleExportMauBaoCaoCongTac = async () => {
    try {
      const now = new Date(proposalDate || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const dataToMerge: Record<string, unknown> = {
        departmentName: currentDept?.departmentName || "Khoa Công nghệ Thông tin",
        academicYear: selectedPeriod?.academicYear || "2026 - 2027",
        reportKetQua1,
        reportKetQua2,
        reportKetQua3,
        reportKetQua4,
        reportTonTai,
        reportNguyenNhan,
        reportPhuongHuong,
        proposedRating:
          proposedRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
            ? "Hoàn thành xuất sắc nhiệm vụ"
            : "Hoàn thành tốt nhiệm vụ",
        signDay,
        signMonth,
        signYear,
      };

      await exportDocxWithData(
        "/templates/06.MauBaocao.docx",
        dataToMerge,
        `06_MauBaoCaoCongTac_${currentDept?.departmentName || "DonVi"}.docx`
      );
      toast.success("Xuất Mẫu số 06 (Báo cáo công tác tập thể) thành công!");
    } catch (err: unknown) {
      console.error(err);
      toast.error("Không thể xuất Mẫu số 06. Vui lòng thử lại!");
    }
  };

  const handleExportPhieuDanhGiaDonVi = async () => {
    try {
      const now = new Date(proposalDate || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const dataToMerge: Record<string, unknown> = {
        departmentName: currentDept?.departmentName || "Khoa Công nghệ Thông tin",
        academicYear: selectedPeriod?.academicYear || "2026 - 2027",
        t1Score,
        t2Score,
        t3Score,
        t4Score,
        t5Score,
        scoreTieuChi1,
        t2VcScore,
        t2NvScore,
        scoreTieuChi2,
        totalScore100,
        proposedRating:
          proposedRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
            ? "Hoàn thành xuất sắc nhiệm vụ"
            : "Hoàn thành tốt nhiệm vụ",
        signDay,
        signMonth,
        signYear,
      };

      await exportDocxWithData(
        "/templates/07.Phieudanhgiadonvi.docx",
        dataToMerge,
        `07_PhieuDanhGiaDonVi_${currentDept?.departmentName || "DonVi"}.docx`
      );
      toast.success("Xuất Mẫu số 07 (Phiếu tự chấm điểm đơn vị) thành công!");
    } catch (err: unknown) {
      console.error(err);
      toast.error("Không thể xuất Mẫu số 07. Vui lòng thử lại!");
    }
  };

  const handleExportMau04Excel = () => {
    const staffRows = staffEvaluations.map((s, idx) => ({
      stt: idx + 1,
      personalId: s.personalId || "",
      fullName: s.fullName || "",
      departmentName: currentDept?.departmentName || "Khoa Công nghệ Thông tin",
      position: "Viên chức / Giảng viên",
      rating: s.selfRating || "HOAN_THANH_TOT_NHIEM_VU",
      note: s.status === "FINAL_APPROVED" ? "Đã duyệt" : "",
    }));

    exportMau04BangTongHopExcel(
      currentDept?.departmentName || "Khoa Công nghệ Thông tin",
      selectedPeriod?.academicYear || "2026 - 2027",
      staffRows
    );
    toast.success("Xuất file Excel Mẫu 04 - Bảng tổng hợp đánh giá thành công!");
  };

  const handleExportMau03Excel = () => {
    const nomRows = nominations.map((n, idx) => ({
      stt: idx + 1,
      personalId: n.personalId || "",
      fullName: n.userFullName || "",
      isLdtt: !!n.awardTitle?.toUpperCase().includes("LDTT") && n.isRecommended,
      isCstdcs:
        (n.awardTitle?.toUpperCase() === "TITLE_CSTDCS" ||
          n.awardTitle?.toUpperCase() === "TITLE_CSTĐCS") &&
        n.isRecommended,
      votePercentage: n.votePercentage || 100,
      note: n.isRecommended ? "Đề nghị khen thưởng" : "",
    }));

    exportMau03TongHopKhenThuongExcel(
      currentDept?.departmentName || "Khoa Công nghệ Thông tin",
      selectedPeriod?.academicYear || "2026 - 2027",
      nomRows,
      unitTitleProposed
    );
    toast.success("Xuất file Excel Mẫu 03 - Danh sách đề nghị khen thưởng thành công!");
  };

  const handleDownloadMauPhieuBinhXet = () => {
    const link = document.createElement("a");
    link.href = "/templates/Mau phieu binh xet danh hieu thi dua.docx";
    link.download = `Mau_phieu_binh_xet_danh_hieu_thi_dua_${currentDept?.departmentName || "DonVi"}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Đang tải file Word Mẫu phiếu bình xét thi đua (bỏ phiếu kín)!");
  };

  const handleDownloadBaoCaoCstdcs = (nom: EmulationNominationDto) => {
    const link = document.createElement("a");
    link.href = "/templates/6 Bao cao thanh tich danh hieu CSTD Co So.docx";
    link.download = `06_Bao_cao_thanh_tich_CSTDCS_${nom.userFullName || nom.personalId || "CaNhan"}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Đang tải Mẫu 06 Báo cáo thành tích CSTĐCS cho ${nom.userFullName}!`);
  };

  const handleAgreeWithAllSelfRatings = () => {
    const effectiveTotal = attendeeCount || totalStaffCount || precheck?.totalStaff || 10;
    setNominations((prev) =>
      prev.map((n) => ({
        ...n,
        isRecommended: true,
        voteCount: effectiveTotal,
        voteTotal: effectiveTotal,
        votePercentage: 100,
      }))
    );
    toast.success("Đã đồng ý toàn bộ mức tự nhận và đề xuất của cán bộ, viên chức!");
  };

  const isReadOnly = dossier?.status === "SUBMITTED" || dossier?.status === "COUNCIL_APPROVED";

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="h-7 w-7 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">
              Đánh Giá & Bình Xét Thi Đua Cấp Đơn Vị (Giai Đoạn 3)
            </h1>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Quy trình chuẩn: (1) Đánh giá & Bình xét cá nhân → (2) Đánh giá & Thi đua tập thể → (3) Lập Tờ trình & Nộp cấp Trường
          </p>
          <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
            <span>Mã đơn vị: <strong>{currentDept?.departmentCode || selectedDeptId}</strong></span>
            <span>•</span>
            <span>Trạng thái:</span>
            <Badge variant="outline" className="text-[11px] font-semibold text-blue-700 bg-blue-50 border-blue-200">
              {dossier?.status || unitEval?.status || "Bản nháp (DRAFT)"}
            </Badge>
          </div>
        </div>

        {/* Selectors */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Đơn vị:</Label>
            <Select value={selectedDeptId} onValueChange={setSelectedDeptId}>
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder="Chọn đơn vị" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.departmentName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Đợt:</Label>
            <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Chọn đợt" />
              </SelectTrigger>
              <SelectContent>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.academicYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
              <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px] px-1.5 py-0 font-bold">
                Giai đoạn 3
              </Badge>
              <span className="text-xs font-bold text-slate-900">
                Đang ở Giai đoạn: Họp Đơn vị & Lập Tờ trình Thi đua
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Hạn chót nộp hồ sơ cấp Trường: {selectedPeriod?.unitDeadline ? new Date(selectedPeriod.unitDeadline).toLocaleDateString("vi-VN") : "20/07"} 16:00. Bạn đang thực hiện quy trình tuần tự 3 bước tại cấp đơn vị.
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
            Xem toàn bộ 5 giai đoạn
            <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
          </Button>
        </div>
      </div>

      {/* Main Tabs Workflow */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="grid w-full grid-cols-3 bg-muted/70 p-1 rounded-xl">
          <TabsTrigger value="individual" className="flex items-center gap-2 py-2.5">
            <Users className="h-4 w-4" />
            <span className="font-semibold text-xs md:text-sm">Bước 1: Đánh Giá & Thi Đua Cá Nhân</span>
          </TabsTrigger>
          <TabsTrigger value="collective" className="flex items-center gap-2 py-2.5">
            <Building2 className="h-4 w-4" />
            <span className="font-semibold text-xs md:text-sm">Bước 2: Đánh Giá & Thi Đua Tập Thể</span>
          </TabsTrigger>
          <TabsTrigger value="proposal" className="flex items-center gap-2 py-2.5">
            <FileText className="h-4 w-4" />
            <span className="font-semibold text-xs md:text-sm">Bước 3: Lập Tờ Trình & Nộp Cấp Trường</span>
          </TabsTrigger>
        </TabsList>

        {/* ══════════════════════════════════════════════════════════════════
            BƯỚC 1: ĐÁNH GIÁ XẾP LOẠI & BÌNH XÉT THI ĐUA CÁ NHÂN VIÊN CHỨC
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="individual" className="space-y-6 pt-4">
          {/* Card Quota 15% CSTĐCS & Thống kê cá nhân */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="bg-gradient-to-br from-blue-50 to-indigo-50/40 border-blue-200">
              <CardContent className="pt-5 space-y-1">
                <span className="text-xs font-semibold text-blue-900 block">Tổng Số VC & NLĐ Đơn Vị</span>
                <div className="text-2xl font-extrabold text-blue-700">
                  {totalStaffCount || precheck?.totalStaff || staffEvaluations.length} nhân sự
                </div>
                <p className="text-[11px] text-blue-800/80">Thuộc diện đánh giá năm học</p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-emerald-50 to-green-50/40 border-emerald-200">
              <CardContent className="pt-5 space-y-1">
                <span className="text-xs font-semibold text-emerald-900 block">Cá Nhân Đạt Lao Động Tiên Tiến</span>
                <div className="text-2xl font-extrabold text-emerald-700">{totalEligibleLdtt} cá nhân</div>
                <p className="text-[11px] text-emerald-800/80">Cơ sở tính trần 15% CSTĐCS</p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-amber-50 to-orange-50/40 border-amber-200">
              <CardContent className="pt-5 space-y-1">
                <span className="text-xs font-semibold text-amber-900 block">Chỉ Tiêu Trần 15% CSTĐCS</span>
                <div className="text-2xl font-extrabold text-amber-700">{cstdcsQuota} chỉ tiêu</div>
                <p className="text-[11px] text-amber-800/80">
                  {totalEligibleLdtt < 7 ? "Đơn vị < 7 LĐTT → Quota = 0" : "floor(LĐTT × 15%)"}
                </p>
              </CardContent>
            </Card>

            <Card className={isCeilingExceeded ? "bg-red-50 border-red-200" : "bg-purple-50 border-purple-200"}>
              <CardContent className="pt-5 space-y-1">
                <span className="text-xs font-semibold block text-slate-800">Số Lượng CSTĐCS Đề Xuất</span>
                <div className={`text-2xl font-extrabold ${isCeilingExceeded ? "text-red-700" : "text-purple-700"}`}>
                  {cstdcsNominatedCount} / {cstdcsQuota} đề xuất
                </div>
                <Badge
                  variant={isCeilingExceeded ? "destructive" : "default"}
                  className="text-[10px] py-0 px-1.5"
                >
                  {isCeilingExceeded ? "VƯỢT TRẦN / < 7 LĐTT" : "TRONG GIỚI HẠN TRẦN"}
                </Badge>
              </CardContent>
            </Card>
          </div>

          {/* Cảnh báo nếu vượt trần */}
          {isCeilingExceeded && (
            <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900">
                <span className="font-bold">Lưu ý về quy định trần 15% Chiến sĩ thi đua cơ sở (CV 882):</span>
                <div className="mt-0.5">
                  Đơn vị hiện đang đề xuất <strong>{cstdcsNominatedCount}</strong> cá nhân CSTĐCS (vượt mức trần tối đa là <strong>{cstdcsQuota}</strong> chỉ tiêu hoặc đơn vị có dưới 7 LĐTT).
                  Tại <strong>Bước 3</strong>, quý đơn vị bắt buộc phải đính kèm <strong>Văn bản giải trình đặc cách</strong> có chữ ký của Trưởng đơn vị để nộp hồ sơ lên Hội đồng Trường xem xét.
                </div>
              </div>
            </div>
          )}

          {/* Bảng Đánh Giá & Bình Xét Cá Nhân */}
          <Card>
            <CardHeader className="pb-3 border-b flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileCheck className="h-5 w-5 text-primary" />
                  Danh Sách Đánh Giá & Bình Xét Thi Đua Cá Nhân Viên Chức (Mẫu 04 & Phiếu Biểu Quyết Kín)
                </CardTitle>
                <CardDescription>
                  Ghi nhận mức tự nhận, xếp loại của đơn vị, danh hiệu đề xuất (LĐTT / CSTĐCS) và kết quả bỏ phiếu biểu quyết kín tại phòng họp
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadMauPhieuBinhXet}
                  className="h-8 text-xs bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-300 font-medium"
                  title="In phiếu để phát cho cuộc họp bỏ phiếu kín trực tiếp tại đơn vị"
                >
                  <Printer className="h-3.5 w-3.5 mr-1 text-slate-600" />
                  In Phiếu Bầu Kín (Word)
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportMau04Excel}
                  className="h-8 text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300 font-medium"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                  Xuất Excel Mẫu 04 (Đánh giá VC)
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportMauBienBanHop}
                  className="h-8 text-xs bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300 font-medium"
                >
                  <Download className="h-3.5 w-3.5 mr-1 text-blue-600" />
                  Xuất BB Mẫu 05 (Word)
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleAgreeWithAllSelfRatings}
                  disabled={isReadOnly || nominations.length === 0}
                  className="h-8 text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-300 font-semibold"
                >
                  <CheckSquare className="h-3.5 w-3.5 mr-1 text-indigo-600" />
                  Đồng ý toàn bộ mức tự nhận
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs font-semibold text-muted-foreground bg-muted/40">
                      <th className="py-2.5 px-3 w-12 text-center">STT</th>
                      <th className="py-2.5 px-3">Cán bộ / Viên chức</th>
                      <th className="py-2.5 px-3">Mức tự nhận</th>
                      <th className="py-2.5 px-3">Đề xuất Danh hiệu</th>
                      <th className="py-2.5 px-3 text-center">Biểu quyết kín (Đồng ý / Tổng)</th>
                      <th className="py-2.5 px-3 text-center">Tỷ lệ</th>
                      <th className="py-2.5 px-3 text-center">Đề nghị</th>
                      <th className="py-2.5 px-3 text-center">Báo cáo CSTĐCS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-xs">
                    {nominations.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-muted-foreground">
                          <Users className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                          Chưa có dữ liệu đánh giá cá nhân nào được nộp cho đợt này.
                        </td>
                      </tr>
                    ) : (
                      nominations.map((nom, idx) => {
                        const isCstd =
                          nom.awardTitle?.toUpperCase() === "TITLE_CSTDCS" ||
                          nom.awardTitle?.toUpperCase() === "TITLE_CSTĐCS";
                        const isLdtt = nom.awardTitle?.toUpperCase().includes("LDTT");

                        return (
                          <tr key={idx} className="hover:bg-muted/30">
                            <td className="py-2.5 px-3 text-center text-muted-foreground font-medium">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {nom.userFullName}
                              <div className="text-[11px] font-normal text-muted-foreground">
                                {nom.personalId || "VC"}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge
                                variant="outline"
                                className="text-[11px] font-medium bg-slate-50 border-slate-200"
                              >
                                {nom.note === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
                                  ? "Xuất sắc"
                                  : nom.note === "HOAN_THANH_TOT_NHIEM_VU"
                                  ? "Hoàn thành tốt"
                                  : nom.note || "Hoàn thành tốt"}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1.5">
                                <Select
                                  value={
                                    isCstd
                                      ? "TITLE_CSTDCS"
                                      : isLdtt
                                      ? "TITLE_LDTT_CN"
                                      : "NONE"
                                  }
                                  onValueChange={(val) => handleSetAwardTitle(idx, val)}
                                  disabled={isReadOnly}
                                >
                                  <SelectTrigger className="h-7 text-xs w-[170px] bg-white">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="TITLE_LDTT_CN">Lao động tiên tiến</SelectItem>
                                    <SelectItem value="TITLE_CSTDCS">Chiến sĩ thi đua cơ sở</SelectItem>
                                    <SelectItem value="NONE">Không đề xuất danh hiệu</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <Input
                                  type="number"
                                  className="w-14 h-7 text-center text-xs bg-white font-bold"
                                  value={nom.voteCount === 0 ? "" : (nom.voteCount ?? 0)}
                                  placeholder="0"
                                  onChange={(e) =>
                                    handleUpdateVote(
                                      idx,
                                      e.target.value === "" ? 0 : Number(e.target.value),
                                      nom.voteTotal ?? (attendeeCount || 10)
                                    )
                                  }
                                  disabled={isReadOnly}
                                />
                                <span className="text-slate-400">/</span>
                                <Input
                                  type="number"
                                  className="w-14 h-7 text-center text-xs bg-white text-slate-600"
                                  value={nom.voteTotal === 0 ? "" : (nom.voteTotal ?? (attendeeCount || 10))}
                                  placeholder="0"
                                  onChange={(e) =>
                                    handleUpdateVote(
                                      idx,
                                      nom.voteCount ?? 0,
                                      e.target.value === "" ? 0 : Number(e.target.value)
                                    )
                                  }
                                  disabled={isReadOnly}
                                />
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                              {nom.votePercentage ?? 100}%
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={nom.isRecommended}
                                onChange={() => handleToggleNomination(idx)}
                                disabled={isReadOnly}
                                className="h-4 w-4 rounded border-gray-300 text-primary cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {isCstd && nom.isRecommended ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 text-[11px] text-amber-700 hover:text-amber-900 hover:bg-amber-50 px-2"
                                  onClick={() => handleDownloadBaoCaoCstdcs(nom)}
                                  title="Tải Mẫu 06 Báo cáo thành tích Chiến sĩ thi đua cơ sở"
                                >
                                  <Download className="h-3 w-3 mr-1 text-amber-600" />
                                  Mẫu 06 CSTĐCS
                                </Button>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Đính kèm Biên bản họp đánh giá cá nhân (Mẫu 05 Scan) */}
          <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-xl space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm text-blue-900 flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-blue-600" />
                Đính kèm Biên bản họp đánh giá cá nhân (Mẫu 05 có chữ ký của Trưởng đơn vị & Thư ký)
              </div>
              {scannedIndividualMinutesUrl ? (
                <Badge className="bg-emerald-600 text-white text-[11px]">Đã đính kèm file scan</Badge>
              ) : (
                <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50 text-[11px]">Chưa đính kèm</Badge>
              )}
            </div>
            <p className="text-xs text-blue-800/80">
              Sau khi cuộc họp đánh giá cá nhân kết thúc, Thư ký hoặc Trưởng đơn vị tải lên bản scan Biên bản họp Mẫu 05 (kèm chữ ký xác nhận) để lưu vào hồ sơ minh chứng.
            </p>
            <AttachmentUploader
              label="Bản scan Biên bản họp đánh giá cá nhân (Mẫu 05)"
              value={scannedIndividualMinutesUrl}
              onChange={setScannedIndividualMinutesUrl}
              disabled={isReadOnly}
              placeholder="https://storage.iuh.edu.vn/dossiers/2026-2027/bien_ban_hop_mau05_signed.pdf"
              helpText="Hỗ trợ các định dạng file PDF, DOCX, PNG, JPG (tối đa 20MB)."
            />
          </div>

          {/* Chuyển sang Bước 2 */}
          <div className="flex justify-end pt-2">
            <Button
              type="button"
              onClick={async () => {
                await handleSaveDraft();
                handleTabChange("collective");
              }}
              className="bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-2 text-xs font-semibold shadow-sm px-4 py-2"
            >
              <span>Lưu & Tiếp tục sang Bước 2: Đánh Giá & Thi Đua Tập Thể</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            BƯỚC 2: ĐÁNH GIÁ CHẤT LƯỢNG & BÌNH XÉT THI ĐUA TẬP THỂ ĐƠN VỊ
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="collective" className="space-y-6 pt-4">
          {/* Card Khống chế kỷ luật & Điểm tổng hợp */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="bg-gradient-to-br from-blue-50 to-indigo-50/40 border-blue-200">
              <CardContent className="pt-5 space-y-1">
                <span className="text-xs font-semibold text-blue-900 block">Tổng Điểm Tự Đánh Giá (Mẫu 07)</span>
                <div className="text-3xl font-extrabold text-blue-700">{totalScore100} / 100 điểm</div>
                <p className="text-[11px] text-blue-800/80">
                  Tiêu chí I (100đ): {scoreTieuChi1}đ | Tiêu chí II (100đ): {scoreTieuChi2}đ
                </p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-amber-50 to-orange-50/40 border-amber-200">
              <CardContent className="pt-5 space-y-1">
                <span className="text-xs font-semibold text-amber-900 block">Đề Xuất Mức Xếp Loại Đơn Vị</span>
                <div className="text-lg font-bold text-amber-800">
                  {proposedRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
                    ? "Hoàn thành xuất sắc nhiệm vụ"
                    : proposedRating === "HOAN_THANH_TOT_NHIEM_VU"
                    ? "Hoàn thành tốt nhiệm vụ"
                    : proposedRating === "HOAN_THANH_NHIEM_VU"
                    ? "Hoàn thành nhiệm vụ"
                    : "Không hoàn thành nhiệm vụ"}
                </div>
                <p className="text-[11px] text-amber-800/80">Căn cứ theo điểm tự chấm và kết quả toàn đơn vị</p>
              </CardContent>
            </Card>

            <Card className={precheck?.isRatingCapped ? "bg-red-50 border-red-200" : "bg-emerald-50 border-emerald-200"}>
              <CardContent className="pt-5 space-y-1">
                <span className="text-xs font-semibold block text-slate-700">Tình Hình Kỷ Luật Trong Năm</span>
                <div className="text-sm font-bold flex items-center gap-1.5">
                  {precheck?.isRatingCapped ? (
                    <>
                      <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
                      <span className="text-red-700">Có kỷ luật ({precheck.maxDisciplineSeverity})</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span className="text-emerald-700">Không có cá nhân bị kỷ luật</span>
                    </>
                  )}
                </div>
                {precheck?.isRatingCapped && (
                  <p className="text-[11px] text-red-600 leading-tight">{precheck.capReason}</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Mẫu 07: Phiếu tự đánh giá xếp loại đơn vị */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <CheckSquare className="h-5 w-5 text-primary" />
                    Phiếu Tự Đánh Giá, Xếp Loại Chất Lượng Đơn Vị (Mẫu số 07)
                  </CardTitle>
                  <CardDescription>
                    Bộ tiêu chí chấm điểm chuẩn theo Quyết định 3122/QĐ-ĐHCN của Hiệu trưởng
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExportPhieuDanhGiaDonVi}
                    className="h-8 text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200"
                  >
                    <Download className="h-3.5 w-3.5 mr-1 text-blue-600" />
                    Xuất Mẫu 07 (Word)
                  </Button>
                  <Badge variant="secondary" className="text-xs">Thang điểm 100</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-5">
              {/* Tiêu chí I */}
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-slate-100 p-2.5 rounded-lg">
                  <span className="font-bold text-sm text-slate-800">
                    TIÊU CHÍ I: TIÊU CHÍ CHUNG (Tối đa 100 điểm)
                  </span>
                  <Badge variant="outline" className="font-bold text-blue-700 bg-white">
                    {scoreTieuChi1} / 100 điểm
                  </Badge>
                </div>

                <div className="space-y-3 pl-2 text-xs">
                  <div className="flex items-center justify-between gap-4 p-2.5 border rounded-lg hover:bg-slate-50/50">
                    <span className="text-slate-700 leading-relaxed">
                      1. Nội bộ đoàn kết, gương mẫu chấp hành chủ trương, đường lối của Đảng, chính sách, pháp luật của Nhà nước, nội quy, quy định của Nhà trường (tối đa 20đ)
                    </span>
                    <Input
                      type="number"
                      max={20}
                      min={0}
                      value={t1Score}
                      onChange={(e) => setT1Score(Math.min(20, Math.max(0, Number(e.target.value))))}
                      className="w-20 text-center font-bold text-xs h-8 bg-white"
                      disabled={isReadOnly}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 p-2.5 border rounded-lg hover:bg-slate-50/50">
                    <span className="text-slate-700 leading-relaxed">
                      2. Thực hiện tốt các quy định của nhà nước về thực hành tiết kiệm, chống lãng phí; phòng, chống tham nhũng. Thực hiện đúng và đầy đủ Quy chế Tổ chức và Hoạt động (tối đa 20đ)
                    </span>
                    <Input
                      type="number"
                      max={20}
                      min={0}
                      value={t2Score}
                      onChange={(e) => setT2Score(Math.min(20, Math.max(0, Number(e.target.value))))}
                      className="w-20 text-center font-bold text-xs h-8 bg-white"
                      disabled={isReadOnly}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 p-2.5 border rounded-lg hover:bg-slate-50/50">
                    <span className="text-slate-700 leading-relaxed">
                      3. Tích cực tham gia các hoạt động của Nhà trường; thực hiện tốt cải cách hành chính; thực hiện tốt việc “Học tập và làm theo tư tưởng Hồ Chí Minh” (tối đa 20đ)
                    </span>
                    <Input
                      type="number"
                      max={20}
                      min={0}
                      value={t3Score}
                      onChange={(e) => setT3Score(Math.min(20, Math.max(0, Number(e.target.value))))}
                      className="w-20 text-center font-bold text-xs h-8 bg-white"
                      disabled={isReadOnly}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 p-2.5 border rounded-lg hover:bg-slate-50/50">
                    <span className="text-slate-700 leading-relaxed">
                      4. Chấp hành tốt kỷ cương, kỷ luật, nâng cao hiệu quả thời gian làm việc của viên chức, người lao động theo Quy chế làm việc của Nhà trường và đơn vị (tối đa 20đ)
                    </span>
                    <Input
                      type="number"
                      max={20}
                      min={0}
                      value={t4Score}
                      onChange={(e) => setT4Score(Math.min(20, Math.max(0, Number(e.target.value))))}
                      className="w-20 text-center font-bold text-xs h-8 bg-white"
                      disabled={isReadOnly}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 p-2.5 border rounded-lg hover:bg-slate-50/50">
                    <span className="text-slate-700 leading-relaxed">
                      5. Phối hợp tốt với các đơn vị có liên quan trong việc thực hiện chức trách, nhiệm vụ (tối đa 20đ)
                    </span>
                    <Input
                      type="number"
                      max={20}
                      min={0}
                      value={t5Score}
                      onChange={(e) => setT5Score(Math.min(20, Math.max(0, Number(e.target.value))))}
                      className="w-20 text-center font-bold text-xs h-8 bg-white"
                      disabled={isReadOnly}
                    />
                  </div>
                </div>
              </div>

              {/* Tiêu chí II */}
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-slate-100 p-2.5 rounded-lg">
                  <span className="font-bold text-sm text-slate-800">
                    TIÊU CHÍ II: KẾT QUẢ ĐÁNH GIÁ VC, NLĐ VÀ THỰC HIỆN NHIỆM VỤ (Tối đa 100 điểm)
                  </span>
                  <Badge variant="outline" className="font-bold text-blue-700 bg-white">
                    {scoreTieuChi2} / 100 điểm
                  </Badge>
                </div>

                <div className="space-y-3 pl-2 text-xs">
                  {/* II.1 */}
                  <div className="p-3 border rounded-lg space-y-2">
                    <div className="font-semibold text-slate-800">
                      1. Kết quả đánh giá xếp loại của Viên chức, Người lao động (Tối đa 60 điểm):
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <label className="flex items-start gap-2 p-2 border rounded cursor-pointer hover:bg-muted/30">
                        <input
                          type="radio"
                          name="t2VcScore"
                          value={60}
                          checked={t2VcScore === 60}
                          onChange={() => setT2VcScore(60)}
                          disabled={isReadOnly}
                          className="mt-0.5"
                        />
                        <span>100% HTNV trở lên + ≥ 70% HTTNV + có HTXSNV (<strong>60 điểm</strong>)</span>
                      </label>
                      <label className="flex items-start gap-2 p-2 border rounded cursor-pointer hover:bg-muted/30">
                        <input
                          type="radio"
                          name="t2VcScore"
                          value={50}
                          checked={t2VcScore === 50}
                          onChange={() => setT2VcScore(50)}
                          disabled={isReadOnly}
                          className="mt-0.5"
                        />
                        <span>100% HTNV trở lên + ≥ 60% HTTNV trở lên (<strong>50 điểm</strong>)</span>
                      </label>
                      <label className="flex items-start gap-2 p-2 border rounded cursor-pointer hover:bg-muted/30">
                        <input
                          type="radio"
                          name="t2VcScore"
                          value={30}
                          checked={t2VcScore === 30}
                          onChange={() => setT2VcScore(30)}
                          disabled={isReadOnly}
                          className="mt-0.5"
                        />
                        <span>Có cá nhân bị Khiển trách hoặc Không HTNV (<strong>30 điểm</strong>)</span>
                      </label>
                      <label className="flex items-start gap-2 p-2 border rounded cursor-pointer hover:bg-muted/30">
                        <input
                          type="radio"
                          name="t2VcScore"
                          value={0}
                          checked={t2VcScore === 0}
                          onChange={() => setT2VcScore(0)}
                          disabled={isReadOnly}
                          className="mt-0.5"
                        />
                        <span>Có cá nhân bị kỷ luật từ Cảnh cáo trở lên (<strong>0 điểm</strong>)</span>
                      </label>
                    </div>
                  </div>

                  {/* II.2 */}
                  <div className="p-3 border rounded-lg space-y-2">
                    <div className="font-semibold text-slate-800">
                      2. Mức độ hoàn thành chỉ tiêu, nhiệm vụ được giao (Tối đa 30 điểm):
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <label className="flex items-start gap-2 p-2 border rounded cursor-pointer hover:bg-muted/30">
                        <input
                          type="radio"
                          name="t2NvScore"
                          value={30}
                          checked={t2NvScore === 30}
                          onChange={() => setT2NvScore(30)}
                          disabled={isReadOnly}
                          className="mt-0.5"
                        />
                        <span>Hoàn thành ≥ 100% chỉ tiêu, đúng tiến độ (<strong>30 điểm</strong>)</span>
                      </label>
                      <label className="flex items-start gap-2 p-2 border rounded cursor-pointer hover:bg-muted/30">
                        <input
                          type="radio"
                          name="t2NvScore"
                          value={25}
                          checked={t2NvScore === 25}
                          onChange={() => setT2NvScore(25)}
                          disabled={isReadOnly}
                          className="mt-0.5"
                        />
                        <span>Hoàn thành 100% chỉ tiêu (≥ 70% đúng tiến độ) (<strong>25 điểm</strong>)</span>
                      </label>
                      <label className="flex items-start gap-2 p-2 border rounded cursor-pointer hover:bg-muted/30">
                        <input
                          type="radio"
                          name="t2NvScore"
                          value={20}
                          checked={t2NvScore === 20}
                          onChange={() => setT2NvScore(20)}
                          disabled={isReadOnly}
                          className="mt-0.5"
                        />
                        <span>Hoàn thành 100% chỉ tiêu (≥ 50% đúng tiến độ) (<strong>20 điểm</strong>)</span>
                      </label>
                    </div>
                  </div>

                  {/* II.3 */}
                  <div className="flex items-center justify-between gap-4 p-3 border rounded-lg">
                    <div>
                      <div className="font-semibold text-slate-800">
                        3. Thực hiện nhiệm vụ khác (Hội nghị, hội thảo, đề án, phục vụ cộng đồng được duyệt):
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        Quy đổi: 01 nhiệm vụ = 2 điểm (Tối đa 10 điểm = 5 nhiệm vụ)
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        max={5}
                        min={0}
                        value={t2OtherTaskCount}
                        onChange={(e) => setT2OtherTaskCount(Math.min(5, Math.max(0, Number(e.target.value))))}
                        className="w-16 text-center font-bold text-xs h-8 bg-white"
                        disabled={isReadOnly}
                      />
                      <span className="text-xs text-muted-foreground">nhiệm vụ = <strong>{Math.min(10, t2OtherTaskCount * 2)} điểm</strong></span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Mẫu 06: Báo cáo kết quả công tác của đơn vị */}
          <Card>
            <CardHeader className="pb-3 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  Báo Cáo Kết Quả Công Tác Của Đơn Vị (Mẫu số 06)
                </CardTitle>
                <CardDescription>
                  Báo cáo chính thức tổng kết công tác năm học theo biểu mẫu ban hành của Nhà trường
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={handleExportMauBaoCaoCongTac}
                className="h-8 text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 self-start sm:self-auto"
              >
                <Download className="h-3.5 w-3.5 mr-1 text-indigo-600" />
                Xuất Mẫu 06 (Word)
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 pt-5 text-xs">
              <div className="space-y-1.5">
                <Label className="font-semibold text-slate-800">
                  I.1. Việc chấp hành chủ trương, đường lối của Đảng, pháp luật của Nhà nước, nội quy, quy chế làm việc:
                </Label>
                <Textarea
                  rows={2}
                  value={reportKetQua1}
                  onChange={(e) => setReportKetQua1(e.target.value)}
                  disabled={isReadOnly}
                  className="bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="font-semibold text-slate-800">
                  I.2. Kết quả thực hiện nhiệm vụ công tác năm học (Đào tạo, NCKH, hợp tác quốc tế...):
                </Label>
                <Textarea
                  rows={3}
                  value={reportKetQua2}
                  onChange={(e) => setReportKetQua2(e.target.value)}
                  disabled={isReadOnly}
                  className="bg-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="font-semibold text-slate-800">
                    I.3. Đóng góp vào công việc chung, tác động ngành:
                  </Label>
                  <Textarea
                    rows={2}
                    value={reportKetQua3}
                    onChange={(e) => setReportKetQua3(e.target.value)}
                    disabled={isReadOnly}
                    className="bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-semibold text-slate-800">
                    I.4. Tỷ lệ các mức độ đánh giá của bộ môn/tổ trực thuộc:
                  </Label>
                  <Textarea
                    rows={2}
                    value={reportKetQua4}
                    onChange={(e) => setReportKetQua4(e.target.value)}
                    disabled={isReadOnly}
                    className="bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="font-semibold text-slate-800">
                    II.1. Tồn tại, hạn chế:
                  </Label>
                  <Textarea
                    rows={2}
                    value={reportTonTai}
                    onChange={(e) => setReportTonTai(e.target.value)}
                    disabled={isReadOnly}
                    className="bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-semibold text-slate-800">
                    II.2. Nguyên nhân của tồn tại, hạn chế:
                  </Label>
                  <Textarea
                    rows={2}
                    value={reportNguyenNhan}
                    onChange={(e) => setReportNguyenNhan(e.target.value)}
                    disabled={isReadOnly}
                    className="bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="font-semibold text-slate-800">
                  III. Phương hướng, nhiệm vụ công tác năm học tiếp theo:
                </Label>
                <Textarea
                  rows={2}
                  value={reportPhuongHuong}
                  onChange={(e) => setReportPhuongHuong(e.target.value)}
                  disabled={isReadOnly}
                  className="bg-white"
                />
              </div>

              {/* IV. Đề xuất mức xếp loại */}
              <div className="p-4 bg-slate-50 border rounded-lg space-y-2 mt-2">
                <Label className="font-bold text-slate-900 block text-xs">
                  IV. Đề xuất mức xếp loại chất lượng của Đơn vị:
                </Label>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <label className="flex items-center gap-2 p-2.5 bg-white border rounded cursor-pointer">
                    <input
                      type="radio"
                      name="proposedRating"
                      value="HOAN_THANH_XUAT_SAC_NHIEM_VU"
                      checked={proposedRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"}
                      onChange={() => setProposedRating("HOAN_THANH_XUAT_SAC_NHIEM_VU")}
                      disabled={isReadOnly}
                    />
                    <span className="font-semibold text-xs text-emerald-800">Hoàn thành xuất sắc</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 bg-white border rounded cursor-pointer">
                    <input
                      type="radio"
                      name="proposedRating"
                      value="HOAN_THANH_TOT_NHIEM_VU"
                      checked={proposedRating === "HOAN_THANH_TOT_NHIEM_VU"}
                      onChange={() => setProposedRating("HOAN_THANH_TOT_NHIEM_VU")}
                      disabled={isReadOnly}
                    />
                    <span className="font-semibold text-xs text-blue-800">Hoàn thành tốt</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 bg-white border rounded cursor-pointer">
                    <input
                      type="radio"
                      name="proposedRating"
                      value="HOAN_THANH_NHIEM_VU"
                      checked={proposedRating === "HOAN_THANH_NHIEM_VU"}
                      onChange={() => setProposedRating("HOAN_THANH_NHIEM_VU")}
                      disabled={isReadOnly}
                    />
                    <span className="font-semibold text-xs text-amber-800">Hoàn thành nhiệm vụ</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 bg-white border rounded cursor-pointer">
                    <input
                      type="radio"
                      name="proposedRating"
                      value="KHONG_HOAN_THANH_NHIEM_VU"
                      checked={proposedRating === "KHONG_HOAN_THANH_NHIEM_VU"}
                      onChange={() => setProposedRating("KHONG_HOAN_THANH_NHIEM_VU")}
                      disabled={isReadOnly}
                    />
                    <span className="font-semibold text-xs text-red-800">Không hoàn thành</span>
                  </label>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Thông Tin Cuộc Họp & Biên Bản Họp Đơn Vị (Mẫu số 08) */}
          <Card>
            <CardHeader className="pb-3 border-b flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  Thông Tin Cuộc Họp Toàn Thể Đơn Vị (Biên Bản Mẫu Số 08)
                </CardTitle>
                <CardDescription>
                  Thông tin phiên họp trực tiếp đánh giá xếp loại đơn vị, thành phần tham dự và kết quả biểu quyết
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportMauBienBanDanhGiaDonVi}
                  className="h-8 text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200"
                >
                  <Download className="h-3.5 w-3.5 mr-1 text-blue-600" />
                  Xuất BB Mẫu 08 (Word)
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Ngày tổ chức cuộc họp (*):</Label>
                  <Input
                    type="date"
                    value={meetingDate}
                    onChange={(e) => setMeetingDate(e.target.value)}
                    disabled={isReadOnly}
                    className="bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Địa điểm cuộc họp:</Label>
                  <Input
                    value={meetingLocation}
                    onChange={(e) => setMeetingLocation(e.target.value)}
                    disabled={isReadOnly}
                    placeholder="Văn phòng Khoa CNTT"
                    className="bg-white"
                  />
                </div>
              </div>

              {/* Thành phần tham dự */}
              <div className="p-4 bg-muted/20 border rounded-lg space-y-4">
                <div className="font-semibold text-xs text-slate-800">Thành phần tham dự cuộc họp:</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Tổng số cán bộ được triệu tập:</Label>
                    <Input
                      type="number"
                      value={totalStaffCount === 0 ? "" : totalStaffCount}
                      onChange={(e) => setTotalStaffCount(e.target.value === "" ? 0 : Number(e.target.value))}
                      placeholder="0"
                      disabled={isReadOnly}
                      className="bg-white font-bold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Số người có mặt thực tế:</Label>
                    <Input
                      type="number"
                      value={attendeeCount === 0 ? "" : attendeeCount}
                      onChange={(e) => setAttendeeCount(e.target.value === "" ? 0 : Number(e.target.value))}
                      placeholder="0"
                      disabled={isReadOnly}
                      className="bg-white font-bold text-emerald-700"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Số người vắng mặt:</Label>
                    <Input
                      type="number"
                      value={absentCount === 0 ? "" : absentCount}
                      onChange={(e) => setAbsentCount(e.target.value === "" ? 0 : Number(e.target.value))}
                      placeholder="0"
                      disabled={isReadOnly}
                      className="bg-white font-bold text-slate-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Chủ trì cuộc họp (Đ/c, Chức vụ):</Label>
                    <Input
                      value={meetingChairman}
                      onChange={(e) => setMeetingChairman(e.target.value)}
                      disabled={isReadOnly}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Thư ký cuộc họp (Đ/c, Chức vụ):</Label>
                    <Input
                      value={meetingSecretary}
                      onChange={(e) => setMeetingSecretary(e.target.value)}
                      disabled={isReadOnly}
                      className="bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Tỉ lệ biểu quyết xếp loại chất lượng Khoa */}
              <div className="p-4 bg-slate-50 border rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-800">
                    Tỷ lệ biểu quyết tán thành mức xếp loại chất lượng của Đơn vị (%):
                  </Label>
                  <span className="font-extrabold text-blue-700 text-sm">{voteRatioQuality}%</span>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={voteRatioQuality}
                  onChange={(e) => setVoteRatioQuality(Number(e.target.value))}
                  disabled={isReadOnly}
                  className="bg-white w-32"
                />
              </div>
            </CardContent>
          </Card>

          {/* Bình Xét Danh Hiệu Thi Đua Tập Thể (Mẫu 04/05) */}
          <Card>
            <CardHeader className="pb-3 border-b flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" />
                  Đề Xuất Danh Hiệu Thi Đua Cho Tập Thể Đơn Vị (Khoa / Ban / Phòng)
                </CardTitle>
                <CardDescription>
                  Bình xét danh hiệu thường niên cấp Trường hoặc cấp cao trình Bộ Công Thương, Thủ tướng Chính phủ
                </CardDescription>
              </div>
              {unitTitleProposed !== "NONE" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportCollectiveReportWithData}
                  className="h-8 text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 font-semibold"
                >
                  <Download className="h-3.5 w-3.5 mr-1" />
                  Xuất Báo Cáo Thành Tích Tập Thể (Word)
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer ${
                  unitTitleProposed === "TITLE_LDTT_TT" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                }`}>
                  <input
                    type="radio"
                    name="unitTitle"
                    value="TITLE_LDTT_TT"
                    checked={unitTitleProposed === "TITLE_LDTT_TT"}
                    onChange={(e) => setUnitTitleProposed(e.target.value)}
                    disabled={isReadOnly}
                    className="mt-1"
                  />
                  <div>
                    <div className="font-semibold text-sm">Tập thể Lao động tiên tiến</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      100% CB-GV hoàn thành NV + Tối thiểu 70% đạt LĐTT + Không ai bị Cảnh cáo.
                    </div>
                  </div>
                </label>

                <label className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer ${
                  unitTitleProposed === "TITLE_LDXS_TT" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                }`}>
                  <input
                    type="radio"
                    name="unitTitle"
                    value="TITLE_LDXS_TT"
                    checked={unitTitleProposed === "TITLE_LDXS_TT"}
                    onChange={(e) => setUnitTitleProposed(e.target.value)}
                    disabled={isReadOnly}
                    className="mt-1"
                  />
                  <div>
                    <div className="font-semibold text-sm">Tập thể Lao động xuất sắc</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Đạt LĐTT_TT + Có ít nhất 01 cá nhân đạt CSTĐCS + Không ai bị Khiển trách.
                    </div>
                  </div>
                </label>

                <label className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer ${
                  unitTitleProposed === "TITLE_BK_BCT_TT" ? "border-amber-600 bg-amber-50/40" : "border-border hover:bg-muted/50"
                }`}>
                  <input
                    type="radio"
                    name="unitTitle"
                    value="TITLE_BK_BCT_TT"
                    checked={unitTitleProposed === "TITLE_BK_BCT_TT"}
                    onChange={(e) => setUnitTitleProposed(e.target.value)}
                    disabled={isReadOnly}
                    className="mt-1"
                  />
                  <div>
                    <div className="font-semibold text-sm text-amber-900">Bằng khen Bộ Công Thương (Tập thể)</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      02 năm liên tục đạt Tập thể Lao động xuất sắc + Nội bộ đoàn kết, không kỷ luật (Mẫu 10).
                    </div>
                  </div>
                </label>

                <label className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer ${
                  unitTitleProposed === "TITLE_BK_TTCP_TT" ? "border-red-600 bg-red-50/40" : "border-border hover:bg-muted/50"
                }`}>
                  <input
                    type="radio"
                    name="unitTitle"
                    value="TITLE_BK_TTCP_TT"
                    checked={unitTitleProposed === "TITLE_BK_TTCP_TT"}
                    onChange={(e) => setUnitTitleProposed(e.target.value)}
                    disabled={isReadOnly}
                    className="mt-1"
                  />
                  <div>
                    <div className="font-semibold text-sm text-red-900">Bằng khen Thủ tướng Chính phủ (Tập thể)</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Đã có Bằng khen Bộ và 05 năm tiếp theo liên tục đạt Tập thể Lao động xuất sắc (Mẫu 12).
                    </div>
                  </div>
                </label>

                <label className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer ${
                  unitTitleProposed === "NONE" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                }`}>
                  <input
                    type="radio"
                    name="unitTitle"
                    value="NONE"
                    checked={unitTitleProposed === "NONE"}
                    onChange={(e) => setUnitTitleProposed(e.target.value)}
                    disabled={isReadOnly}
                    className="mt-1"
                  />
                  <div>
                    <div className="font-semibold text-sm">Không đề xuất</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Đơn vị chưa đủ điều kiện hoặc không tham gia bình xét tập thể năm nay.
                    </div>
                  </div>
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Card Số Hóa Báo Cáo Thành Tích Tập Thể & Lịch Sử Thi Đua (Mẫu 04 / Mẫu 05) */}
          {unitTitleProposed !== "NONE" && (
            <Card className="border-indigo-200 shadow-xs bg-white">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b">
                <div>
                  <CardTitle className="text-base flex items-center gap-2 text-indigo-950">
                    <History className="h-5 w-5 text-indigo-600" />
                    Báo Cáo Thành Tích Tập Thể ({unitTitleProposed === "TITLE_LDXS_TT" ? "Mẫu 05 - LĐXS" : "Mẫu 04 - LĐTT"}) & Lịch Sử Thi Đua
                  </CardTitle>
                  <CardDescription>
                    Nội dung báo cáo thành tích tập thể và chuỗi dữ liệu lịch sử thi đua khen thưởng của đơn vị qua các năm học.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExportCollectiveReportWithData}
                    className="h-8 text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 shadow-xs font-semibold"
                  >
                    <Sparkles className="h-3.5 w-3.5 mr-1" />
                    Xuất Báo Cáo Điền Sẵn (Word)
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsCollectiveReportOpen(!isCollectiveReportOpen)}
                    className="h-8 w-8 p-0"
                  >
                    {isCollectiveReportOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
              </CardHeader>

              {isCollectiveReportOpen && (
                <CardContent className="space-y-6 pt-4">
                  {/* I. SƠ LƯỢC ĐẶC ĐIỂM, TÌNH HÌNH */}
                  <div className="space-y-3 p-4 bg-slate-50 border rounded-lg">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-indigo-600" />
                      I. Sơ Lược Đặc Điểm, Tình Hình & Chức Năng Nhiệm Vụ
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <Label className="text-xs font-medium">Trụ sở chính:</Label>
                        <Input
                          className="h-8 text-xs bg-white mt-1"
                          value={collectiveReport.address}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, address: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">Điện thoại:</Label>
                        <Input
                          className="h-8 text-xs bg-white mt-1"
                          value={collectiveReport.phone}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, phone: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">Website / Email:</Label>
                        <Input
                          className="h-8 text-xs bg-white mt-1"
                          value={collectiveReport.website}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, website: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                      <div>
                        <Label className="text-xs font-medium">Quá trình thành lập & phát triển:</Label>
                        <Textarea
                          className="text-xs bg-white mt-1 min-h-[60px]"
                          value={collectiveReport.establishmentHistory}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, establishmentHistory: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">Đặc điểm cơ cấu tổ chức & nhân sự:</Label>
                        <Textarea
                          className="text-xs bg-white mt-1 min-h-[60px]"
                          value={collectiveReport.organizationOverview}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, organizationOverview: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs font-medium">Chức năng, nhiệm vụ được giao:</Label>
                      <Input
                        className="h-8 text-xs bg-white mt-1"
                        value={collectiveReport.functionsAndTasks}
                        onChange={(e) => setCollectiveReport({ ...collectiveReport, functionsAndTasks: e.target.value })}
                        disabled={isReadOnly}
                      />
                    </div>
                  </div>

                  {/* II. THÀNH TÍCH ĐẠT ĐƯỢC */}
                  <div className="space-y-3 p-4 bg-slate-50 border rounded-lg">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                      <Award className="h-4 w-4 text-amber-600" />
                      II. Thành Tích Đạt Được Trong Năm Học (Tự động kế thừa từ Mẫu 06)
                    </h4>
                    <div className="space-y-3">
                      <div>
                        <Label className="text-xs font-medium">1. Kết quả thực hiện nhiệm vụ chính trị, chuyên môn, NCKH:</Label>
                        <Textarea
                          className="text-xs bg-white mt-1 min-h-[60px]"
                          value={collectiveReport.tasksResult || reportKetQua2}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, tasksResult: e.target.value })}
                          placeholder="Nhập hoặc kế thừa từ Mục 2 Báo cáo công tác Mẫu 06..."
                          disabled={isReadOnly}
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">2. Những biện pháp hoặc nguyên nhân đạt được thành tích; phong trào thi đua:</Label>
                        <Textarea
                          className="text-xs bg-white mt-1 min-h-[50px]"
                          value={collectiveReport.measuresAndCauses || reportPhuongHuong}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, measuresAndCauses: e.target.value })}
                          placeholder="Nêu biện pháp tổ chức phong trào thi đua..."
                          disabled={isReadOnly}
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs font-medium">3. Thực hiện chủ trương, chính sách Đảng, pháp luật:</Label>
                          <Textarea
                            className="text-xs bg-white mt-1 min-h-[50px]"
                            value={collectiveReport.partyPolicyCompliance || reportKetQua1}
                            onChange={(e) => setCollectiveReport({ ...collectiveReport, partyPolicyCompliance: e.target.value })}
                            disabled={isReadOnly}
                          />
                        </div>
                        <div>
                          <Label className="text-xs font-medium">4. Hoạt động của tổ chức Đảng, đoàn thể:</Label>
                          <Textarea
                            className="text-xs bg-white mt-1 min-h-[50px]"
                            value={collectiveReport.partyAndUnionActivities || reportKetQua3}
                            onChange={(e) => setCollectiveReport({ ...collectiveReport, partyAndUnionActivities: e.target.value })}
                            disabled={isReadOnly}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* III. DANH HIỆU THI ĐUA VÀ HÌNH THỨC KHEN THƯỞNG ĐÃ ĐƯỢC NHẬN */}
                  <div className="space-y-4 p-4 bg-indigo-50/40 border border-indigo-200 rounded-lg">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-2">
                        <History className="h-4 w-4 text-indigo-600" />
                        III. Danh Hiệu Thi Đua & Hình Thức Khen Thưởng Đã Được Nhận (Lịch Sử Thi Đua Đơn Vị)
                      </h4>
                      <Badge variant="outline" className="text-indigo-800 border-indigo-300 bg-white text-xs">
                        Tự động điền vào Bảng III của Mẫu 04/05
                      </Badge>
                    </div>

                    {/* Bảng 1: Danh hiệu thi đua */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">1. Danh hiệu thi đua các năm trước:</span>
                        {!isReadOnly && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs bg-white hover:bg-slate-50 text-indigo-700 border-indigo-200"
                            onClick={() => {
                              setCollectiveReport({
                                ...collectiveReport,
                                emulationHistory: [
                                  ...collectiveReport.emulationHistory,
                                  { year: "2024 - 2025", title: "Tập thể Lao động xuất sắc", decisionInfo: "Quyết định số .../QĐ-ĐHCN ngày ... của Hiệu trưởng" },
                                ],
                              });
                            }}
                          >
                            <Plus className="h-3 w-3 mr-1" /> Thêm năm thi đua
                          </Button>
                        )}
                      </div>
                      <div className="border rounded-md overflow-hidden bg-white">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-100 text-slate-700 font-semibold border-b">
                            <tr>
                              <th className="py-2 px-3 text-center w-28">Năm học</th>
                              <th className="py-2 px-3 text-left w-48">Danh hiệu thi đua</th>
                              <th className="py-2 px-3 text-left">Số, ngày QĐ công nhận; cơ quan ban hành</th>
                              {!isReadOnly && <th className="py-2 px-2 text-center w-12">Xóa</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {collectiveReport.emulationHistory.map((item, idx) => (
                              <tr key={idx} className="hover:bg-slate-50">
                                <td className="p-1.5 text-center">
                                  <Input
                                    className="h-7 text-xs text-center bg-white"
                                    value={item.year}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.emulationHistory];
                                      next[idx].year = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, emulationHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </td>
                                <td className="p-1.5">
                                  <Input
                                    className="h-7 text-xs bg-white font-medium"
                                    value={item.title}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.emulationHistory];
                                      next[idx].title = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, emulationHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </td>
                                <td className="p-1.5">
                                  <Input
                                    className="h-7 text-xs bg-white"
                                    value={item.decisionInfo}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.emulationHistory];
                                      next[idx].decisionInfo = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, emulationHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </td>
                                {!isReadOnly && (
                                  <td className="p-1.5 text-center">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                                      onClick={() => {
                                        const next = collectiveReport.emulationHistory.filter((_, i) => i !== idx);
                                        setCollectiveReport({ ...collectiveReport, emulationHistory: next });
                                      }}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Bảng 2: Hình thức khen thưởng */}
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">2. Hình thức khen thưởng các năm trước:</span>
                        {!isReadOnly && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs bg-white hover:bg-slate-50 text-indigo-700 border-indigo-200"
                            onClick={() => {
                              setCollectiveReport({
                                ...collectiveReport,
                                awardHistory: [
                                  ...collectiveReport.awardHistory,
                                  { year: "2024 - 2025", awardForm: "Giấy khen của Hiệu trưởng", decisionInfo: "Quyết định số .../QĐ-ĐHCN ngày ... của Hiệu trưởng" },
                                ],
                              });
                            }}
                          >
                            <Plus className="h-3 w-3 mr-1" /> Thêm năm khen thưởng
                          </Button>
                        )}
                      </div>
                      <div className="border rounded-md overflow-hidden bg-white">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-100 text-slate-700 font-semibold border-b">
                            <tr>
                              <th className="py-2 px-3 text-center w-28">Năm học</th>
                              <th className="py-2 px-3 text-left w-48">Hình thức khen thưởng</th>
                              <th className="py-2 px-3 text-left">Số, ngày QĐ khen thưởng; cơ quan ban hành</th>
                              {!isReadOnly && <th className="py-2 px-2 text-center w-12">Xóa</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {collectiveReport.awardHistory.map((item, idx) => (
                              <tr key={idx} className="hover:bg-slate-50">
                                <td className="p-1.5 text-center">
                                  <Input
                                    className="h-7 text-xs text-center bg-white"
                                    value={item.year}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.awardHistory];
                                      next[idx].year = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, awardHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </td>
                                <td className="p-1.5">
                                  <Input
                                    className="h-7 text-xs bg-white font-medium"
                                    value={item.awardForm}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.awardHistory];
                                      next[idx].awardForm = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, awardHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </td>
                                <td className="p-1.5">
                                  <Input
                                    className="h-7 text-xs bg-white"
                                    value={item.decisionInfo}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.awardHistory];
                                      next[idx].decisionInfo = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, awardHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </td>
                                {!isReadOnly && (
                                  <td className="p-1.5 text-center">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                                      onClick={() => {
                                        const next = collectiveReport.awardHistory.filter((_, i) => i !== idx);
                                        setCollectiveReport({ ...collectiveReport, awardHistory: next });
                                      }}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
          )}

          {/* Chuyển sang Bước 3 */}
          <div className="flex justify-between items-center pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleTabChange("individual")}
              className="text-xs font-semibold"
            >
              ← Quay lại Bước 1: Đánh giá cá nhân
            </Button>
            <Button
              type="button"
              onClick={async () => {
                await handleSaveDraft();
                handleTabChange("proposal");
              }}
              className="bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-2 text-xs font-semibold shadow-sm px-4 py-2"
            >
              <span>Lưu & Tiếp tục sang Bước 3: Lập Tờ Trình & Nộp Cấp Trường</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            BƯỚC 3: LẬP TỜ TRÌNH, BIÊN BẢN THI ĐUA & NỘP HỒ SƠ CẤP TRƯỜNG
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="proposal" className="space-y-6 pt-4">
          {/* A. Xem Trước Tổng Hợp Đề Nghị Khen Thưởng */}
          <Card className="border-indigo-100 bg-linear-to-br from-indigo-50/40 via-white to-purple-50/30">
            <CardHeader className="pb-3 border-b">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2 text-indigo-950">
                    <Sparkles className="h-5 w-5 text-indigo-600" />
                    Tổng Hợp Đề Nghị Khen Thưởng Của Đơn Vị (Cá Nhân & Tập Thể)
                  </CardTitle>
                  <CardDescription>
                    Toàn bộ danh sách đề xuất đã sẵn sàng để tổng hợp vào Mẫu 03, Biên bản 02 và Tờ trình 01 gửi lên Hội đồng Trường
                  </CardDescription>
                </div>
                <Badge variant="outline" className="bg-white text-indigo-800 border-indigo-200">
                  {currentDept?.departmentName || "Đơn vị"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="text-xs text-muted-foreground block">Danh hiệu Tập thể đề xuất:</span>
                  <div className="text-sm font-bold text-slate-800 mt-1">
                    {formatAwardTitle(unitTitleProposed)}
                  </div>
                </div>
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="text-xs text-muted-foreground block">Cá nhân đạt Lao động tiên tiến:</span>
                  <div className="text-sm font-bold text-emerald-700 mt-1">
                    {totalEligibleLdtt} cá nhân
                  </div>
                </div>
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="text-xs text-muted-foreground block">Chiến sĩ thi đua cơ sở:</span>
                  <div className={`text-sm font-bold mt-1 ${isCeilingExceeded ? "text-red-600" : "text-amber-700"}`}>
                    {cstdcsNominatedCount} / {cstdcsQuota} cá nhân {isCeilingExceeded && "(Vượt trần CV 882)"}
                  </div>
                </div>
              </div>

              {/* Danh sách cá nhân được đề nghị */}
              <div className="border rounded-lg overflow-hidden bg-white text-xs">
                <div className="px-3 py-2 bg-slate-100 font-semibold text-slate-800 border-b flex items-center justify-between">
                  <span>Danh sách cá nhân được đề xuất khen thưởng chính thức:</span>
                  <span className="text-[11px] font-normal text-muted-foreground">
                    ({nominations.filter((n) => n.isRecommended).length} cá nhân)
                  </span>
                </div>
                <div className="max-h-48 overflow-y-auto divide-y">
                  {nominations.filter((n) => n.isRecommended).length === 0 ? (
                    <div className="p-3 text-center text-muted-foreground">Chưa có cá nhân nào được tích chọn đề nghị ở Bước 1.</div>
                  ) : (
                    nominations
                      .filter((n) => n.isRecommended)
                      .map((n, i) => (
                        <div key={i} className="px-3 py-2 flex items-center justify-between hover:bg-slate-50">
                          <div>
                            <span className="font-semibold text-slate-900">{n.userFullName}</span>
                            <span className="text-muted-foreground ml-2">({n.personalId || "VC"})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className={
                                n.awardTitle?.toUpperCase().includes("CSTD")
                                  ? "bg-amber-50 text-amber-800 border-amber-300 font-semibold"
                                  : "bg-blue-50 text-blue-800 border-blue-200"
                              }
                            >
                              {formatAwardTitle(n.awardTitle)}
                            </Badge>
                            <span className="text-slate-500 font-medium">{n.votePercentage || 100}% phiếu</span>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* B. Xuất Trọn Bộ Hồ Sơ Chính Thức Gửi Cấp Trường */}
          <Card className="border-indigo-200 shadow-xs">
            <CardHeader className="pb-3 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Download className="h-5 w-5 text-primary" />
                  Bộ Biểu Mẫu Hồ Sơ Chính Thức Đơn Vị Nộp Cấp Trường (Word & Excel)
                </CardTitle>
                <CardDescription>
                  Xuất khẩu đầy đủ các biểu mẫu tự động điền sẵn dữ liệu để in, trình ký Trưởng đơn vị và đóng dấu mộc
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportMau03Excel}
                  className="h-8 text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold shadow-xs"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                  Xuất Excel Mẫu 03 (Danh sách khen thưởng)
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportBienBanThiDuaDonVi}
                  className="h-8 text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-300 font-semibold shadow-xs"
                >
                  <Download className="h-3.5 w-3.5 mr-1 text-indigo-600" />
                  Xuất Biên Bản Thi Đua (Mẫu 02 Word)
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportToTrinhWithData}
                  className="h-8 text-xs bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300 font-semibold shadow-xs"
                >
                  <Download className="h-3.5 w-3.5 mr-1 text-blue-600" />
                  Xuất Tờ Trình Số 01 (Word)
                </Button>
              </div>
            </CardHeader>
          </Card>

          {/* C. Thông Tin Tờ Trình & Đính Kèm Bộ File Scan Minh Chứng */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base flex items-center gap-2">
                <Send className="h-5 w-5 text-primary" />
                Thông Tin Tờ Trình & Đính Kèm File Scan Minh Chứng Nộp Cấp Trường (*)
              </CardTitle>
              <CardDescription>
                Nhập số hiệu, ngày ký và đính kèm các bản scan minh chứng có chữ ký, mộc của đơn vị trước khi gửi Hội đồng Trường
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pt-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-2 border-b">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Số hiệu tờ trình (*):</Label>
                  <Input
                    placeholder="Ví dụ: 25/TTr-FIT"
                    value={proposalNumber}
                    onChange={(e) => setProposalNumber(e.target.value)}
                    disabled={isReadOnly}
                    className="bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Ngày ký tờ trình (*):</Label>
                  <Input
                    type="date"
                    value={proposalDate}
                    onChange={(e) => setProposalDate(e.target.value)}
                    disabled={isReadOnly}
                    className="bg-white"
                  />
                </div>
              </div>

              {/* Soft-block Explanation Form if ceiling exceeded */}
              {isCeilingExceeded && (
                <div className="p-4 bg-amber-100/70 border border-amber-300 rounded-lg space-y-3">
                  <div className="flex items-center gap-2 text-amber-950 font-bold text-sm">
                    <AlertCircle className="h-5 w-5 text-amber-700 shrink-0" />
                    Cơ chế Soft-block: Bắt buộc đính kèm văn bản giải trình đặc cách để nộp hồ sơ
                  </div>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Đơn vị đề xuất <strong>{cstdcsNominatedCount}</strong> CSTĐCS (vượt chỉ tiêu <strong>{cstdcsQuota}</strong> theo trần 15% hoặc đơn vị có &lt; 7 LĐTT).
                    Hệ thống cho phép nộp hồ sơ chuyển trạng thái <strong>PENDING_COUNCIL_EXCEPTION</strong> nếu có văn bản giải trình đặc cách để Hội đồng Trường xem xét.
                  </p>

                  <div className="space-y-2 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-amber-950">
                      <input
                        type="checkbox"
                        checked={hasExceptionExplanation}
                        onChange={(e) => setHasExceptionExplanation(e.target.checked)}
                        className="h-4 w-4 rounded border-amber-400 text-amber-600"
                        disabled={isReadOnly}
                      />
                      Xác nhận đính kèm văn bản giải trình đặc cách đề xuất CSTĐCS
                    </label>

                    {hasExceptionExplanation && (
                      <div className="space-y-3 pt-2">
                        <div>
                          <Label className="text-xs font-semibold text-amber-950">
                            Nội dung tóm tắt giải trình đặc cách <span className="text-red-500">*</span>:
                          </Label>
                          <Textarea
                            rows={3}
                            placeholder="Nêu rõ lý do đặc cách: cá nhân có thành tích xuất sắc đột xuất, giải thưởng quốc tế, công trình khoa học tiêu biểu..."
                            value={exceptionExplanationText}
                            onChange={(e) => setExceptionExplanationText(e.target.value)}
                            disabled={isReadOnly}
                            className="bg-white text-xs"
                          />
                        </div>
                        <div>
                          <AttachmentUploader
                            label="File văn bản giải trình đặc cách (PDF/Scan)"
                            value={exceptionAttachmentUrl}
                            onChange={setExceptionAttachmentUrl}
                            disabled={isReadOnly}
                            placeholder="https://storage.iuh.edu.vn/giai_trinh_dac_cach.pdf"
                            helpText="Bản scan văn bản giải trình có chữ ký của Trưởng đơn vị kèm minh chứng thành tích."
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Bộ File Scan Minh Chứng */}
              <div className="space-y-4">
                {/* File 1: Tờ trình */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                    <span className="flex items-center justify-center h-6 w-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">1</span>
                    Tờ trình đề nghị thi đua khen thưởng của đơn vị (Mẫu 01 Tờ trình)
                  </div>
                  <AttachmentUploader
                    label="Bản scan Tờ trình số 01 (có chữ ký và đóng dấu của Trưởng đơn vị) (*)"
                    value={scannedProposalUrl}
                    onChange={setScannedProposalUrl}
                    disabled={isReadOnly}
                    required
                    placeholder="https://storage.iuh.edu.vn/dossiers/2026-2027/to_trinh_khen_thuong.pdf"
                    helpText="Văn bản chính thức kính trình Hội đồng Thi đua - Khen thưởng Trường và Hiệu trưởng phê duyệt."
                  />
                </div>

                {/* File 2: Bảng tổng hợp danh sách đề nghị khen thưởng (Mẫu 03) */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                    <span className="flex items-center justify-center h-6 w-6 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">2</span>
                    Bảng tổng hợp danh sách đề nghị khen thưởng của đơn vị (Mẫu 03)
                  </div>
                  <AttachmentUploader
                    label="Bản scan / File Bảng tổng hợp danh sách đề nghị khen thưởng (Mẫu 03) (*)"
                    value={scannedSummaryListUrl}
                    onChange={setScannedSummaryListUrl}
                    disabled={isReadOnly}
                    required
                    placeholder="https://storage.iuh.edu.vn/dossiers/2026-2027/tong_hop_danh_sach_khen_thuong_mau03.xlsx"
                    helpText="Bảng tổng hợp danh sách tập thể và toàn bộ cá nhân đủ điều kiện đề nghị tặng danh hiệu thi đua."
                  />
                </div>

                {/* File 3: Biên bản họp bình xét thi đua (Mẫu 02) */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                    <span className="flex items-center justify-center h-6 w-6 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold">3</span>
                    Biên bản cuộc họp bình xét thi đua của đơn vị (Mẫu 02)
                  </div>
                  <AttachmentUploader
                    label="Bản scan Biên bản họp bình xét thi đua (Mẫu 02) (*)"
                    value={scannedMinutesUrl}
                    onChange={setScannedMinutesUrl}
                    disabled={isReadOnly}
                    required
                    placeholder="https://storage.iuh.edu.vn/dossiers/2026-2027/bien_ban_binh_xet_thi_dua_mau02.pdf"
                    helpText="Biên bản cuộc họp bình xét danh hiệu thi đua, ghi nhận đầy đủ tỷ lệ phiếu bầu."
                  />
                </div>

                {/* File 4: Báo cáo thành tích tập thể */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                    <span className="flex items-center justify-center h-6 w-6 rounded-full bg-amber-100 text-amber-700 text-xs font-bold">4</span>
                    Báo cáo thành tích tập thể ({unitTitleProposed === "TITLE_LDXS_TT" ? "Mẫu 05 - LĐXS" : "Mẫu 04 - LĐTT"})
                  </div>
                  <AttachmentUploader
                    label={`Bản scan Báo cáo thành tích tập thể (${unitTitleProposed === "TITLE_LDXS_TT" ? "Mẫu 05" : "Mẫu 04"} có chữ ký xác nhận của Trưởng đơn vị)`}
                    value={scannedCollectiveReportUrl}
                    onChange={setScannedCollectiveReportUrl}
                    disabled={isReadOnly}
                    placeholder="https://storage.iuh.edu.vn/dossiers/2026-2027/bao_cao_thanh_tich_tap_the.pdf"
                    helpText="Báo cáo thành tích của tập thể đơn vị đề xuất danh hiệu thi đua."
                  />
                </div>

                {/* File 5: Biên bản họp đánh giá cá nhân viên chức (Mẫu 05) */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                    <span className="flex items-center justify-center h-6 w-6 rounded-full bg-cyan-100 text-cyan-700 text-xs font-bold">5</span>
                    Biên bản cuộc họp đánh giá, xếp loại cá nhân viên chức, người lao động (Mẫu 05)
                  </div>
                  <AttachmentUploader
                    label="Bản scan Biên bản cuộc họp đánh giá viên chức (Mẫu 05 có chữ ký Chủ trì & Thư ký)"
                    value={scannedIndividualMinutesUrl}
                    onChange={setScannedIndividualMinutesUrl}
                    disabled={isReadOnly}
                    placeholder="https://storage.iuh.edu.vn/dossiers/2026-2027/bien_ban_danh_gia_vien_chuc_mau05.pdf"
                    helpText="Biên bản cuộc họp đóng góp ý kiến và nhận xét phân loại từng cá nhân viên chức, người lao động thuộc đơn vị."
                  />
                </div>

                {/* File 6: Biên bản họp đánh giá xếp loại đơn vị (Mẫu 08) */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                    <span className="flex items-center justify-center h-6 w-6 rounded-full bg-purple-100 text-purple-700 text-xs font-bold">6</span>
                    Biên bản cuộc họp đánh giá xếp loại chất lượng tập thể đơn vị (Mẫu 08)
                  </div>
                  <AttachmentUploader
                    label="Bản scan Biên bản họp đánh giá đơn vị (Mẫu 08) có chữ ký Chủ tọa & Thư ký"
                    value={scannedQualityMinutesUrl}
                    onChange={setScannedQualityMinutesUrl}
                    disabled={isReadOnly}
                    placeholder="https://storage.iuh.edu.vn/dossiers/2026-2027/bien_ban_danh_gia_don_vi_mau08.pdf"
                    helpText="Biên bản họp đánh giá, xếp loại chất lượng tập thể đơn vị đã ký xác nhận."
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Chuyển & Nộp */}
          <div className="flex justify-between items-center pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleTabChange("collective")}
              className="text-xs font-semibold"
            >
              ← Quay lại Bước 2: Đánh giá tập thể
            </Button>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleSaveDraft}
                disabled={saving || isReadOnly}
                className="flex items-center gap-1.5 text-xs"
              >
                <Save className="h-4 w-4" />
                Lưu Bản Nháp
              </Button>
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={saving || isReadOnly}
                className="bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-1.5 text-xs font-semibold shadow-sm px-5 py-2"
              >
                <Send className="h-4 w-4" />
                Nộp Hồ Sơ Lên Hội Đồng Trường
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Global Footer Actions */}
      <div className="flex items-center justify-between pt-4 border-t bg-white sticky bottom-0 p-4 rounded-xl shadow-sm border z-10">
        <div className="flex items-center gap-2">
          <Badge
            variant={
              dossier?.status === "COUNCIL_APPROVED"
                ? "default"
                : dossier?.status === "PENDING_COUNCIL_EXCEPTION"
                ? "destructive"
                : dossier?.status === "SUBMITTED"
                ? "secondary"
                : "outline"
            }
            className="text-xs px-3 py-1 font-semibold"
          >
            Trạng thái gói hồ sơ: {dossier?.status || "Bản nháp (DRAFT)"}
          </Badge>
          {isReadOnly && (
            <span className="text-xs text-muted-foreground italic">
              (Hồ sơ đã được gửi lên Hội đồng Trường, không thể chỉnh sửa)
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleSaveDraft}
            disabled={saving || isReadOnly}
            className="flex items-center gap-1.5 text-xs"
          >
            <Save className="h-4 w-4" />
            Lưu Toàn Bộ Bản Nháp
          </Button>

          {activeTab === "individual" && (
            <Button
              type="button"
              onClick={async () => {
                await handleSaveDraft();
                handleTabChange("collective");
              }}
              className="bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-1.5 text-xs shadow-sm font-semibold"
            >
              <span>Tiếp tục sang Bước 2: Tập thể Đơn vị</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}

          {activeTab === "collective" && (
            <Button
              type="button"
              onClick={async () => {
                await handleSaveDraft();
                handleTabChange("proposal");
              }}
              className="bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-1.5 text-xs shadow-sm font-semibold"
            >
              <span>Tiếp tục sang Bước 3: Tờ trình & Nộp cấp Trường</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}

          {activeTab === "proposal" && (
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={saving || isReadOnly}
              className="bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-1.5 text-xs shadow-sm font-semibold px-4"
            >
              <Send className="h-4 w-4" />
              Nộp Hồ Sơ Lên Hội Đồng Trường
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
