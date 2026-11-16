import { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Building2,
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
  ArrowLeft,
  Download,
  ListChecks,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Printer,
  Vote,
  Lock,
  FileSignature,
  Pen,
  FolderDown,
  FlaskConical,
  MessageSquareText,
  QrCode,
  StopCircle,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { VotingQrDialog } from "@/components/evaluation/VotingQrDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { cn, getErrorMessage } from "@/lib/utils";
import { UNIT_PROPOSAL_MESSAGES as MSG } from "@/constants/messages-unit-proposal";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import { exportDocxWithData, generateDocxBlobWithData } from "@/lib/docxExportHelper";
import * as XLSX from "xlsx";
import {
  exportMau04BangTongHopExcel,
  exportMau03TongHopKhenThuongExcel,
  generateMau03TongHopKhenThuongExcelBuffer,
} from "@/lib/excelExportHelper";
import { evaluationApi } from "@/features/evaluation/api";
import { isAdmin } from "@/lib/roleUtils";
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
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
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
  accept?: string;
  sampleUrl?: string;
  sampleTitle?: string;
}

function AttachmentUploader({
  label,
  value,
  onChange,
  disabled = false,
  required = false,
  placeholder = "https://storage.iuh.edu.vn/...",
  helpText,
  accept = ".pdf,.docx,.doc,.xlsx,.xls,.png,.jpg,.jpeg",
  sampleUrl,
  sampleTitle,
}: AttachmentUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string>("");

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      toast.error(MSG.fileTooLarge);
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const simulatedUrl = `https://storage.iuh.edu.vn/dossiers/2026-2027/${safeName}`;
    setSelectedFileName(file.name);
    onChange(simulatedUrl);
    toast.success(MSG.attachFileSuccess);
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
          {label} {required && <span className="text-red-600">*</span>}
        </Label>
        <div className="flex items-center gap-2">
          {sampleUrl && (
            <a
              href={sampleUrl}
              download
              className="flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              title={sampleTitle || "Tải file mẫu"}
            >
              <Download className="h-4 w-4" />
              Tải file mẫu
            </a>
          )}
          {!disabled && (
            <button
              type="button"
              onClick={() => setShowUrlInput(!showUrlInput)}
              className="flex items-center gap-1 text-xs text-[#21409A] underline underline-offset-2 hover:text-[#1a347d]"
            >
              <Link2 className="h-4 w-4" />
              {showUrlInput ? "Ẩn URL" : "Nhập URL"}
            </button>
          )}
        </div>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept={accept}
        onChange={handleFileSelect}
        disabled={disabled}
      />

      {value ? (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs">
          <div className="flex items-center gap-2 overflow-hidden">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <div className="truncate">
              <div className="truncate font-semibold text-slate-900">{displayName}</div>
              <div className="truncate text-xs text-emerald-700">{value}</div>
            </div>
          </div>
          {!disabled && (
            <div className="ml-2 flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 bg-white text-xs"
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
                aria-label="Xóa tệp"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div
          onClick={() => !disabled && fileInputRef.current?.click()}
          className={`rounded-lg border border-dashed p-3.5 text-center transition-colors ${
            disabled
              ? "cursor-not-allowed border-slate-200 bg-slate-50"
              : "cursor-pointer border-slate-300 hover:border-primary hover:bg-slate-50"
          }`}
        >
          <UploadCloud className="mx-auto mb-1 h-5 w-5 text-slate-400" />
          <span className="block text-xs font-medium text-slate-700">Chọn file scan</span>
          <span className="mt-0.5 block text-xs text-slate-500">PDF, JPG, PNG · tối đa 20MB</span>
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

      {helpText && <p className="text-xs text-slate-500">{helpText}</p>}
    </div>
  );
}

// Normalize tab key to one of 3 streamlined wizard steps:
// 1. "meeting_individual" (Họp Đơn Vị & Bình Xét Cá Nhân)
// 2. "collective" (Đánh Giá Tập Thể Đơn Vị - Mẫu 07)
// 3. "proposal" (Tổng Hợp Gói CV 882 & Ký Nộp Cấp Trường)
const normalizeTab = (tab: string | null): string => {
  if (!tab) return "meeting_individual";
  if (
    tab === "meeting_individual" ||
    tab === "preparation" ||
    tab === "prepare" ||
    tab === "docs" ||
    tab === "download" ||
    tab === "step1" ||
    tab === "quality" ||
    tab === "evaluation" ||
    tab === "staff" ||
    tab === "individual" ||
    tab === "step2" ||
    tab === "voting" ||
    tab === "ballot" ||
    tab === "meeting" ||
    tab === "step3"
  ) {
    return "meeting_individual";
  }
  if (tab === "unit" || tab === "collective" || tab === "step4") return "collective";
  if (tab === "emulation" || tab === "proposal" || tab === "submit" || tab === "dossier" || tab === "step5") return "proposal";
  return "meeting_individual";
};

export default function UnitEvaluationProposalMasterPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const isDeanOrHead =
    user?.roles?.some(
      (r) =>
        r.name === "TRUONG_KHOA" ||
        r.name === "TRUONG_DON_VI" ||
        r.name === "ADMIN" ||
        r.name === "QUAN_TRI_VIEN_HE_THONG"
    ) || false;
  const isSecretary =
    (user?.roles?.some((r) => r.name === "THU_KY" || r.name === "QUAN_TRI_VIEN_KHOA") &&
      !isDeanOrHead) ||
    false;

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

  // Chữ ký xác nhận của Trưởng đơn vị
  const [unitLeaderSignature, setUnitLeaderSignature] = useState<string>("");
  const [unitLeaderName, setUnitLeaderName] = useState<string>("");
  const [openLeaderSigModal, setOpenLeaderSigModal] = useState<boolean>(false);
  const [openVotingQrModal, setOpenVotingQrModal] = useState<boolean>(false);

  // Trạng thái cuộc họp & phiên bỏ phiếu kín của đơn vị
  const [meetingSessionStatus, setMeetingSessionStatus] = useState<"NOT_STARTED" | "OPEN" | "CLOSED">("NOT_STARTED");
  const [voterProgress, setVoterProgress] = useState<{ voted: number; total: number }>({ voted: 0, total: 0 });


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
  const [meetingLocation, setMeetingLocation] = useState("");
  const [totalStaffCount, setTotalStaffCount] = useState<number>(0);
  const [attendeeCount, setAttendeeCount] = useState<number>(0);
  const [absentCount, setAbsentCount] = useState<number>(0);
  const [meetingChairman, setMeetingChairman] = useState("");
  const [meetingSecretary, setMeetingSecretary] = useState("");
  // Aliases used by the Word/ZIP exports (Mẫu 05/08, Biên bản 02)
  const activePeriod = selectedPeriod;
  const chairmanFullName = meetingChairman;
  const secretaryFullName = meetingSecretary;
  const meetingTime = "08:30";
  const absentWithReasonCount = absentCount;
  const absentWithoutReasonCount = 0;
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
    address: "",
    phone: "",
    website: "",
    establishmentHistory: "",
    organizationOverview: "",
    functionsAndTasks: "",
    tasksResult: "",
    measuresAndCauses: "",
    partyPolicyCompliance: "",
    partyAndUnionActivities: "",
    emulationHistory: [],
    awardHistory: [],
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
      .catch((err) => toast.error(getErrorMessage(err, MSG.loadPeriodsFailed)));

    Promise.all([departmentApi.getAll({ size: 100 }), userApi.getMyInfo()])
      .then(([deptRes, userRes]) => {
        const depts = deptRes.data.result.content || [];
        setDepartments(depts);
        const u = userRes.data.result;
        if (u) {
          if (u.signatureUrl) setUnitLeaderSignature(u.signatureUrl);
          if (u.fullName) setUnitLeaderName(u.fullName);
        }
        const matched = depts.find((d) => d.departmentName === u.departmentName);
        if (matched) {
          setSelectedDeptId(matched.id);
        } else if (depts.length > 0) {
          setSelectedDeptId(depts[0].id);
        }
      })
      .catch(() => toast.error(MSG.loadDepartmentFailed));
  }, []);

  const loadData = async (periodId: string, deptId: string) => {
    if (!periodId || !deptId) return;
    try {
      const [evalData, dossierData, precheckData, staffEvals] = await Promise.all([
        evaluationApi.getUnitEvaluation(periodId, deptId),
        evaluationApi.getEmulationDossier(periodId, deptId),
        evaluationApi.getUnitPrecheckSummary(periodId, deptId),
        evaluationApi.getDepartmentEvaluations(deptId, periodId).catch(() => []),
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

      // Đọc kết quả bỏ phiếu kín từ UnitVotingPage (nếu có)
      const syncKey = `unit_voting_sync_result_${selectedPeriodId}_${deptId}`;
      const syncDataStr = localStorage.getItem(syncKey);
      let syncMap: Record<string, { voteCount: number; voteTotal: number; votePercentage: number }> = {};
      let syncedAttendeeCount = 0;
      if (syncDataStr) {
        try {
          const parsedSync = JSON.parse(syncDataStr);
          syncedAttendeeCount = parsedSync.attendeeCount || 0;
          if (Array.isArray(parsedSync.nominations)) {
            parsedSync.nominations.forEach((item: any) => {
              if (item.personalId) {
                syncMap[item.personalId] = {
                  voteCount: item.voteCount,
                  voteTotal: item.voteTotal,
                  votePercentage: item.votePercentage,
                };
              }
            });
          }
        } catch {
          // ignore
        }
      }

      // Cuộc họp chung
      const dateCommon = dossierData.meetingDate || evalData.meetingDate;
      setMeetingDate(dateCommon ? dateCommon.split("T")[0] : "");
      const defaultStaffCount = (staffEvals && staffEvals.length > 0) ? staffEvals.length : (precheckData.totalStaff || 0);
      const effectiveAttendees = syncedAttendeeCount || dossierData.attendeeCount || evalData.attendeeCount || defaultStaffCount;
      setAttendeeCount(effectiveAttendees);
      setTotalStaffCount(evalData.totalStaffCount || precheckData.totalStaff || defaultStaffCount);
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
        // Áp dụng số phiếu từ UnitVotingPage nếu có
        const updatedNoms = dossierData.nominations.map((n) => {
          const synced = syncMap[n.personalId || ""];
          if (synced) {
            return {
              ...n,
              voteCount: synced.voteCount,
              voteTotal: synced.voteTotal,
              votePercentage: synced.votePercentage,
            };
          }
          return n;
        });
        setNominations(updatedNoms);
      } else if (staffEvals && staffEvals.length > 0) {
        const derived: EmulationNominationDto[] = staffEvals.map((s) => {
          const hasCstdcs =
            s.registeredTitles?.some((t) => t.includes("CSTD") || t.includes("CSTĐCS")) ||
            s.selfRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU";
          const title = hasCstdcs
            ? "TITLE_CSTDCS"
            : s.registeredTitles?.[0] || "TITLE_LDTT_CN";
          const synced = syncMap[s.personalId || ""];
          const vCount = synced ? synced.voteCount : (hasCstdcs ? effectiveAttendees : 0);
          const vTotal = synced ? synced.voteTotal : effectiveAttendees;
          const vPct = synced ? synced.votePercentage : (hasCstdcs ? 100 : 0);
          return {
            userId: s.userId,
            personalId: s.personalId || "",
            userFullName: s.fullName || "",
            nominationType: "INDIVIDUAL",
            awardTitle: title,
            voteCount: vCount,
            voteTotal: vTotal,
            votePercentage: vPct,
            isRecommended: s.isEligibleForEmulation ?? true,
            note: s.selfRating || "",
          };
        });
        setNominations(derived);
      } else {
        setNominations([]);
      }

      setHasExceptionExplanation(dossierData.hasExceptionExplanation || false);
      setExceptionExplanationText(dossierData.exceptionExplanationText || "");
      setExceptionAttachmentUrl(dossierData.exceptionAttachmentUrl || "");

      // Kiểm tra trạng thái phiên họp & tiến độ bỏ phiếu kín
      const sessionKey = `unit_vote_session_${periodId}_${deptId}`;
      const savedSessionStr = localStorage.getItem(sessionKey);
      if (savedSessionStr) {
        try {
          const parsedSession = JSON.parse(savedSessionStr);
          if (parsedSession.status) {
            setMeetingSessionStatus(parsedSession.status);
          }
        } catch {
          // ignore
        }
      } else {
        setMeetingSessionStatus("NOT_STARTED");
      }

      const votersKey = `unit_voters_state_${periodId}_${deptId}`;
      const savedVotersStr = localStorage.getItem(votersKey);
      if (savedVotersStr) {
        try {
          const parsedVoters = JSON.parse(savedVotersStr);
          if (Array.isArray(parsedVoters)) {
            const vCount = parsedVoters.filter((v: any) => v.hasVoted).length;
            setVoterProgress({ voted: vCount, total: parsedVoters.length });
          }
        } catch {
          // ignore
        }
      } else {
        setVoterProgress({ voted: 0, total: staffEvals?.length || defaultStaffCount });
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.loadDataFailed));
    }
  };

  useEffect(() => {
    if (selectedPeriodId && selectedDeptId) {
      loadData(selectedPeriodId, selectedDeptId);
    }
  }, [selectedPeriodId, selectedDeptId]);

  // Helper format human-readable rating
  const formatRating = (rating?: string) => {
    if (!rating) return "—";
    switch (rating) {
      case "HOAN_THANH_XUAT_SAC_NHIEM_VU":
        return "Hoàn thành xuất sắc nhiệm vụ";
      case "HOAN_THANH_TOT_NHIEM_VU":
        return "Hoàn thành tốt nhiệm vụ";
      case "HOAN_THANH_NHIEM_VU":
        return "Hoàn thành nhiệm vụ";
      case "KHONG_HOAN_THANH_NHIEM_VU":
        return "Không hoàn thành nhiệm vụ";
      default:
        return rating;
    }
  };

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


  const handleUpdateVote = (index: number, count: number, total: number) => {
    setNominations((prev) => {
      const updated = [...prev];
      const percentage = total > 0 ? (count * 100) / total : 0;
      const roundedPercent = Math.round(percentage * 10) / 10;
      updated[index] = {
        ...updated[index],
        voteCount: count,
        voteTotal: total,
        votePercentage: roundedPercent,
        isRecommended: roundedPercent >= 70,
      };
      return updated;
    });
  };

  const excelInputRef = useRef<HTMLInputElement>(null);

  const handleSetAwardTitle = (index: number, title: string) => {
    setNominations((prev) => {
      const updated = [...prev];
      const isCstd = title === "TITLE_CSTDCS" || title === "TITLE_CSTĐCS";
      const isLdtt = title === "TITLE_LDTT_CN";
      const curAttendee = Number(attendeeCount) || updated[index].voteTotal || 10;
      const initialVote = isCstd ? (updated[index].voteCount ?? curAttendee) : updated[index].voteCount;
      const initialPercent = isCstd ? Math.round(((initialVote ?? curAttendee) / curAttendee) * 100) : updated[index].votePercentage;

      updated[index] = {
        ...updated[index],
        awardTitle: title,
        isRecommended: isCstd ? (initialPercent ?? 100) >= 70 : isLdtt,
        voteCount: initialVote,
        voteTotal: curAttendee,
        votePercentage: initialPercent,
      };
      return updated;
    });
  };

  // Xuất trọn gói toàn bộ hồ sơ thi đua (.ZIP) theo CV 882 nộp về Trường
  const handleDownloadAllZipPackage = async () => {
    try {
      toast.info(MSG.zipStarting);
      const zip = new JSZip();
      const deptName = currentDept?.departmentName || "DonVi";
      const year = activePeriod?.academicYear || "2026-2027";
      const cleanDeptName = deptName.replace(/[^a-zA-Z0-9_\u00C0-\u1EF9]/g, "_");

      // 1. Tờ trình số 01 (Word)
      try {
        const now = new Date(proposalDate || Date.now());
        const signDay = String(now.getDate()).padStart(2, "0");
        const signMonth = String(now.getMonth() + 1).padStart(2, "0");
        const signYear = String(now.getFullYear());

        const toTrinhData = {
          departmentName: deptName.toUpperCase(),
          academicYear: year,
          proposalNumber: proposalNumber || "..../TTr-...",
          signDay,
          signMonth,
          signYear,
          bkBoTapThe: unitTitleProposed === "TITLE_LDXS_TT" ? deptName : "Không",
          bkBoCaNhan: "Theo danh sách kèm theo",
          unitTitleProposed: formatAwardTitle(unitTitleProposed),
          totalEligibleLdtt: totalEligibleLdtt || 0,
          cstdcsNominatedCount: cstdcsNominatedCount || 0,
          ldttCount: totalEligibleLdtt || 0,
          cstdcsCount: cstdcsNominatedCount || 0,
          isCeilingExceeded: isCeilingExceeded ? "Có (kèm văn bản giải trình đặc cách)" : "Không",
          deanFullName: chairmanFullName || user?.fullName || "Trưởng Đơn Vị",
        };
        const toTrinhBlob = await generateDocxBlobWithData(
          "/templates/1 To Trinh_template.docx",
          toTrinhData
        );
        zip.file(`1_To_Trinh_De_Nghi_Khen_Thuong_${cleanDeptName}.docx`, toTrinhBlob);
      } catch (e) {
        console.warn("Could not add To Trinh to zip:", e);
      }

      // 2. Biên bản họp thi đua số 02 (Word)
      try {
        const bienBanData = {
          departmentName: deptName.toUpperCase(),
          academicYear: year,
          meetingDateStr: meetingDate || "...",
          meetingTimeStr: meetingTime || "08:30",
          meetingLocation: meetingLocation || "Văn phòng Khoa",
          meetingChairman: chairmanFullName || "Trưởng Đơn Vị",
          meetingSecretary: secretaryFullName || "Thư Ký",
          attendeeCount: attendeeCount || 0,
          absentWithReasonCount: absentWithReasonCount || 0,
          absentWithoutReasonCount: absentWithoutReasonCount || 0,
          totalStaffCount: totalStaffCount || 0,
          ldttCount: totalEligibleLdtt || 0,
          cstdcsCount: cstdcsNominatedCount || 0,
          nominations: nominations.map((n, idx) => ({
            stt: idx + 1,
            fullName: n.userFullName,
            personalId: n.personalId || "VC",
            unitRating: formatRating(n.unitRating),
            awardTitle: formatAwardTitle(n.awardTitle),
            voteCount: n.voteCount ?? 0,
            voteTotal: n.voteTotal ?? (attendeeCount || 10),
            votePercentage: n.votePercentage ?? 100,
            isQualified: (n.votePercentage ?? 100) >= 70 ? "Đạt" : "Không đạt",
          })),
          unitTitleProposed: formatAwardTitle(unitTitleProposed),
          unitRating: formatRating(proposedRating),
          deanFullName: chairmanFullName || user?.fullName || "Trưởng Đơn Vị",
        };
        const bienBanBlob = await generateDocxBlobWithData(
          "/templates/2 Bien ban hop thi dua don vi_template.docx",
          bienBanData
        );
        zip.file(`2_Bien_Ban_Hop_Thi_Dua_${cleanDeptName}.docx`, bienBanBlob);
      } catch (e) {
        console.warn("Could not add Bien Ban to zip:", e);
      }

      // 3. Bảng tổng hợp đề nghị khen thưởng Mẫu 03 (Excel)
      try {
        const excelBuffer = generateMau03TongHopKhenThuongExcelBuffer(
          deptName,
          year,
          nominations.map((n) => ({
            personalId: n.personalId || "VC",
            userFullName: n.userFullName,
            awardTitle: n.awardTitle,
            isRecommended: n.isRecommended,
            votePercentage: n.votePercentage,
            note: n.note,
          })),
          unitTitleProposed
        );
        zip.file(`3_Bang_Tong_Hop_Khen_Thuong_Mau03_${cleanDeptName}.xlsx`, excelBuffer);
      } catch (e) {
        console.warn("Could not add Mau 03 Excel to zip:", e);
      }

      // 4. Phiếu tự đánh giá đơn vị Mẫu 07 (Word)
      try {
        const now = new Date();
        const mau07Data = {
          departmentName: deptName.toUpperCase(),
          academicYear: year,
          totalScore100: totalScore100 || 90,
          scoreTieuChi1: scoreTieuChi1 || 45,
          scoreTieuChi2: scoreTieuChi2 || 45,
          t1Score: t1Score || 15,
          t2Score: t2Score || 20,
          t3Score: t3Score || 20,
          t4Score: t4Score || 20,
          t5Score: t5Score || 15,
          proposedRating: formatRating(proposedRating),
          unitTitleProposed: formatAwardTitle(unitTitleProposed),
          signDay: String(now.getDate()).padStart(2, "0"),
          signMonth: String(now.getMonth() + 1).padStart(2, "0"),
          signYear: String(now.getFullYear()),
          deanFullName: chairmanFullName || user?.fullName || "Trưởng Đơn Vị",
        };
        const mau07Blob = await generateDocxBlobWithData(
          "/templates/07.Phieudanhgiadonvi_template.docx",
          mau07Data
        );
        zip.file(`4_Phieu_Danh_Gia_Xep_Loai_Don_Vi_Mau07_${cleanDeptName}.docx`, mau07Blob);
      } catch (e) {
        console.warn("Could not add Mau 07 to zip:", e);
      }

      // 5. Báo cáo thành tích Mẫu 06 cho cá nhân CSTĐCS
      const cstdCandidates = nominations.filter(
        (n) =>
          (n.awardTitle?.toUpperCase() === "TITLE_CSTDCS" ||
            n.awardTitle?.toUpperCase() === "TITLE_CSTĐCS") &&
          n.isRecommended
      );
      for (const cand of cstdCandidates) {
        try {
          const staffMatch = staffEvaluations.find(s => s.personalId === cand.personalId || s.userId === cand.userId);
          let cstdcsData: any = {};
          if (staffMatch?.cstdcsReportJson) {
            try {
              cstdcsData = typeof staffMatch.cstdcsReportJson === "string" ? JSON.parse(staffMatch.cstdcsReportJson) : staffMatch.cstdcsReportJson;
            } catch {
              cstdcsData = {};
            }
          }
          const cstdBlob = await generateDocxBlobWithData(
            "/templates/6 Bao cao thanh tich danh hieu CSTD Co So_template.docx",
            {
              fullName: cand.userFullName,
              departmentName: deptName,
              academicYear: year,
              personalId: cand.personalId || "VC",
              position: staffMatch?.isManager ? "Cán bộ quản lý" : "Giảng viên",
              duties: cstdcsData.duties || "Giảng dạy và Nghiên cứu khoa học theo phân công của Khoa",
              results: cstdcsData.results || "Hoàn thành 100% định mức giờ chuẩn giảng dạy và NCKH",
              initiativeName: cstdcsData.initiativeName || "Sáng kiến đổi mới phương pháp giảng dạy & ứng dụng CNTT",
              decisionNumber: cstdcsData.decisionNumber || "Số ... /QĐ-ĐHCN",
              initiativeSummary: cstdcsData.initiativeSummary || "Áp dụng thành công mang lại hiệu quả thiết thực cho đơn vị",
              ratingsHistory: cstdcsData.ratingsHistory || [{ year: "2025-2026", content: "Hoàn thành xuất sắc nhiệm vụ", decision: "QĐ công nhận" }],
              titlesHistory: cstdcsData.titlesHistory || [{ year: "2025-2026", content: "Lao động tiên tiến", decision: "QĐ công nhận" }],
              awardsHistory: cstdcsData.awardsHistory || [{ year: "2025-2026", content: "Giấy khen Hiệu trưởng", decision: "QĐ khen thưởng" }],
              signatureImage: unitLeaderSignature || "",
            }
          );
          const candCleanName = (cand.userFullName || "can_bo").replace(/[^a-zA-Z0-9_\u00C0-\u1EF9]/g, "_");
          zip.file(`5_PhuLuc_Mau06_CSTDCS_${candCleanName}.docx`, cstdBlob);
        } catch (err) {
          console.warn(`Could not add Mau 06 for ${cand.userFullName}:`, err);
        }
      }

      // Generate zip and save
      const zipBlob = await zip.generateAsync({ type: "blob" });
      saveAs(zipBlob, `Ho_So_Thi_Dua_${cleanDeptName}_${year}.zip`);
      toast.success(MSG.zipSuccess);
    } catch (error: unknown) {
      console.error("Lỗi đóng gói hồ sơ ZIP:", error);
      toast.error(getErrorMessage(error, MSG.zipFailed));
    }
  };

  const handleSetUnitRating = (index: number, rating: string) => {
    setNominations((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], unitRating: rating, note: rating };
      return updated;
    });
  };

  const handleStartMeeting = () => {
    if (!selectedPeriodId || !selectedDeptId) {
      toast.warning(MSG.selectPeriodDeptFirst);
      return;
    }
    const sessionKey = `unit_vote_session_${selectedPeriodId}_${selectedDeptId}`;
    const newSession = {
      status: "OPEN",
      durationMinutes: 15,
      startedAt: Date.now(),
      expiresAt: Date.now() + 15 * 60 * 1000,
    };
    localStorage.setItem(sessionKey, JSON.stringify(newSession));
    setMeetingSessionStatus("OPEN");
    if (!meetingDate) {
      setMeetingDate(new Date().toISOString().split("T")[0]);
    }
    setOpenVotingQrModal(true);
    toast.success(MSG.meetingStarted);
  };

  const handleCloseMeeting = async () => {
    if (!selectedPeriodId || !selectedDeptId) return;
    const sessionKey = `unit_vote_session_${selectedPeriodId}_${selectedDeptId}`;
    const closedSession = {
      status: "CLOSED",
      durationMinutes: 15,
      closedAt: Date.now(),
    };
    localStorage.setItem(sessionKey, JSON.stringify(closedSession));
    setMeetingSessionStatus("CLOSED");
    toast.success(MSG.meetingClosed);
    await loadData(selectedPeriodId, selectedDeptId);
  };

  const handleReopenMeeting = () => {
    handleStartMeeting();
  };

  const handleDevSeedStaff = async () => {
    if (!selectedPeriodId) return;
    try {
      await evaluationApi.seedDepartmentEvaluations("CNTT", selectedPeriodId);
      toast.success(MSG.seedStaffSuccess);
      if (selectedDeptId) await loadData(selectedPeriodId, selectedDeptId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.seedStaffFailed));
    }
  };

  const handleDevSeedPartyReviews = async () => {
    if (!selectedPeriodId) return;
    try {
      await evaluationApi.seedPartyReviews("CB_CNTT", selectedPeriodId);
      toast.success(MSG.seedPartySuccess);
      if (selectedDeptId) await loadData(selectedPeriodId, selectedDeptId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.seedPartyFailed));
    }
  };

  const handleDevSeedUnitVotes = async () => {
    if (!selectedPeriodId) return;
    try {
      await evaluationApi.seedUnitVoting("CNTT", selectedPeriodId);
      toast.success(MSG.seedVotesSuccess);
      if (selectedDeptId) await loadData(selectedPeriodId, selectedDeptId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.seedVotesFailed));
    }
  };

  const handleImportMau04Excel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const sheetName = wb.SheetNames[0];
        const ws = wb.Sheets[sheetName];
        const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });

        let headerRowIndex = -1;
        for (let r = 0; r < Math.min(rows.length, 15); r++) {
          const rowText = (rows[r] || []).join(" ").toLowerCase();
          if (rowText.includes("mã nhân sự") || (rowText.includes("stt") && rowText.includes("họ và tên"))) {
            headerRowIndex = r;
            break;
          }
        }

        if (headerRowIndex === -1) {
          toast.error(MSG.excelInvalidStructure);
          return;
        }

        const dataRows = rows.slice(headerRowIndex + 1);
        const importedNominations: EmulationNominationDto[] = [];

        dataRows.forEach((row, i) => {
          if (!row || row.length < 3) return;
          const personalId = String(row[1] || "").trim();
          const fullName = String(row[2] || "").trim();
          if (!fullName || fullName.toLowerCase().includes("trưởng đơn vị") || fullName.toLowerCase().includes("ngày")) return;

          const isXs = String(row[5] || "").toLowerCase().includes("x");
          const isTot = String(row[6] || "").toLowerCase().includes("x");
          const isHt = String(row[7] || "").toLowerCase().includes("x");
          const isKht = String(row[8] || "").toLowerCase().includes("x");

          let detectedRating = "HOAN_THANH_TOT_NHIEM_VU";
          if (isXs) detectedRating = "HOAN_THANH_XUAT_SAC_NHIEM_VU";
          else if (isTot) detectedRating = "HOAN_THANH_TOT_NHIEM_VU";
          else if (isHt) detectedRating = "HOAN_THANH_NHIEM_VU";
          else if (isKht) detectedRating = "KHONG_HOAN_THANH_NHIEM_VU";

          const existing = nominations.find((n) => n.personalId === personalId);
          importedNominations.push({
            userId: existing?.userId || `user_${personalId}`,
            personalId: personalId || `VC${i + 1}`,
            userFullName: fullName,
            nominationType: existing?.nominationType || "INDIVIDUAL",
            awardTitle: existing?.awardTitle || (isXs ? "TITLE_CSTDCS" : "TITLE_LDTT_CN"),
            unitRating: detectedRating,
            note: detectedRating,
            voteCount: existing?.voteCount ?? (attendeeCount || 10),
            voteTotal: existing?.voteTotal ?? (attendeeCount || 10),
            votePercentage: 100,
            isRecommended: true,
          });
        });

        if (importedNominations.length > 0) {
          setNominations(importedNominations);
          setScannedSummaryListUrl(`https://storage.iuh.edu.vn/dossiers/2026-2027/${file.name}`);
          toast.success(MSG.importExcelSuccess);
        } else {
          toast.warning(MSG.excelNoRows);
        }
      } catch (err: unknown) {
        console.error(err);
        toast.error(MSG.importExcelFailed);
      }
    };
    reader.readAsBinaryString(file);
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
      toast.success(MSG.saveDraftSuccess);
      await loadData(selectedPeriodId, selectedDeptId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.saveDraftFailed));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPeriodId || !selectedDeptId) return;

    if (isCeilingExceeded && (!hasExceptionExplanation || !exceptionExplanationText.trim())) {
      toast.error(MSG.ceilingNeedsExplanation);
      return;
    }

    setSaving(true);
    try {
      await evaluationApi.saveUnitEvaluationDraft(buildEvaluationRequestDto());
      const submitted = await evaluationApi.submitEmulationDossier(buildDossierRequestDto());
      setDossier(submitted);
      if (submitted.status === "PENDING_COUNCIL_EXCEPTION") {
        toast.success(MSG.submitExceptionSuccess);
      } else {
        toast.success(MSG.submitSuccess);
      }
      await loadData(selectedPeriodId, selectedDeptId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.submitFailed));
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
        unitLeaderSignature: unitLeaderSignature || "",
        signatureImage: unitLeaderSignature || "",
        unitLeaderName: unitLeaderName || "Trưởng Đơn Vị",
      };

      await exportDocxWithData(templatePath, dataToMerge, outputFileName);
      toast.success(MSG.exportCollectiveSuccess);
    } catch (err: unknown) {
      console.error("Lỗi xuất file Word Báo cáo thành tích tập thể:", err);
      toast.error(MSG.exportCollectiveFailed);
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
      toast.success(MSG.exportToTrinhSuccess);
    } catch (err: unknown) {
      console.error("Lỗi xuất file Word Tờ trình:", err);
      toast.error(MSG.exportToTrinhFailed);
    }
  };

  const handleExportMauBienBanHop = async () => {
    try {
      const now = new Date(meetingDate || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const countXuatSac = staffEvaluations.filter((s) => s.selfRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU").length;
      const countTot = staffEvaluations.filter((s) => s.selfRating === "HOAN_THANH_TOT_NHIEM_VU").length;
      const countHoanThanh = staffEvaluations.filter((s) => s.selfRating === "HOAN_THANH_NHIEM_VU").length;
      const countKhongHoanThanh = staffEvaluations.filter((s) => s.selfRating === "KHONG_HOAN_THANH_NHIEM_VU").length;

      const dataToMerge: Record<string, unknown> = {
        departmentName: currentDept?.departmentName || "Khoa Công nghệ Thông tin",
        academicYear: selectedPeriod?.academicYear || "2026 - 2027",
        meetingDate: meetingDate || `${signDay}/${signMonth}/${signYear}`,
        meetingLocation: meetingLocation || "Văn phòng Khoa",
        totalStaffCount: totalStaffCount || precheck?.totalStaff || staffEvaluations.length || 0,
        attendeeCount: attendeeCount || staffEvaluations.length || 0,
        absentCount: absentCount || 0,
        meetingChairman: meetingChairman || "Trưởng Đơn vị",
        meetingSecretary: meetingSecretary || "Thư ký Đơn vị",
        countXuatSac,
        countTot,
        countHoanThanh,
        countKhongHoanThanh,
        voteRatio: 100,
        signDay,
        signMonth,
        signYear,
      };

      await exportDocxWithData(
        "/templates/05. MauBienbanhop_template.docx",
        dataToMerge,
        `05_MauBienBanHop_${currentDept?.departmentName || "DonVi"}.docx`
      );
      toast.success(MSG.exportMau05Success);
    } catch (err: unknown) {
      console.error(err);
      toast.error(MSG.exportMau05Failed);
    }
  };


  const handleExportBienBanThiDuaDonVi = async () => {
    try {
      const now = new Date(meetingDate || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());
      const deptName = currentDept?.departmentName || "Khoa";
      const year = selectedPeriod?.academicYear || "2026 - 2027";

      const dataToMerge: Record<string, unknown> = {
        departmentName: deptName.toUpperCase(),
        academicYear: year,
        meetingDate: meetingDate || `${signDay}/${signMonth}/${signYear}`,
        meetingDateStr: meetingDate || `${signDay}/${signMonth}/${signYear}`,
        meetingTimeStr: meetingTime || "08:30",
        meetingLocation: meetingLocation || "Văn phòng Khoa",
        meetingChairman: meetingChairman || chairmanFullName || "Trưởng Đơn Vị",
        meetingSecretary: meetingSecretary || secretaryFullName || "Thư Ký",
        attendeeCount: attendeeCount || 0,
        absentWithReasonCount: absentWithReasonCount || 0,
        absentWithoutReasonCount: absentWithoutReasonCount || 0,
        totalStaffCount: totalStaffCount || 0,
        unitTitleProposed:
          unitTitleProposed === "TITLE_LDXS_TT"
            ? "Tập thể Lao động Xuất sắc"
            : "Tập thể Lao động Tiên tiến",
        unitRating: formatRating(proposedRating),
        ldttCount: totalEligibleLdtt || 0,
        cstdcsCount: cstdcsNominatedCount || 0,
        nominations: nominations.map((n, idx) => ({
          stt: idx + 1,
          fullName: n.userFullName,
          personalId: n.personalId || "VC",
          unitRating: formatRating(n.unitRating),
          awardTitle: formatAwardTitle(n.awardTitle),
          voteCount: n.voteCount ?? 0,
          voteTotal: n.voteTotal ?? (attendeeCount || 10),
          votePercentage: n.votePercentage ?? 100,
          isQualified: (n.votePercentage ?? 100) >= 70 ? "Đạt" : "Không đạt",
        })),
        deanFullName: meetingChairman || chairmanFullName || user?.fullName || "Trưởng Đơn Vị",
        signDay,
        signMonth,
        signYear,
      };

      await exportDocxWithData(
        "/templates/2 Bien ban hop thi dua don vi_template.docx",
        dataToMerge,
        `02_BienBanHopThiDua_${deptName.replace(/\s+/g, "_")}.docx`
      );
      toast.success(MSG.exportBienBan02Success);
    } catch (err: unknown) {
      console.error(err);
      toast.error(MSG.exportBienBan02Failed);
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
        "/templates/07.Phieudanhgiadonvi_template.docx",
        dataToMerge,
        `07_PhieuDanhGiaDonVi_${currentDept?.departmentName || "DonVi"}.docx`
      );
      toast.success(MSG.exportMau07Success);
    } catch (err: unknown) {
      console.error(err);
      toast.error(MSG.exportMau07Failed);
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
    toast.success(MSG.exportMau04Success);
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
    toast.success(MSG.exportMau03Success);
  };


  const handleDownloadMauPhieuBinhXet = () => {
    const link = document.createElement("a");
    link.href = "/templates/Mau phieu binh xet danh hieu thi dua.docx";
    link.download = `Mau_phieu_binh_xet_danh_hieu_thi_dua_${currentDept?.departmentName || "DonVi"}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(MSG.downloadBallotSuccess);
  };

  const handleDownloadBaoCaoCstdcs = async (nom: EmulationNominationDto) => {
    try {
      const staff = staffEvaluations.find(
        (s) =>
          (nom.personalId && s.personalId === nom.personalId) ||
          (nom.userId && s.userId === nom.userId) ||
          (nom.userFullName && s.fullName === nom.userFullName)
      );

      let cstdcsData: any = {};
      if (staff?.cstdcsReportJson) {
        try {
          cstdcsData =
            typeof staff.cstdcsReportJson === "string"
              ? JSON.parse(staff.cstdcsReportJson)
              : staff.cstdcsReportJson;
        } catch {
          cstdcsData = {};
        }
      }

      const now = new Date(staff?.submittedAt || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const ratingsHistory =
        cstdcsData.ratingsHistory && cstdcsData.ratingsHistory.length > 0
          ? cstdcsData.ratingsHistory
          : [
              {
                year: "2023 - 2024",
                content: "Hoàn thành xuất sắc nhiệm vụ",
                decision: "Quyết định của Trường ĐH Công nghiệp TP.HCM",
              },
            ];

      const titlesHistory =
        cstdcsData.titlesHistory && cstdcsData.titlesHistory.length > 0
          ? cstdcsData.titlesHistory
          : [
              {
                year: "2023 - 2024",
                content: "Chiến sĩ thi đua cơ sở",
                decision: "Quyết định của Trường ĐH Công nghiệp TP.HCM",
              },
            ];

      const awardsHistory =
        cstdcsData.awardsHistory && cstdcsData.awardsHistory.length > 0
          ? cstdcsData.awardsHistory
          : [
              {
                year: "2023 - 2024",
                content: "Giấy khen của Hiệu trưởng",
                decision: "Quyết định của Trường ĐH Công nghiệp TP.HCM",
              },
            ];

      const dataToMerge: Record<string, unknown> = {
        fullName: (nom.userFullName || staff?.fullName || "Cán bộ").toUpperCase(),
        departmentName: currentDept?.departmentName || staff?.departmentName || "Khoa Công nghệ Thông tin",
        position: staff?.isManager ? "Trưởng đơn vị / Cán bộ quản lý" : "Giảng viên",
        birthDate: cstdcsData.birthDate || "...",
        gender: cstdcsData.gender || "Nam/Nữ",
        ethnicity: cstdcsData.ethnicity || "Kinh",
        homeTown: cstdcsData.homeTown || "...",
        residence: cstdcsData.residence || "...",
        educationLevel: cstdcsData.educationLevel || "Đại học",
        degree: cstdcsData.degree || "Tiến sĩ",
        duties:
          cstdcsData.duties ||
          "Thực hiện đầy đủ nhiệm vụ giảng dạy, NCKH và công tác chuyên môn được giao theo kế hoạch năm học.",
        results:
          cstdcsData.results ||
          "Hoàn thành xuất sắc nhiệm vụ chuyên môn và nghiên cứu khoa học theo định mức của Nhà trường.",
        initiativeName:
          cstdcsData.initiativeName ||
          "Sáng kiến đổi mới phương pháp giảng dạy và ứng dụng công nghệ thông tin",
        decisionNumber: cstdcsData.decisionNumber || "Số ... /QĐ-ĐHCN",
        initiativeSummary:
          cstdcsData.initiativeSummary ||
          "Sáng kiến đã được áp dụng hiệu quả vào công tác đào tạo và nghiên cứu khoa học của Khoa và Nhà trường.",
        ratingsHistory,
        titlesHistory,
        awardsHistory,
        signDay,
        signMonth,
        signYear,
        signatureImage: staff?.signatureUrl || "",
      };

      await exportDocxWithData(
        "/templates/6 Bao cao thanh tich danh hieu CSTD Co So_template.docx",
        dataToMerge,
        `06_Bao_cao_CSTDCS_${nom.personalId || "can_bo"}.docx`
      );
      toast.success(MSG.exportMau06Success);
    } catch (err: unknown) {
      console.error(err);
      toast.error(MSG.exportMau06Failed);
    }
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
    toast.success(MSG.agreeAllSuccess);
  };

  const isDossierFinal =
    dossier?.status === "SUBMITTED" ||
    dossier?.status === "PENDING_COUNCIL_EXCEPTION" ||
    dossier?.status === "COUNCIL_APPROVED";

  const isReadOnly = isDossierFinal;

  // Bước 1: Họp Đơn Vị & Bình Xét Cá Nhân (Mở sẵn)
  const isStep1Completed =
    isDossierFinal ||
    (nominations.length > 0 &&
      (cstdcsNominatedCount === 0 ||
        nominations.some(
          (n) =>
            (n.awardTitle?.toUpperCase() === "TITLE_CSTDCS" ||
              n.awardTitle?.toUpperCase() === "TITLE_CSTĐCS") &&
            (n.voteCount ?? 0) > 0
        )));

  // Bước 2: Đánh Giá & Thi Đua Tập Thể Đơn Vị (Mẫu 07)
  const isStep2Unlocked = isDossierFinal || isStep1Completed || nominations.length > 0;
  const isStep2Completed =
    isDossierFinal || (isStep2Unlocked && (!!proposedRating || !!unitEval?.proposedRating));

  // Bước 3: Tổng Hợp Gói Hồ Sơ CV 882 & Ký Nộp Cấp Trường
  const isStep3Unlocked = isDossierFinal || isStep2Completed;
  const isStep3Completed = isDossierFinal;

  const stepList = [
    {
      id: "meeting_individual",
      number: 1,
      title: "Họp & bình xét cá nhân",
      icon: Users,
      isCompleted: isStep1Completed,
      isUnlocked: true,
    },
    {
      id: "collective",
      number: 2,
      title: "Đánh giá tập thể",
      icon: Building2,
      isCompleted: isStep2Completed,
      isUnlocked: isStep2Unlocked,
    },
    {
      id: "proposal",
      number: 3,
      title: "Tổng hợp & ký nộp",
      icon: FileSignature,
      isCompleted: isStep3Completed,
      isUnlocked: isStep3Unlocked,
    },
  ];

  const handleStepClick = (step: (typeof stepList)[0]) => {
    if (isDossierFinal) {
      handleTabChange(step.id);
      return;
    }
    if (!step.isUnlocked) {
      toast.warning(MSG.stepLocked);
      return;
    }
    handleTabChange(step.id);
  };


  const handleAutoFillVotes = (percentage: number = 100) => {
    const total = attendeeCount || totalStaffCount || precheck?.totalStaff || staffEvaluations.length || 10;
    const count = Math.round((total * percentage) / 100);
    setNominations((prev) =>
      prev.map((nom) => {
        const isCstd =
          nom.awardTitle?.toUpperCase() === "TITLE_CSTDCS" ||
          nom.awardTitle?.toUpperCase() === "TITLE_CSTĐCS";
        if (isCstd) {
          return {
            ...nom,
            voteCount: count,
            voteTotal: total,
            votePercentage: percentage,
            isRecommended: true,
          };
        }
        return {
          ...nom,
          voteCount: undefined,
          voteTotal: undefined,
          votePercentage: undefined,
          isRecommended: nom.isRecommended ?? true,
        };
      })
    );
    toast.success(MSG.autoFillVotesSuccess);
  };

  const handleCompleteStep1 = async () => {
    if (!attendeeCount || attendeeCount <= 0) {
      toast.warning(MSG.attendeeMissing);
    }
    if (nominations.length === 0) {
      toast.error(MSG.noNominations);
      return;
    }
    const invalidVote = nominations.find((n) => (n.voteCount ?? 0) > Number(attendeeCount || totalStaffCount || 10));
    if (invalidVote) {
      toast.error(MSG.voteExceeded(invalidVote.userFullName || "cán bộ"));
      return;
    }
    await handleSaveDraft();
    handleTabChange("collective");
    toast.success(MSG.step1Done);
  };

  const handleCompleteStep2 = async () => {
    if (!proposedRating) {
      toast.warning(MSG.ratingRequired);
      return;
    }
    if (precheck?.isRatingCapped && proposedRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU") {
      toast.error(MSG.ratingCappedExcellent);
      return;
    }
    if (precheck?.isRatingCapped && unitTitleProposed === "TITLE_LDXS_TT") {
      toast.error(MSG.ratingCappedLdxs);
      return;
    }
    await handleSaveDraft();
    handleTabChange("proposal");
    toast.success(MSG.step2Done);
  };


  const statusRaw: string | undefined = dossier?.status || unitEval?.status;
  const statusMeta: { label: string; className: string } = (() => {
    switch (statusRaw) {
      case "SUBMITTED":
        return { label: "Đã nộp", className: "border-amber-200 bg-amber-50 text-amber-700" };
      case "APPRAISED":
        return { label: "Đã thẩm định", className: "border-amber-200 bg-amber-50 text-amber-700" };
      case "PENDING_COUNCIL_EXCEPTION":
        return { label: "Chờ xét đặc cách", className: "border-amber-200 bg-amber-50 text-amber-700" };
      case "COUNCIL_APPROVED":
      case "APPROVED":
        return { label: "Đã duyệt", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
      case "RETURNED":
        return { label: "Trả lại", className: "border-red-200 bg-red-50 text-red-600" };
      case "DRAFT":
      case undefined:
        return { label: "Bản nháp", className: "border-slate-200 bg-slate-50 text-slate-700" };
      default:
        return { label: statusRaw, className: "border-slate-200 bg-slate-50 text-slate-700" };
    }
  })();

  const votingRoomUrl = `/evaluation/unit-voting?deptId=${selectedDeptId}&periodId=${selectedPeriodId}`;
  const voterTotal = voterProgress.total || attendeeCount;
  const voterPercent = Math.round((voterProgress.voted / (voterProgress.total || attendeeCount || 1)) * 100);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <PageHeader
        title="Đánh giá & bình xét cấp đơn vị"
        breadcrumbs={[
          { label: "Đánh giá & thi đua", href: "/evaluation/workflow" },
          { label: "Bình xét cấp đơn vị" },
        ]}
        badge={
          <Badge variant="outline" className={cn("text-xs font-medium", statusMeta.className)}>
            {statusMeta.label}
          </Badge>
        }
        actions={
          <>
            {isAdmin(user) ? (
              <Select value={selectedDeptId} onValueChange={setSelectedDeptId}>
                <SelectTrigger className="w-[220px] bg-white" aria-label="Đơn vị">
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
            ) : (
              <div className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-2xs">
                <Building2 className="h-4 w-4 text-slate-500" />
                <span>{currentDept?.departmentName || "—"}</span>
              </div>
            )}
            <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
              <SelectTrigger className="w-[160px] bg-white" aria-label="Đợt đánh giá">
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
            <Button variant="outline" onClick={() => navigate("/evaluation/workflow")}>
              Xem quy trình
              <ArrowRight className="h-4 w-4" />
            </Button>
          </>
        }
      />

      {selectedPeriod?.unitDeadline && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            Hạn nộp hồ sơ cấp Trường:{" "}
            <strong>{new Date(selectedPeriod.unitDeadline).toLocaleDateString("vi-VN")} 16:00</strong>
          </span>
        </div>
      )}

      {/* Công cụ dữ liệu thử nghiệm (thu gọn mặc định) */}
      <details className="group rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs shadow-2xs">
        <summary className="flex cursor-pointer list-none select-none items-center justify-between font-medium text-slate-700">
          <span className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-slate-500" />
            Dữ liệu thử nghiệm (Dev)
          </span>
          <ChevronDown className="h-4 w-4 text-slate-500 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5">
          <Button type="button" size="sm" variant="outline" onClick={handleDevSeedStaff} className="h-8 bg-white text-xs">
            <Users className="h-4 w-4" />
            Tạo hồ sơ viên chức
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleDevSeedPartyReviews} className="h-8 bg-white text-xs">
            <MessageSquareText className="h-4 w-4" />
            Điền nhận xét Chi bộ
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleDevSeedUnitVotes} className="h-8 bg-white text-xs">
            <CheckCircle2 className="h-4 w-4" />
            Điền kết quả bỏ phiếu
          </Button>
        </div>
      </details>

      {/* Quy trình 3 bước */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          const step = stepList.find((s) => s.id === val);
          if (step) handleStepClick(step);
          else handleTabChange(val);
        }}
      >
        <TabsList className="grid h-auto w-full grid-cols-1 gap-1 border border-slate-200 bg-slate-100 md:grid-cols-3">
          {stepList.map((step) => {
            const StepIcon = step.isCompleted ? CheckCircle2 : step.isUnlocked || isDossierFinal ? step.icon : Lock;
            return (
              <TabsTrigger
                key={step.id}
                value={step.id}
                disabled={!step.isUnlocked && !isDossierFinal}
                className="justify-start gap-2 whitespace-normal px-3 py-2 text-left data-[state=active]:text-[#21409A]"
              >
                <StepIcon className={cn("h-4 w-4 shrink-0", step.isCompleted && "text-emerald-600")} />
                <span className="flex-1">{step.title}</span>
                {step.isCompleted && (
                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">
                    Hoàn thành
                  </Badge>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {/* ══════════════════════════════════════════════════════════════════
            BƯỚC 1: CUỘC HỌP ĐƠN VỊ & BÌNH XÉT CÁ NHÂN VIÊN CHỨC
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="meeting_individual" className="space-y-6 pt-4">
          {/* Điều hành phiên họp & bỏ phiếu kín */}
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="flex flex-col gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base font-semibold text-slate-900">Phiên họp bỏ phiếu kín</CardTitle>
              {meetingSessionStatus === "NOT_STARTED" ? (
                <Badge variant="outline" className="border-slate-200 bg-slate-50 text-xs font-medium text-slate-700">
                  Chưa mở
                </Badge>
              ) : meetingSessionStatus === "OPEN" ? (
                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-xs font-medium text-amber-700">
                  Đang mở hòm phiếu
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1 border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">
                  <Lock className="h-4 w-4" />
                  Đã khóa hòm phiếu
                </Badge>
              )}
            </CardHeader>
            <CardContent className="pt-4">
              {meetingSessionStatus === "NOT_STARTED" ? (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-slate-700">
                    Mở phòng bỏ phiếu để cán bộ quét mã QR và bỏ phiếu trên điện thoại.
                  </p>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleStartMeeting}
                      disabled={isReadOnly}
                      title="Chỉ tạo mã QR tại chỗ mà không chuyển trang"
                    >
                      <QrCode className="h-4 w-4" />
                      Chiếu mã QR
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        handleStartMeeting();
                        navigate(votingRoomUrl);
                      }}
                      disabled={isReadOnly}
                      className="bg-[#21409A] text-white hover:bg-[#1a347d]"
                    >
                      <Vote className="h-4 w-4" />
                      Mở phòng bỏ phiếu
                    </Button>
                  </div>
                </div>
              ) : meetingSessionStatus === "OPEN" ? (
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="w-full max-w-md space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700">Đã bỏ phiếu</span>
                      <span className="font-semibold text-slate-900">
                        {voterProgress.voted} / {voterTotal} ({voterPercent}%)
                      </span>
                    </div>
                    <Progress value={voterPercent} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" onClick={() => navigate(votingRoomUrl)}>
                      <Vote className="h-4 w-4" />
                      Vào phòng bỏ phiếu
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setOpenVotingQrModal(true)}>
                      <QrCode className="h-4 w-4" />
                      Chiếu mã QR
                    </Button>
                    <Button type="button" variant="destructive" onClick={handleCloseMeeting}>
                      <StopCircle className="h-4 w-4" />
                      Khóa hòm phiếu
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-slate-700">Kết quả bỏ phiếu đã cập nhật vào bảng bình xét bên dưới.</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => navigate(votingRoomUrl)}>
                      <Vote className="h-4 w-4" />
                      Xem phòng bỏ phiếu
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleReopenMeeting}
                      disabled={isReadOnly}
                    >
                      <RefreshCw className="h-4 w-4" />
                      Mở lại hòm phiếu
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => setOpenVotingQrModal(true)}>
                      <QrCode className="h-4 w-4" />
                      Xem mã QR
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Thông tin phiên họp & thành phần tham dự */}
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="text-base font-semibold text-slate-900">Thông tin phiên họp</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">
                    Ngày họp <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    type="date"
                    value={meetingDate}
                    onChange={(e) => setMeetingDate(e.target.value)}
                    disabled={isReadOnly}
                    className="h-8 bg-white text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Địa điểm</Label>
                  <Input
                    value={meetingLocation}
                    onChange={(e) => setMeetingLocation(e.target.value)}
                    disabled={isReadOnly}
                    placeholder="VD: Văn phòng Khoa"
                    className="h-8 bg-white text-xs font-medium"
                  />
                  {!isReadOnly && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {[
                        `Văn phòng ${currentDept?.departmentName || "Khoa"} (Nhà H)`,
                        "Phòng họp A.2 (Nhà A)",
                        "Hội trường E4",
                        "Trực tuyến qua MS Teams",
                        "Trực tiếp kết hợp MS Teams",
                      ].map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setMeetingLocation(loc)}
                          className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700 transition-colors hover:bg-slate-100"
                        >
                          {loc}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Chủ trì</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      value={meetingChairman}
                      onChange={(e) => setMeetingChairman(e.target.value)}
                      disabled={isReadOnly}
                      placeholder="Họ tên - Chức vụ"
                      className="h-8 bg-white text-xs font-semibold text-slate-900"
                    />
                    {!isReadOnly && staffEvaluations.length > 0 && (
                      <Select
                        onValueChange={(val) => {
                          const s = staffEvaluations.find((x) => x.fullName === val || x.personalId === val);
                          if (s) {
                            setMeetingChairman(`${s.isManager ? "TS. " : ""}${s.fullName} - ${s.isManager ? "Trưởng Khoa" : "Giảng viên"}`);
                          }
                        }}
                      >
                        <SelectTrigger className="h-8 w-[140px] shrink-0 bg-white text-xs" aria-label="Chọn chủ trì">
                          <SelectValue placeholder="Chọn nhanh" />
                        </SelectTrigger>
                        <SelectContent>
                          {staffEvaluations.map((s) => (
                            <SelectItem key={s.personalId || s.id} value={s.personalId || s.fullName || ""} className="text-xs">
                              {s.fullName} {s.isManager ? "(Trưởng ĐV)" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Thư ký</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      value={meetingSecretary}
                      onChange={(e) => setMeetingSecretary(e.target.value)}
                      disabled={isReadOnly}
                      placeholder="Họ tên - Chức vụ"
                      className="h-8 bg-white text-xs font-semibold text-slate-900"
                    />
                    {!isReadOnly && staffEvaluations.length > 0 && (
                      <Select
                        onValueChange={(val) => {
                          const s = staffEvaluations.find((x) => x.fullName === val || x.personalId === val);
                          if (s) {
                            setMeetingSecretary(`ThS. ${s.fullName} - Giảng viên (Thư ký)`);
                          }
                        }}
                      >
                        <SelectTrigger className="h-8 w-[140px] shrink-0 bg-white text-xs" aria-label="Chọn thư ký">
                          <SelectValue placeholder="Chọn nhanh" />
                        </SelectTrigger>
                        <SelectContent>
                          {staffEvaluations.map((s) => (
                            <SelectItem key={s.personalId || s.id} value={s.personalId || s.fullName || ""} className="text-xs">
                              {s.fullName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3">
                <div>
                  <Label className="text-xs font-medium text-slate-500">Tổng triệu tập</Label>
                  <Input
                    type="number"
                    value={totalStaffCount === 0 ? "" : totalStaffCount}
                    onChange={(e) => setTotalStaffCount(e.target.value === "" ? 0 : Number(e.target.value))}
                    disabled={isReadOnly}
                    className="mt-1 h-8 bg-white text-center text-xs font-semibold"
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-slate-500">Có mặt</Label>
                  <Input
                    type="number"
                    value={attendeeCount === 0 ? "" : attendeeCount}
                    onChange={(e) => setAttendeeCount(e.target.value === "" ? 0 : Number(e.target.value))}
                    disabled={isReadOnly}
                    className="mt-1 h-8 bg-white text-center text-xs font-semibold"
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-slate-500">Vắng mặt</Label>
                  <Input
                    type="number"
                    value={absentCount === 0 ? "" : absentCount}
                    onChange={(e) => setAbsentCount(e.target.value === "" ? 0 : Number(e.target.value))}
                    disabled={isReadOnly}
                    className="mt-1 h-8 bg-white text-center text-xs font-semibold"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Chỉ tiêu trần 15% CSTĐCS & thống kê biểu quyết */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
              <span className="block text-xs font-medium text-slate-500">Đại biểu dự họp</span>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {attendeeCount || totalStaffCount || precheck?.totalStaff || staffEvaluations.length || 0}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
              <span className="block text-xs font-medium text-slate-500">Cá nhân đạt LĐTT</span>
              <div className="mt-1 text-2xl font-bold text-slate-900">{totalEligibleLdtt}</div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
              <span className="block text-xs font-medium text-slate-500">Chỉ tiêu CSTĐCS (15%)</span>
              <div className="mt-1 text-2xl font-bold text-slate-900">{cstdcsQuota}</div>
              {totalEligibleLdtt < 7 && (
                <p className="mt-0.5 text-xs text-slate-500">Dưới 7 LĐTT → chỉ tiêu = 0</p>
              )}
            </div>

            <div
              className={cn(
                "rounded-lg border p-4 shadow-2xs",
                isCeilingExceeded ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"
              )}
            >
              <span className="block text-xs font-medium text-slate-500">CSTĐCS đề xuất</span>
              <div className={cn("mt-1 text-2xl font-bold", isCeilingExceeded ? "text-red-600" : "text-slate-900")}>
                {cstdcsNominatedCount} / {cstdcsQuota}
              </div>
              <Badge
                variant="outline"
                className={cn(
                  "mt-1 text-xs font-medium",
                  isCeilingExceeded
                    ? "border-red-200 bg-red-50 text-red-600"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                )}
              >
                {isCeilingExceeded ? "Vượt trần" : "Trong giới hạn"}
              </Badge>
            </div>
          </div>

          {isCeilingExceeded && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Đề xuất <strong>{cstdcsNominatedCount}</strong> CSTĐCS vượt chỉ tiêu <strong>{cstdcsQuota}</strong>: cần
                đính kèm văn bản giải trình đặc cách ở bước tổng hợp & ký nộp.
              </span>
            </div>
          )}

          {/* Bảng bình xét & biểu quyết */}
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="flex flex-col gap-3 border-b border-slate-200 pb-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-base font-semibold text-slate-900">Bình xét cá nhân</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setOpenVotingQrModal(true)}
                  title="Mở mã QR hòm phiếu kín để cán bộ quét bằng điện thoại"
                >
                  <QrCode className="h-4 w-4" />
                  Chiếu mã QR
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="outline">
                      Tiện ích
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 text-xs">
                    <DropdownMenuItem
                      onClick={handleAgreeWithAllSelfRatings}
                      disabled={isReadOnly || nominations.length === 0}
                      className="cursor-pointer"
                    >
                      <CheckSquare className="mr-2 h-4 w-4" />
                      Đồng ý tất cả mức tự nhận
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleAutoFillVotes(100)}
                      disabled={isReadOnly || nominations.length === 0}
                      className="cursor-pointer"
                    >
                      <ListChecks className="mr-2 h-4 w-4" />
                      Điền 100% biểu quyết
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => excelInputRef.current?.click()}
                      disabled={isReadOnly}
                      className="cursor-pointer"
                    >
                      <UploadCloud className="mr-2 h-4 w-4" />
                      Nhập Excel Mẫu 04
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleExportMau04Excel} className="cursor-pointer">
                      <FileSpreadsheet className="mr-2 h-4 w-4" />
                      Xuất Excel Mẫu 04
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleDownloadMauPhieuBinhXet} className="cursor-pointer">
                      <Printer className="mr-2 h-4 w-4" />
                      In phiếu bầu giấy
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleExportMauBienBanHop} className="cursor-pointer">
                      <Download className="mr-2 h-4 w-4" />
                      Xuất Biên bản Mẫu 05
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button
                  size="sm"
                  onClick={() => {
                    handleStartMeeting();
                    navigate(votingRoomUrl);
                  }}
                  className="bg-[#21409A] text-white hover:bg-[#1a347d]"
                  title="Mở phòng bỏ phiếu kín để phát động biểu quyết"
                >
                  <Vote className="h-4 w-4" />
                  Mở phòng bỏ phiếu
                </Button>

                <input
                  type="file"
                  ref={excelInputRef}
                  accept=".xls,.xlsx"
                  className="hidden"
                  onChange={handleImportMau04Excel}
                />
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="bg-slate-50 hover:bg-slate-50">
                    <TableHead className="w-10 text-center">STT</TableHead>
                    <TableHead className="min-w-[160px]">Cán bộ / Viên chức</TableHead>
                    <TableHead className="w-32">Tự nhận xét</TableHead>
                    <TableHead className="w-40">Đơn vị xếp loại</TableHead>
                    <TableHead className="w-44">Danh hiệu đề xuất</TableHead>
                    <TableHead className="min-w-[160px] text-center">Phiếu CSTĐCS (Đồng ý / Sĩ số)</TableHead>
                    <TableHead className="w-20 text-center">Tỷ lệ</TableHead>
                    <TableHead className="w-28 text-center">Kết luận</TableHead>
                    <TableHead className="w-28 text-center">Mẫu 06</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nominations.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-8 text-center text-slate-500">
                        <Users className="mx-auto mb-2 h-5 w-5 text-slate-300" />
                        Chưa có đánh giá cá nhân nào trong đợt này.
                      </TableCell>
                    </TableRow>
                  ) : (
                    nominations.map((nom, idx) => {
                      const isCstd =
                        nom.awardTitle?.toUpperCase() === "TITLE_CSTDCS" ||
                        nom.awardTitle?.toUpperCase() === "TITLE_CSTĐCS";
                      const isLdtt = nom.awardTitle?.toUpperCase().includes("LDTT");
                      const currentAttendee = Number(attendeeCount) || staffEvaluations.length || 10;
                      const isVoteExceeded = (nom.voteCount ?? 0) > currentAttendee;

                      return (
                        <TableRow key={idx}>
                          <TableCell className="text-center font-medium text-slate-500">{idx + 1}</TableCell>
                          <TableCell className="font-semibold text-slate-900">
                            {nom.userFullName}
                            <div className="font-mono text-xs font-normal text-slate-500">{nom.personalId || "VC"}</div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="border-slate-200 bg-slate-50 text-xs font-medium text-slate-700">
                              {nom.note === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
                                ? "Xuất sắc"
                                : nom.note === "HOAN_THANH_TOT_NHIEM_VU"
                                ? "Hoàn thành tốt"
                                : nom.note === "HOAN_THANH_NHIEM_VU"
                                ? "Hoàn thành NV"
                                : nom.note || "Hoàn thành tốt"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Select
                              value={nom.unitRating || nom.note || "HOAN_THANH_TOT_NHIEM_VU"}
                              onValueChange={(val) => handleSetUnitRating(idx, val)}
                              disabled={isReadOnly}
                            >
                              <SelectTrigger className="h-8 w-[140px] bg-white text-xs font-medium">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="HOAN_THANH_XUAT_SAC_NHIEM_VU">Xuất sắc nhiệm vụ</SelectItem>
                                <SelectItem value="HOAN_THANH_TOT_NHIEM_VU">Hoàn thành tốt</SelectItem>
                                <SelectItem value="HOAN_THANH_NHIEM_VU">Hoàn thành nhiệm vụ</SelectItem>
                                <SelectItem value="KHONG_HOAN_THANH_NHIEM_VU">Không hoàn thành</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Select
                              value={isCstd ? "TITLE_CSTDCS" : isLdtt ? "TITLE_LDTT_CN" : "NONE"}
                              onValueChange={(val) => handleSetAwardTitle(idx, val)}
                              disabled={isReadOnly}
                            >
                              <SelectTrigger className="h-8 w-[150px] bg-white text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="TITLE_LDTT_CN">Lao động tiên tiến</SelectItem>
                                <SelectItem value="TITLE_CSTDCS">Chiến sĩ thi đua cơ sở</SelectItem>
                                <SelectItem value="NONE">Không đề xuất danh hiệu</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-center">
                            {isCstd ? (
                              <div className="flex flex-col items-center">
                                <div className="flex items-center justify-center gap-1">
                                  <Input
                                    type="number"
                                    className={cn(
                                      "h-8 w-14 bg-white text-center text-xs font-semibold",
                                      isVoteExceeded && "border-red-200 bg-red-50 text-red-600"
                                    )}
                                    value={nom.voteCount === 0 ? "" : (nom.voteCount ?? 0)}
                                    placeholder="0"
                                    aria-label="Số phiếu đồng ý"
                                    onChange={(e) =>
                                      handleUpdateVote(
                                        idx,
                                        e.target.value === "" ? 0 : Number(e.target.value),
                                        nom.voteTotal ?? currentAttendee
                                      )
                                    }
                                    disabled={isReadOnly}
                                  />
                                  <span className="text-slate-400">/</span>
                                  <Input
                                    type="number"
                                    className="h-8 w-14 bg-white text-center text-xs text-slate-700"
                                    value={nom.voteTotal === 0 ? "" : (nom.voteTotal ?? currentAttendee)}
                                    placeholder="0"
                                    aria-label="Sĩ số"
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
                                {isVoteExceeded && (
                                  <span className="mt-0.5 block text-xs font-medium text-red-600">
                                    Vượt sĩ số ({currentAttendee})
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-center font-semibold text-slate-900">
                            {isCstd ? `${nom.votePercentage ?? 100}%` : "—"}
                          </TableCell>
                          <TableCell className="text-center">
                            {isCstd ? (
                              (nom.votePercentage ?? 100) >= 70 ? (
                                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">
                                  Đạt (≥ 70%)
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="border-red-200 bg-red-50 text-xs font-medium text-red-600">
                                  Không đạt
                                </Badge>
                              )
                            ) : (
                              <Badge variant="outline" className="border-slate-200 bg-slate-50 text-xs font-medium text-slate-700">
                                Đạt chuẩn LĐTT
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            {isCstd && nom.isRecommended ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 px-2 text-xs text-[#21409A]"
                                onClick={() => handleDownloadBaoCaoCstdcs(nom)}
                                title="Tải Mẫu 06 Báo cáo thành tích Chiến sĩ thi đua cơ sở"
                              >
                                <Download className="h-4 w-4" />
                                Mẫu 06
                              </Button>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="outline" onClick={handleSaveDraft} disabled={saving || isReadOnly}>
              <Save className="h-4 w-4" />
              Lưu nháp
            </Button>
            <Button
              type="button"
              onClick={handleCompleteStep1}
              disabled={saving || isReadOnly}
              className="bg-[#21409A] text-white hover:bg-[#1a347d]"
            >
              Hoàn thành & tiếp tục
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            BƯỚC 2: ĐÁNH GIÁ CHẤT LƯỢNG & BÌNH XÉT THI ĐUA TẬP THỂ ĐƠN VỊ
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="collective" className="space-y-6 pt-4">
          {/* Điểm tổng hợp, mức đề xuất & kỷ luật */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
              <span className="block text-xs font-medium text-slate-500">Tổng điểm tự đánh giá</span>
              <div className="mt-1 text-2xl font-bold text-slate-900">{totalScore100} / 100</div>
              <p className="mt-0.5 text-xs text-slate-500">
                Tiêu chí I: {scoreTieuChi1}đ · Tiêu chí II: {scoreTieuChi2}đ
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
              <span className="block text-xs font-medium text-slate-500">Mức xếp loại đề xuất</span>
              <div className="mt-1 text-base font-semibold text-slate-900">
                {proposedRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
                  ? "Hoàn thành xuất sắc nhiệm vụ"
                  : proposedRating === "HOAN_THANH_TOT_NHIEM_VU"
                  ? "Hoàn thành tốt nhiệm vụ"
                  : proposedRating === "HOAN_THANH_NHIEM_VU"
                  ? "Hoàn thành nhiệm vụ"
                  : "Không hoàn thành nhiệm vụ"}
              </div>
            </div>

            <div
              className={cn(
                "rounded-lg border p-4 shadow-2xs",
                precheck?.isRatingCapped ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"
              )}
            >
              <span className="block text-xs font-medium text-slate-500">Kỷ luật trong năm</span>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
                {precheck?.isRatingCapped ? (
                  <>
                    <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
                    <span className="text-red-600">Có kỷ luật ({precheck.maxDisciplineSeverity})</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="text-emerald-700">Không có kỷ luật</span>
                  </>
                )}
              </div>
              {precheck?.isRatingCapped && (
                <p className="mt-0.5 text-xs leading-tight text-red-600">{precheck.capReason}</p>
              )}
            </div>
          </div>

          {/* Mẫu 07: Phiếu tự đánh giá xếp loại đơn vị */}
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Phiếu tự đánh giá đơn vị (Mẫu 07)
                </CardTitle>
                <Button size="sm" variant="outline" onClick={handleExportPhieuDanhGiaDonVi} className="self-start sm:self-auto">
                  <Download className="h-4 w-4" />
                  Xuất Mẫu 07
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-5">
              {/* Tiêu chí I */}
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <span className="text-sm font-semibold text-slate-900">Tiêu chí I: Tiêu chí chung (tối đa 100 điểm)</span>
                  <Badge variant="outline" className="bg-white text-xs font-semibold text-slate-900">
                    {scoreTieuChi1} / 100
                  </Badge>
                </div>

                <div className="space-y-3 pl-2 text-xs">
                  <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-2.5">
                    <span className="leading-relaxed text-slate-700">
                      1. Nội bộ đoàn kết, gương mẫu chấp hành chủ trương, đường lối của Đảng, chính sách, pháp luật của Nhà nước, nội quy, quy định của Nhà trường (tối đa 20đ)
                    </span>
                    <Input
                      type="number"
                      max={20}
                      min={0}
                      value={t1Score}
                      onChange={(e) => setT1Score(Math.min(20, Math.max(0, Number(e.target.value))))}
                      className="h-8 w-20 bg-white text-center text-xs font-semibold"
                      disabled={isReadOnly}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-2.5">
                    <span className="leading-relaxed text-slate-700">
                      2. Thực hiện tốt các quy định của nhà nước về thực hành tiết kiệm, chống lãng phí; phòng, chống tham nhũng. Thực hiện đúng và đầy đủ Quy chế Tổ chức và Hoạt động (tối đa 20đ)
                    </span>
                    <Input
                      type="number"
                      max={20}
                      min={0}
                      value={t2Score}
                      onChange={(e) => setT2Score(Math.min(20, Math.max(0, Number(e.target.value))))}
                      className="h-8 w-20 bg-white text-center text-xs font-semibold"
                      disabled={isReadOnly}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-2.5">
                    <span className="leading-relaxed text-slate-700">
                      3. Tích cực tham gia các hoạt động của Nhà trường; thực hiện tốt cải cách hành chính; thực hiện tốt việc “Học tập và làm theo tư tưởng Hồ Chí Minh” (tối đa 20đ)
                    </span>
                    <Input
                      type="number"
                      max={20}
                      min={0}
                      value={t3Score}
                      onChange={(e) => setT3Score(Math.min(20, Math.max(0, Number(e.target.value))))}
                      className="h-8 w-20 bg-white text-center text-xs font-semibold"
                      disabled={isReadOnly}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-2.5">
                    <span className="leading-relaxed text-slate-700">
                      4. Chấp hành tốt kỷ cương, kỷ luật, nâng cao hiệu quả thời gian làm việc của viên chức, người lao động theo Quy chế làm việc của Nhà trường và đơn vị (tối đa 20đ)
                    </span>
                    <Input
                      type="number"
                      max={20}
                      min={0}
                      value={t4Score}
                      onChange={(e) => setT4Score(Math.min(20, Math.max(0, Number(e.target.value))))}
                      className="h-8 w-20 bg-white text-center text-xs font-semibold"
                      disabled={isReadOnly}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-2.5">
                    <span className="leading-relaxed text-slate-700">
                      5. Phối hợp tốt với các đơn vị có liên quan trong việc thực hiện chức trách, nhiệm vụ (tối đa 20đ)
                    </span>
                    <Input
                      type="number"
                      max={20}
                      min={0}
                      value={t5Score}
                      onChange={(e) => setT5Score(Math.min(20, Math.max(0, Number(e.target.value))))}
                      className="h-8 w-20 bg-white text-center text-xs font-semibold"
                      disabled={isReadOnly}
                    />
                  </div>
                </div>
              </div>

              {/* Tiêu chí II */}
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <span className="text-sm font-semibold text-slate-900">
                    Tiêu chí II: Kết quả đánh giá VC, NLĐ và thực hiện nhiệm vụ (tối đa 100 điểm)
                  </span>
                  <Badge variant="outline" className="bg-white text-xs font-semibold text-slate-900">
                    {scoreTieuChi2} / 100
                  </Badge>
                </div>

                <div className="space-y-3 pl-2 text-xs">
                  <div className="space-y-2 rounded-lg border border-slate-200 p-3">
                    <div className="font-semibold text-slate-900">
                      1. Kết quả đánh giá xếp loại của Viên chức, Người lao động (tối đa 60 điểm)
                    </div>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                      <label className="flex cursor-pointer items-start gap-2 rounded border border-slate-200 p-2 hover:bg-slate-50">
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
                      <label className="flex cursor-pointer items-start gap-2 rounded border border-slate-200 p-2 hover:bg-slate-50">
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
                      <label className="flex cursor-pointer items-start gap-2 rounded border border-slate-200 p-2 hover:bg-slate-50">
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
                      <label className="flex cursor-pointer items-start gap-2 rounded border border-slate-200 p-2 hover:bg-slate-50">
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

                  <div className="space-y-2 rounded-lg border border-slate-200 p-3">
                    <div className="font-semibold text-slate-900">
                      2. Mức độ hoàn thành chỉ tiêu, nhiệm vụ được giao (tối đa 30 điểm)
                    </div>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                      <label className="flex cursor-pointer items-start gap-2 rounded border border-slate-200 p-2 hover:bg-slate-50">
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
                      <label className="flex cursor-pointer items-start gap-2 rounded border border-slate-200 p-2 hover:bg-slate-50">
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
                      <label className="flex cursor-pointer items-start gap-2 rounded border border-slate-200 p-2 hover:bg-slate-50">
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

                  <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3">
                    <div>
                      <div className="font-semibold text-slate-900">
                        3. Thực hiện nhiệm vụ khác (Hội nghị, hội thảo, đề án, phục vụ cộng đồng được duyệt)
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">01 nhiệm vụ = 2 điểm, tối đa 10 điểm</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        max={5}
                        min={0}
                        value={t2OtherTaskCount}
                        onChange={(e) => setT2OtherTaskCount(Math.min(5, Math.max(0, Number(e.target.value))))}
                        className="h-8 w-16 bg-white text-center text-xs font-semibold"
                        disabled={isReadOnly}
                      />
                      <span className="whitespace-nowrap text-xs text-slate-500">
                        nhiệm vụ = <strong>{Math.min(10, t2OtherTaskCount * 2)} điểm</strong>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Xếp loại chất lượng đơn vị & tỷ lệ biểu quyết */}
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="text-base font-semibold text-slate-900">Xếp loại chất lượng đơn vị</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 pt-5 text-xs">
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-700">
                <Users className="h-4 w-4 shrink-0 text-slate-500" />
                <span>
                  Chủ trì: <strong>{meetingChairman || "—"}</strong> · Thư ký: <strong>{meetingSecretary || "—"}</strong> · Có mặt:{" "}
                  <strong>
                    {attendeeCount || totalStaffCount || 0}/{totalStaffCount || 0}
                  </strong>
                </span>
              </div>

              <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <Label className="block text-xs font-semibold text-slate-900">Mức xếp loại đề xuất</Label>
                  <span className="text-xs text-slate-500">
                    Gợi ý: {totalScore100 >= 90 ? "Hoàn thành xuất sắc" : totalScore100 >= 70 ? "Hoàn thành tốt nhiệm vụ" : "Hoàn thành nhiệm vụ"}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                  <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 bg-white p-2.5 transition-colors hover:border-slate-300">
                    <input
                      type="radio"
                      name="proposedRating"
                      value="HOAN_THANH_XUAT_SAC_NHIEM_VU"
                      checked={proposedRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"}
                      onChange={() => setProposedRating("HOAN_THANH_XUAT_SAC_NHIEM_VU")}
                      disabled={isReadOnly}
                    />
                    <span className="text-xs font-semibold text-slate-900">Hoàn thành xuất sắc</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 bg-white p-2.5 transition-colors hover:border-slate-300">
                    <input
                      type="radio"
                      name="proposedRating"
                      value="HOAN_THANH_TOT_NHIEM_VU"
                      checked={proposedRating === "HOAN_THANH_TOT_NHIEM_VU"}
                      onChange={() => setProposedRating("HOAN_THANH_TOT_NHIEM_VU")}
                      disabled={isReadOnly}
                    />
                    <span className="text-xs font-semibold text-slate-900">Hoàn thành tốt</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 bg-white p-2.5 transition-colors hover:border-slate-300">
                    <input
                      type="radio"
                      name="proposedRating"
                      value="HOAN_THANH_NHIEM_VU"
                      checked={proposedRating === "HOAN_THANH_NHIEM_VU"}
                      onChange={() => setProposedRating("HOAN_THANH_NHIEM_VU")}
                      disabled={isReadOnly}
                    />
                    <span className="text-xs font-semibold text-slate-900">Hoàn thành nhiệm vụ</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 bg-white p-2.5 transition-colors hover:border-slate-300">
                    <input
                      type="radio"
                      name="proposedRating"
                      value="KHONG_HOAN_THANH_NHIEM_VU"
                      checked={proposedRating === "KHONG_HOAN_THANH_NHIEM_VU"}
                      onChange={() => setProposedRating("KHONG_HOAN_THANH_NHIEM_VU")}
                      disabled={isReadOnly}
                    />
                    <span className="text-xs font-semibold text-slate-900">Không hoàn thành</span>
                  </label>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                <Label className="block text-xs font-semibold text-slate-900">Tỷ lệ biểu quyết tán thành (%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={voteRatioQuality}
                  onChange={(e) => setVoteRatioQuality(Number(e.target.value))}
                  disabled={isReadOnly}
                  className="h-8 w-24 bg-white text-center text-sm font-semibold"
                />
              </div>
            </CardContent>
          </Card>

          {/* Danh hiệu thi đua tập thể */}
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="flex flex-col gap-3 border-b border-slate-200 pb-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-base font-semibold text-slate-900">Danh hiệu thi đua tập thể</CardTitle>
              {unitTitleProposed !== "NONE" && (
                <Button size="sm" variant="outline" onClick={handleExportCollectiveReportWithData}>
                  <Download className="h-4 w-4" />
                  Xuất báo cáo thành tích
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    value: "TITLE_LDTT_TT",
                    title: "Tập thể Lao động tiên tiến",
                    rule: "100% CB-GV hoàn thành NV + Tối thiểu 70% đạt LĐTT + Không ai bị Cảnh cáo.",
                  },
                  {
                    value: "TITLE_LDXS_TT",
                    title: "Tập thể Lao động xuất sắc",
                    rule: "Đạt LĐTT_TT + Có ít nhất 01 cá nhân đạt CSTĐCS + Không ai bị Khiển trách.",
                  },
                  {
                    value: "TITLE_BK_BCT_TT",
                    title: "Bằng khen Bộ Công Thương (Tập thể)",
                    rule: "02 năm liên tục đạt Tập thể Lao động xuất sắc + Nội bộ đoàn kết, không kỷ luật (Mẫu 10).",
                  },
                  {
                    value: "TITLE_BK_TTCP_TT",
                    title: "Bằng khen Thủ tướng Chính phủ (Tập thể)",
                    rule: "Đã có Bằng khen Bộ và 05 năm tiếp theo liên tục đạt Tập thể Lao động xuất sắc (Mẫu 12).",
                  },
                  {
                    value: "NONE",
                    title: "Không đề xuất",
                    rule: "Đơn vị chưa đủ điều kiện hoặc không tham gia bình xét tập thể năm nay.",
                  },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-lg border p-3.5",
                      unitTitleProposed === opt.value
                        ? "border-[#21409A] bg-[#21409A]/5"
                        : "border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    <input
                      type="radio"
                      name="unitTitle"
                      value={opt.value}
                      checked={unitTitleProposed === opt.value}
                      onChange={(e) => setUnitTitleProposed(e.target.value)}
                      disabled={isReadOnly}
                      className="mt-1"
                    />
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{opt.title}</div>
                      <div className="mt-0.5 text-xs text-slate-500">{opt.rule}</div>
                    </div>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Báo cáo thành tích tập thể (Mẫu 04 / Mẫu 05) */}
          {unitTitleProposed !== "NONE" && (
            <Card className="border-slate-200 bg-white shadow-xs">
              <CardHeader className="flex flex-col gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Báo cáo thành tích tập thể ({unitTitleProposed === "TITLE_LDXS_TT" ? "Mẫu 05 - LĐXS" : "Mẫu 04 - LĐTT"})
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={handleExportCollectiveReportWithData}>
                    <Download className="h-4 w-4" />
                    Xuất báo cáo
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsCollectiveReportOpen(!isCollectiveReportOpen)}
                    className="h-8 w-8 p-0"
                    aria-label={isCollectiveReportOpen ? "Thu gọn" : "Mở rộng"}
                  >
                    {isCollectiveReportOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
              </CardHeader>

              {isCollectiveReportOpen && (
                <CardContent className="space-y-6 pt-4">
                  {/* I. Sơ lược đặc điểm, tình hình (mục chính thức của Mẫu 04/05) */}
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <h4 className="text-sm font-semibold text-slate-900">
                      I. Sơ lược đặc điểm, tình hình & chức năng nhiệm vụ
                    </h4>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <div>
                        <Label className="text-xs font-medium">Trụ sở chính</Label>
                        <Input
                          className="mt-1 h-8 bg-white text-xs"
                          value={collectiveReport.address}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, address: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">Điện thoại</Label>
                        <Input
                          className="mt-1 h-8 bg-white text-xs"
                          value={collectiveReport.phone}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, phone: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">Website / Email</Label>
                        <Input
                          className="mt-1 h-8 bg-white text-xs"
                          value={collectiveReport.website}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, website: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-2">
                      <div>
                        <Label className="text-xs font-medium">Quá trình thành lập & phát triển</Label>
                        <Textarea
                          className="mt-1 min-h-[60px] bg-white text-xs"
                          value={collectiveReport.establishmentHistory}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, establishmentHistory: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">Cơ cấu tổ chức & nhân sự</Label>
                        <Textarea
                          className="mt-1 min-h-[60px] bg-white text-xs"
                          value={collectiveReport.organizationOverview}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, organizationOverview: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs font-medium">Chức năng, nhiệm vụ</Label>
                      <Input
                        className="mt-1 h-8 bg-white text-xs"
                        value={collectiveReport.functionsAndTasks}
                        onChange={(e) => setCollectiveReport({ ...collectiveReport, functionsAndTasks: e.target.value })}
                        disabled={isReadOnly}
                      />
                    </div>
                  </div>

                  {/* II. Thành tích đạt được */}
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <h4 className="text-sm font-semibold text-slate-900">II. Thành tích đạt được</h4>
                    <div className="space-y-3">
                      <div>
                        <Label className="text-xs font-medium">1. Kết quả thực hiện nhiệm vụ chính trị, chuyên môn, NCKH</Label>
                        <Textarea
                          className="mt-1 min-h-[60px] bg-white text-xs"
                          value={collectiveReport.tasksResult || reportKetQua2}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, tasksResult: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">2. Biện pháp, nguyên nhân đạt thành tích; phong trào thi đua</Label>
                        <Textarea
                          className="mt-1 min-h-[50px] bg-white text-xs"
                          value={collectiveReport.measuresAndCauses || reportPhuongHuong}
                          onChange={(e) => setCollectiveReport({ ...collectiveReport, measuresAndCauses: e.target.value })}
                          disabled={isReadOnly}
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div>
                          <Label className="text-xs font-medium">3. Thực hiện chủ trương, chính sách Đảng, pháp luật</Label>
                          <Textarea
                            className="mt-1 min-h-[50px] bg-white text-xs"
                            value={collectiveReport.partyPolicyCompliance || reportKetQua1}
                            onChange={(e) => setCollectiveReport({ ...collectiveReport, partyPolicyCompliance: e.target.value })}
                            disabled={isReadOnly}
                          />
                        </div>
                        <div>
                          <Label className="text-xs font-medium">4. Hoạt động của tổ chức Đảng, đoàn thể</Label>
                          <Textarea
                            className="mt-1 min-h-[50px] bg-white text-xs"
                            value={collectiveReport.partyAndUnionActivities || reportKetQua3}
                            onChange={(e) => setCollectiveReport({ ...collectiveReport, partyAndUnionActivities: e.target.value })}
                            disabled={isReadOnly}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* III. Danh hiệu thi đua & hình thức khen thưởng đã nhận */}
                  <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <h4 className="text-sm font-semibold text-slate-900">
                      III. Danh hiệu thi đua & hình thức khen thưởng đã nhận
                    </h4>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900">1. Danh hiệu thi đua</span>
                        {!isReadOnly && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 bg-white text-xs"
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
                            <Plus className="h-4 w-4" />
                            Thêm năm
                          </Button>
                        )}
                      </div>
                      <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
                        <Table className="text-xs">
                          <TableHeader>
                            <TableRow className="bg-slate-50 hover:bg-slate-50">
                              <TableHead className="w-28 text-center">Năm học</TableHead>
                              <TableHead className="w-48">Danh hiệu thi đua</TableHead>
                              <TableHead>Số, ngày QĐ công nhận; cơ quan ban hành</TableHead>
                              {!isReadOnly && <TableHead className="w-12 text-center">Xóa</TableHead>}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {collectiveReport.emulationHistory.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={isReadOnly ? 3 : 4} className="py-4 text-center text-slate-500">
                                  Chưa có danh hiệu nào.
                                </TableCell>
                              </TableRow>
                            )}
                            {collectiveReport.emulationHistory.map((item, idx) => (
                              <TableRow key={idx}>
                                <TableCell className="p-1.5 text-center">
                                  <Input
                                    className="h-8 bg-white text-center text-xs"
                                    value={item.year}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.emulationHistory];
                                      next[idx].year = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, emulationHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </TableCell>
                                <TableCell className="p-1.5">
                                  <Input
                                    className="h-8 bg-white text-xs font-medium"
                                    value={item.title}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.emulationHistory];
                                      next[idx].title = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, emulationHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </TableCell>
                                <TableCell className="p-1.5">
                                  <Input
                                    className="h-8 bg-white text-xs"
                                    value={item.decisionInfo}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.emulationHistory];
                                      next[idx].decisionInfo = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, emulationHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </TableCell>
                                {!isReadOnly && (
                                  <TableCell className="p-1.5 text-center">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-8 w-8 p-0 text-red-600 hover:bg-red-50"
                                      aria-label="Xóa dòng"
                                      onClick={() => {
                                        const next = collectiveReport.emulationHistory.filter((_, i) => i !== idx);
                                        setCollectiveReport({ ...collectiveReport, emulationHistory: next });
                                      }}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </TableCell>
                                )}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900">2. Hình thức khen thưởng</span>
                        {!isReadOnly && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 bg-white text-xs"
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
                            <Plus className="h-4 w-4" />
                            Thêm năm
                          </Button>
                        )}
                      </div>
                      <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
                        <Table className="text-xs">
                          <TableHeader>
                            <TableRow className="bg-slate-50 hover:bg-slate-50">
                              <TableHead className="w-28 text-center">Năm học</TableHead>
                              <TableHead className="w-48">Hình thức khen thưởng</TableHead>
                              <TableHead>Số, ngày QĐ khen thưởng; cơ quan ban hành</TableHead>
                              {!isReadOnly && <TableHead className="w-12 text-center">Xóa</TableHead>}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {collectiveReport.awardHistory.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={isReadOnly ? 3 : 4} className="py-4 text-center text-slate-500">
                                  Chưa có hình thức khen thưởng nào.
                                </TableCell>
                              </TableRow>
                            )}
                            {collectiveReport.awardHistory.map((item, idx) => (
                              <TableRow key={idx}>
                                <TableCell className="p-1.5 text-center">
                                  <Input
                                    className="h-8 bg-white text-center text-xs"
                                    value={item.year}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.awardHistory];
                                      next[idx].year = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, awardHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </TableCell>
                                <TableCell className="p-1.5">
                                  <Input
                                    className="h-8 bg-white text-xs font-medium"
                                    value={item.awardForm}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.awardHistory];
                                      next[idx].awardForm = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, awardHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </TableCell>
                                <TableCell className="p-1.5">
                                  <Input
                                    className="h-8 bg-white text-xs"
                                    value={item.decisionInfo}
                                    onChange={(e) => {
                                      const next = [...collectiveReport.awardHistory];
                                      next[idx].decisionInfo = e.target.value;
                                      setCollectiveReport({ ...collectiveReport, awardHistory: next });
                                    }}
                                    disabled={isReadOnly}
                                  />
                                </TableCell>
                                {!isReadOnly && (
                                  <TableCell className="p-1.5 text-center">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-8 w-8 p-0 text-red-600 hover:bg-red-50"
                                      aria-label="Xóa dòng"
                                      onClick={() => {
                                        const next = collectiveReport.awardHistory.filter((_, i) => i !== idx);
                                        setCollectiveReport({ ...collectiveReport, awardHistory: next });
                                      }}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </TableCell>
                                )}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
          )}

          {/* Chữ ký Trưởng đơn vị */}
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="flex flex-col gap-2 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base font-semibold text-slate-900">Chữ ký Trưởng đơn vị</CardTitle>
              <Button
                size="sm"
                type="button"
                variant={unitLeaderSignature ? "outline" : "default"}
                onClick={() => setOpenLeaderSigModal(true)}
                disabled={isReadOnly}
                className={cn(!unitLeaderSignature && "bg-[#21409A] text-white hover:bg-[#1a347d]")}
              >
                <Pen className="h-4 w-4" />
                {unitLeaderSignature ? "Ký lại" : "Ký xác nhận"}
              </Button>
            </CardHeader>
            <CardContent className="pb-4 pt-4">
              <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-slate-700">Họ tên người ký</Label>
                  <Input
                    value={unitLeaderName}
                    onChange={(e) => setUnitLeaderName(e.target.value)}
                    placeholder="VD: TS. Nguyễn Văn A"
                    disabled={isReadOnly}
                    className="h-8 max-w-sm bg-white text-xs font-medium"
                  />
                </div>

                <div className="flex min-h-[100px] flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-3">
                  {unitLeaderSignature ? (
                    <div className="space-y-1.5 text-center">
                      <div className="inline-block rounded border border-slate-200 bg-slate-50 p-1.5 shadow-2xs">
                        <img
                          src={unitLeaderSignature}
                          alt="Chữ ký Trưởng đơn vị"
                          className="mx-auto max-h-20 max-w-[200px] object-contain"
                        />
                      </div>
                      <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Đã có chữ ký
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 py-2 text-center">
                      <FileSignature className="mx-auto h-5 w-5 text-slate-300" />
                      <div className="text-xs font-medium text-slate-500">Chưa có chữ ký</div>
                      <Button
                        size="sm"
                        type="button"
                        variant="outline"
                        onClick={() => setOpenLeaderSigModal(true)}
                        disabled={isReadOnly}
                      >
                        <Pen className="h-4 w-4" />
                        Ký tên
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="outline" onClick={() => handleTabChange("meeting_individual")}>
              <ArrowLeft className="h-4 w-4" />
              Quay lại
            </Button>
            <div className="flex items-center gap-3">
              <Button type="button" variant="outline" onClick={handleSaveDraft} disabled={saving || isReadOnly}>
                <Save className="h-4 w-4" />
                Lưu nháp
              </Button>
              <Button
                type="button"
                onClick={handleCompleteStep2}
                disabled={saving || isReadOnly}
                className="bg-[#21409A] text-white hover:bg-[#1a347d]"
              >
                Hoàn thành & tiếp tục
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            BƯỚC 3: TỔNG HỢP GÓI HỒ SƠ CV 882 & KÝ NỘP CẤP TRƯỜNG
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="proposal" className="space-y-6 pt-4">
          {/* Phân quyền: Thư ký lưu hồ sơ, Trưởng đơn vị ký duyệt & nộp */}
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-700">
            <AlertCircle className="h-4 w-4 shrink-0 text-slate-500" />
            {isSecretary ? (
              <span>
                Thư ký lưu hồ sơ; <strong>Trưởng đơn vị</strong> ký duyệt và nộp lên cấp Trường.
              </span>
            ) : (
              <span>Kiểm tra danh sách đề xuất trước khi ký duyệt và nộp lên Hội đồng Trường.</span>
            )}
          </div>

          {/* Tổng hợp đề nghị khen thưởng */}
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="text-base font-semibold text-slate-900">Tổng hợp đề nghị khen thưởng</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <span className="block text-xs text-slate-500">Danh hiệu tập thể</span>
                  <div className="mt-1 text-sm font-semibold text-slate-900">{formatAwardTitle(unitTitleProposed)}</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <span className="block text-xs text-slate-500">Lao động tiên tiến</span>
                  <div className="mt-1 text-sm font-semibold text-slate-900">{totalEligibleLdtt} cá nhân</div>
                </div>
                <div
                  className={cn(
                    "rounded-lg border p-3",
                    isCeilingExceeded ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"
                  )}
                >
                  <span className="block text-xs text-slate-500">Chiến sĩ thi đua cơ sở</span>
                  <div className={cn("mt-1 text-sm font-semibold", isCeilingExceeded ? "text-red-600" : "text-slate-900")}>
                    {cstdcsNominatedCount} / {cstdcsQuota} cá nhân {isCeilingExceeded && "(vượt trần)"}
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white text-xs">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-900">
                  <span>Cá nhân được đề xuất</span>
                  <span className="text-xs font-normal text-slate-500">
                    {nominations.filter((n) => n.isRecommended).length} cá nhân
                  </span>
                </div>
                <div className="max-h-48 divide-y divide-slate-200 overflow-y-auto">
                  {nominations.filter((n) => n.isRecommended).length === 0 ? (
                    <div className="p-3 text-center text-slate-500">Chưa có cá nhân nào được đề xuất.</div>
                  ) : (
                    nominations
                      .filter((n) => n.isRecommended)
                      .map((n, i) => (
                        <div key={i} className="flex items-center justify-between px-3 py-2 hover:bg-slate-50">
                          <div>
                            <span className="font-semibold text-slate-900">{n.userFullName}</span>
                            <span className="ml-2 font-mono text-slate-500">{n.personalId || "VC"}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-xs font-medium",
                                n.awardTitle?.toUpperCase().includes("CSTD")
                                  ? "border-amber-200 bg-amber-50 text-amber-700"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              )}
                            >
                              {formatAwardTitle(n.awardTitle)}
                            </Badge>
                            {n.votePercentage != null && (
                              <span className="font-medium text-slate-500">{n.votePercentage}% phiếu</span>
                            )}
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tờ trình & gói hồ sơ thi đua số hóa */}
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="text-base font-semibold text-slate-900">Tờ trình & hồ sơ nộp cấp Trường</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-5">
              <div className="grid grid-cols-1 gap-4 border-b border-slate-200 pb-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Số tờ trình <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    placeholder="VD: 25/TTr-FIT"
                    value={proposalNumber}
                    onChange={(e) => setProposalNumber(e.target.value)}
                    disabled={isReadOnly}
                    className="bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Ngày ký <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    type="date"
                    value={proposalDate}
                    onChange={(e) => setProposalDate(e.target.value)}
                    disabled={isReadOnly}
                    className="bg-white"
                  />
                </div>
              </div>

              {/* Vượt trần: bắt buộc giải trình đặc cách */}
              {isCeilingExceeded && (
                <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    Cần giải trình đặc cách
                  </div>
                  <p className="text-xs leading-relaxed text-amber-700">
                    Đề xuất <strong>{cstdcsNominatedCount}</strong> CSTĐCS vượt chỉ tiêu <strong>{cstdcsQuota}</strong>; hồ sơ sẽ chuyển Hội đồng Trường xét đặc cách.
                  </p>

                  <div className="space-y-2 pt-1">
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-900">
                      <input
                        type="checkbox"
                        checked={hasExceptionExplanation}
                        onChange={(e) => setHasExceptionExplanation(e.target.checked)}
                        className="h-4 w-4 rounded border-amber-200"
                        disabled={isReadOnly}
                      />
                      Đính kèm văn bản giải trình
                    </label>

                    {hasExceptionExplanation && (
                      <div className="space-y-3 pt-2">
                        <div>
                          <Label className="text-xs font-semibold text-slate-900">
                            Tóm tắt giải trình <span className="text-red-600">*</span>
                          </Label>
                          <Textarea
                            rows={3}
                            placeholder="VD: cá nhân có giải thưởng quốc tế, công trình khoa học tiêu biểu..."
                            value={exceptionExplanationText}
                            onChange={(e) => setExceptionExplanationText(e.target.value)}
                            disabled={isReadOnly}
                            className="bg-white text-xs"
                          />
                        </div>
                        <div>
                          <AttachmentUploader
                            label="Văn bản giải trình (PDF/Scan)"
                            value={exceptionAttachmentUrl}
                            onChange={setExceptionAttachmentUrl}
                            disabled={isReadOnly}
                            placeholder="https://storage.iuh.edu.vn/giai_trinh_dac_cach.pdf"
                            helpText="Bản scan có chữ ký Trưởng đơn vị kèm minh chứng thành tích."
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Gói hồ sơ thi đua số hóa (Mục III.2 CV 882) */}
              <div className="space-y-4">
                <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center">
                    <h4 className="text-sm font-semibold text-slate-900">Gói hồ sơ số hóa (Mục III.2 CV 882)</h4>
                    <Button
                      type="button"
                      onClick={handleDownloadAllZipPackage}
                      className="shrink-0 bg-[#21409A] text-white hover:bg-[#1a347d]"
                    >
                      <FolderDown className="h-4 w-4" />
                      Tải gói ZIP
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {[
                      { form: "Mẫu số 1", type: "Word", title: "Tờ trình đề nghị khen thưởng", action: handleExportToTrinhWithData, label: "Tải Tờ trình" },
                      { form: "Mẫu số 2", type: "Word", title: "Biên bản họp thi đua đơn vị", action: handleExportBienBanThiDuaDonVi, label: "Tải Biên bản" },
                      { form: "Mẫu số 3", type: "Excel", title: "Bảng tổng hợp đề nghị khen thưởng", action: handleExportMau03Excel, label: "Tải Bảng tổng hợp" },
                    ].map((doc) => (
                      <div
                        key={doc.form}
                        className="flex flex-col justify-between space-y-2 rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <Badge variant="outline" className="border-slate-200 bg-slate-50 text-xs font-medium text-slate-700">
                              {doc.form}
                            </Badge>
                            <span className="font-mono text-xs text-slate-500">{doc.type}</span>
                          </div>
                          <h5 className="mt-1.5 line-clamp-1 text-sm font-semibold text-slate-900">{doc.title}</h5>
                        </div>
                        <Button type="button" size="sm" variant="outline" onClick={doc.action} className="w-full">
                          <Download className="h-4 w-4" />
                          {doc.label}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <Label className="text-xs font-semibold text-slate-700">Tệp đính kèm khác (tùy chọn)</Label>
                  <Input
                    type="url"
                    value={scannedSummaryListUrl}
                    onChange={(e) => setScannedSummaryListUrl(e.target.value)}
                    placeholder="https://storage.iuh.edu.vn/..."
                    disabled={isReadOnly}
                    className="h-8 bg-white text-xs"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="outline" onClick={() => handleTabChange("collective")}>
              <ArrowLeft className="h-4 w-4" />
              Quay lại
            </Button>
            <div className="flex items-center gap-3">
              <Button type="button" variant="outline" onClick={handleSaveDraft} disabled={saving || isReadOnly}>
                <Save className="h-4 w-4" />
                Lưu nháp
              </Button>
              {isSecretary ? (
                <Button
                  type="button"
                  onClick={async () => {
                    await handleSaveDraft();
                    toast.success(MSG.secretarySaved);
                  }}
                  disabled={saving || isReadOnly}
                  className="bg-[#21409A] text-white hover:bg-[#1a347d]"
                >
                  <Save className="h-4 w-4" />
                  Lưu chờ duyệt
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleSubmit}
                  disabled={saving || isReadOnly}
                  className="bg-[#21409A] text-white hover:bg-[#1a347d]"
                >
                  <Send className="h-4 w-4" />
                  Ký duyệt & nộp
                </Button>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <SignatureCaptureModal
        open={openLeaderSigModal}
        onOpenChange={setOpenLeaderSigModal}
        onConfirm={(signatureDataUrl) => {
          setUnitLeaderSignature(signatureDataUrl);
          toast.success(MSG.signatureSaved);
        }}
        initialSignatureUrl={unitLeaderSignature}
        title="Chữ ký Trưởng đơn vị"
        description="Vẽ hoặc tải ảnh chữ ký để chèn vào báo cáo thành tích tập thể và biểu mẫu đề xuất."
      />

      <VotingQrDialog
        open={openVotingQrModal}
        onOpenChange={setOpenVotingQrModal}
        periodId={selectedPeriodId}
        departmentId={selectedDeptId}
        periodName={selectedPeriod?.name}
        departmentName={currentDept?.departmentName}
        attendeeCount={Number(attendeeCount) || staffEvaluations.length || 10}
      />
    </div>
  );
}
