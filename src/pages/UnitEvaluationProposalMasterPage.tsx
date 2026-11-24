import { IndividualReviewPanel } from "@/features/evaluation/meeting/IndividualReviewPanel";
import { UnitExtraForms } from "@/features/evaluation/UnitExtraForms";
import { NO_SCHOOL } from "@/features/evaluation/schoolMode";
import { useQuery } from "@tanstack/react-query";
import type { SourceContext } from "@/services/formTemplate.types";
import { formTemplateApi, type SupplementItem } from "@/features/evaluation/formTemplates";
import { SupplementForms } from "@/features/evaluation/SupplementForms";
import { buildMau06Data, type DossierForExport } from "@/features/evaluation/exportDossier";
import { exportForm, fillForm, type FormTemplateCode } from "@/features/evaluation/formTemplates";
import { PageLoading } from "@/components/common/PageLoading";
import { ActivePeriodLabel } from "@/components/evaluation/ActivePeriodLabel";
import { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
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
  ArrowRight,
  ArrowLeft,
  Download,
  ChevronDown,
  ChevronUp,
  FileSignature,
  FolderDown,
  FlaskConical,
  MessageSquareText,
  Clock3,
  XCircle,
  Eye,
} from "lucide-react";
import { Pagination } from "@/components/common/Pagination";
import { DocumentPreviewDialog, type PreviewDoc } from "@/features/evaluation/components/DocumentPreviewDialog";
import { useAuth } from "@/context/AuthContext";
import { LeaderCommentsPanel } from "@/components/evaluation/LeaderCommentsPanel";
import { exportMau0102, isWorkerForm, LEADER_PART_BLANK, mau0102Blob, mau03PartyBlob, part4From, type Mau0102Part3 } from "@/features/evaluation/exportDossier";
import { usePartyCells } from "@/features/users/hooks/usePartyCells";
import type { LeaderCommentRow } from "@/features/evaluation/api";
import { useEvaluationDevTools } from "@/features/evaluation/useEvaluationDevTools";
import { PageHeader } from "@/components/common/PageHeader";
import { ProgressSteps, type ProgressStep } from "@/components/common/ProgressSteps";
import { DossierTaskList, type DossierTask } from "@/features/evaluation/components/DossierTaskList";
import { cn, getErrorMessage } from "@/lib/utils";
import { UNIT_PROPOSAL_MESSAGES as MSG } from "@/constants/messages-unit-proposal";
import { saveAs } from "file-saver";
import { evaluationApi } from "@/features/evaluation/api";
import { meetingApi } from "@/features/evaluation/meeting/api";
import { achievementApi } from "@/features/evaluation/history";
import {
  agreement, buildMau01, buildMau02, buildMau0405, mau03Bytes, UNIT_TITLE_LABEL, type UnitDossierExport,
} from "@/features/evaluation/exportUnitDossier";

import {
  buildMau07Data, EMPTY_MAU07, MAU07_I, MAU07_II1, MAU07_II2, mau07Json, mau07Totals, mau07Valid, parseMau07, type Mau07Input,
} from "@/features/evaluation/mau07";

const reportGender = (json?: string | null): string => {
  try {
    return JSON.parse(json || "{}").gender ?? "";
  } catch {
    return "";
  }
};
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";

// Ô tải bản scan có chữ ký: file được tải lên server, giá trị lưu là key do server cấp (PHASE-10 WP3)
interface AttachmentUploaderProps {
  label: string;
  value: string;
  onChange: (key: string) => void;
  /** Tải file lên, trả key lưu trữ. */
  upload: (file: File) => Promise<string>;
  disabled?: boolean;
  required?: boolean;
  helpText?: string;
}

function AttachmentUploader({ label, value, onChange, upload, disabled = false, required = false, helpText }: AttachmentUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { // = spring.servlet.multipart.max-file-size
      toast.error(MSG.fileTooLarge);
      return;
    }
    setUploading(true);
    try {
      onChange(await upload(file));
      toast.success(MSG.attachFileSuccess);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không tải được tệp lên."));
    } finally {
      setUploading(false);
    }
  };

  // key dạng .../{uuid}_{tên file}
  const displayName = value ? (value.split("/").pop() ?? value).replace(/^[0-9a-f-]{36}_/, "") : "";

  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold text-slate-800">
        {label} {required && <span className="text-red-600">*</span>}
      </Label>
      <input type="file" ref={fileInputRef} className="hidden" accept=".pdf,.png,.jpg,.jpeg" onChange={handleFileSelect} disabled={disabled} />
      {value ? (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs">
          <button type="button" className="flex min-w-0 items-center gap-2 text-left" onClick={() => evaluationApi.openDossierScan(value).catch(() => toast.error("Không mở được tệp."))}>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="truncate font-semibold text-slate-900 underline-offset-2 hover:underline">{displayName}</span>
          </button>
          {!disabled && (
            <div className="ml-2 flex shrink-0 items-center gap-1">
              <Button type="button" variant="outline" size="sm" className="h-7 bg-white text-xs" loading={uploading} onClick={() => fileInputRef.current?.click()}>
                Đổi file
              </Button>
              <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0 text-slate-500 hover:text-red-600" onClick={() => onChange("")} aria-label="Xóa tệp">
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => fileInputRef.current?.click()}
          className="w-full rounded-lg border border-dashed border-slate-300 p-3.5 text-center transition-colors hover:border-primary hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-50"
        >
          <UploadCloud className="mx-auto mb-1 h-5 w-5 text-slate-400" />
          <span className="block text-xs font-medium text-slate-700">{uploading ? "Đang tải lên..." : "Chọn file scan"}</span>
          <span className="mt-0.5 block text-xs text-slate-500">PDF, JPG, PNG · tối đa 10MB</span>
        </button>
      )}
      {helpText && <p className="text-xs text-slate-500">{helpText}</p>}
    </div>
  );
}

// Normalize tab key to one of 3 streamlined wizard steps:
// 1. "meeting_individual" (Họp Đơn Vị & Bình Xét Cá Nhân)
// 2. "collective" (Đánh Giá Tập Thể Đơn Vị - Mẫu 07)
// 3. "proposal" (Tổng Hợp Gói CV 882 & Ký Nộp Cấp Trường)
/**
 * "yyyy-MM-dd" theo giờ địa phương. Server trả ngày dạng UTC (21/11 00:00 giờ VN = "2026-11-20T17:00Z"):
 * cắt chuỗi trước "T" làm ngày lùi 1 ngày sau mỗi lần lưu (và làm chữ ký thư ký trên biên bản mất hiệu lực).
 */
const localDay = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime())
    ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "";
};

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
  // Mở từ trang "Hồ sơ đã nộp": chỉ xem / tải bộ hồ sơ của đợt và đơn vị được chọn
  const location = useLocation();
  const archiveView = location.pathname === "/evaluation/submitted-dossiers/unit";
  const archivePeriodId = searchParams.get("periodId");
  const archiveDeptId = searchParams.get("departmentId");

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
  // "Thông tin bổ sung" của các mẫu đơn vị (phương án A) đang sửa — gộp với bản đã lưu khi xuất và khi lưu hồ sơ
  const [unitExtras, setUnitExtras] = useState<Record<string, Record<string, unknown>>>({});
  const extrasOf = (code: string) => ({ ...(dossier?.extraValues?.[code] ?? {}), ...(unitExtras[code] ?? {}) });
  /** Biểu mẫu của đơn vị: hệ thống tự lấy dữ liệu theo đợt + đơn vị đang chọn (danh sách danh hiệu theo mốc…). */
  const unitContext = () => ({ periodId: selectedPeriodId || undefined, departmentId: selectedDeptId || undefined });
  const fill = (code: FormTemplateCode, data: Record<string, unknown>) => fillForm(code, { ...extrasOf(code), ...data }, undefined, unitContext());
  const exportUnit = (code: FormTemplateCode, data: Record<string, unknown>, fileName: string) => exportForm(code, { ...extrasOf(code), ...data }, fileName, undefined, unitContext());

  const currentDept = departments.find((d) => d.id === selectedDeptId);
  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const [staffEvaluations, setStaffEvaluations] = useState<PersonalEvaluationResponseDto[]>([]);

  const [unitEval, setUnitEval] = useState<UnitEvaluationResponseDto | null>(null);
  const [dossier, setDossier] = useState<EmulationDossierResponseDto | null>(null);
  const [precheck, setPrecheck] = useState<UnitPrecheckSummaryDto | null>(null);
  const [saving, setSaving] = useState(false);

  // Chữ ký (PHASE-14): Trưởng đơn vị và thư ký cuộc họp ký bằng chữ ký Profile — không vẽ / scan trên trang này
  const [meetingSecretaryId, setMeetingSecretaryId] = useState<string>("");
  /** Nhận xét của lãnh đạo (Mẫu 01/02 III) — mở sau khi họp xong. */
  const [leaderComments, setLeaderComments] = useState<import("@/features/evaluation/api").LeaderComments | null>(null);
  /** PHASE-15: quyết định đã ký — điền mục IV Mẫu 01/02 và phần Nhà trường Mẫu 07. */
  const [decision, setDecision] = useState<import("@/features/evaluation/api").SchoolDecision | null>(null);

  // Trạng thái cuộc họp & phiên bỏ phiếu kín của đơn vị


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
  const [reportKetQua1, setReportKetQua1] = useState("");
  const [reportKetQua2, setReportKetQua2] = useState("");
  const [reportKetQua3, setReportKetQua3] = useState("");
  const [reportKetQua4, setReportKetQua4] = useState("");
  const [reportTonTai, setReportTonTai] = useState("");
  const [reportNguyenNhan, setReportNguyenNhan] = useState("");
  const [reportPhuongHuong, setReportPhuongHuong] = useState("");
  const [proposedRating, setProposedRating] =
    useState<AnnualEvaluationRating | undefined>(undefined);

  // ── MẪU 07: Phiếu tự chấm điểm đơn vị (Thang 100 điểm chuẩn) ───────
  // ── THÔNG TIN CUỘC HỌP CHUNG CỦA ĐƠN VỊ (Mẫu 05, 08 & Biên bản 02) ────
  const [meetingDate, setMeetingDate] = useState("");
  const [totalStaffCount, setTotalStaffCount] = useState<number>(0);
  // Số người dự họp lấy từ vòng 1 cuộc họp đơn vị (mẫu số tỷ lệ biểu quyết, PHASE-10 S2-D2)
  const [attendeeCount, setAttendeeCount] = useState<number>(0);
  const [absentCount, setAbsentCount] = useState<number>(0);
  const [voteRatioQuality, setVoteRatioQuality] = useState<number>(100);
  const [scannedQualityMinutesUrl, setScannedQualityMinutesUrl] = useState("");
  const [scannedMinutesUrl, setScannedMinutesUrl] = useState("");

  // ── BÌNH XÉT THI ĐUA (Tờ trình 01, Bảng tổng hợp Mẫu 03) ──────────
  const [unitTitleProposed, setUnitTitleProposed] = useState("NONE");
  const [proposalNumber, setProposalNumber] = useState("");
  // Mẫu 07: Phiếu đánh giá, xếp loại chất lượng đơn vị (PHASE-13) — không điền sẵn điểm
  const [mau07, setMau07] = useState<Mau07Input>(EMPTY_MAU07);
  const [proposalDate, setProposalDate] = useState("");
  // Ngày tờ trình = ngày ký duyệt & nộp (PHASE-16 F): BE tự gán lúc nộp; trước khi nộp, bản xem trước dùng hôm nay (giờ Việt Nam)
  const signDay = () => (dossier?.status && dossier.status !== "DRAFT" && dossier.status !== "RETURNED" && proposalDate
    ? proposalDate : new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }));
  const [meetingMinutesNumber, setMeetingMinutesNumber] = useState("");
  const [nominations, setNominations] = useState<EmulationNominationDto[]>([]);
  const devTools = useEvaluationDevTools();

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
    // Thông tin cuộc họp in vào Biên bản Mẫu 2
    meetingLocation: string;
    chairmanName: string;
    chairmanPosition: string;
    secretaryName: string;
    secretaryPosition: string;
    meetingEndTime: string;
    meetingAgreeCount: string;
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
    meetingLocation: "",
    chairmanName: "",
    chairmanPosition: "",
    secretaryName: "",
    secretaryPosition: "",
    meetingEndTime: "",
    meetingAgreeCount: "",
  });
  const meetingLocation = collectiveReport.meetingLocation;
  const meetingChairman = dossier?.leaderName || collectiveReport.chairmanName;
  // Thư ký cuộc họp: chọn trong viên chức của đơn vị (mặc định người có vai trò Thư ký)
  const secretaryOptions = (() => {
    const list = staffEvaluations.map((s) => ({ id: s.userId, name: s.fullName }));
    if (dossier?.meetingSecretaryId && !list.some((o) => o.id === dossier.meetingSecretaryId))
      list.unshift({ id: dossier.meetingSecretaryId, name: dossier.meetingSecretaryName || "Thư ký đơn vị" });
    return list;
  })();
  const meetingSecretary = secretaryOptions.find((o) => o.id === meetingSecretaryId)?.name ?? "";
  const unitLeaderName = dossier?.leaderName || "";
  // Sau khi nộp: bản sao chữ ký lúc nộp; trước khi nộp: chữ ký Profile của Trưởng đơn vị đang đăng nhập
  const unitLeaderSignature = dossier?.leaderSignature || (isDeanOrHead ? user?.signatureUrl ?? "" : "");

  // Giải trình đặc cách nếu vượt trần 15%
  const [hasExceptionExplanation, setHasExceptionExplanation] = useState(false);
  const [exceptionExplanationText, setExceptionExplanationText] = useState("");
  const [exceptionAttachmentUrl, setExceptionAttachmentUrl] = useState("");

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        setPeriods(data);
        const active = archiveView ? data.find((p) => p.id === archivePeriodId) : data.find((p) => p.status === "OPEN");
        if (active) setSelectedPeriodId(active.id);
      })
      .catch((err) => toast.error(getErrorMessage(err, MSG.loadPeriodsFailed)));

    Promise.all([departmentApi.getAll({ size: 100 }), userApi.getMyInfo()])
      .then(([deptRes, userRes]) => {
        const depts = deptRes.data.result.content || [];
        setDepartments(depts);
        const u = userRes.data.result;
        const matched = depts.find((d) => d.departmentName === u.departmentName);
        if (archiveView && archiveDeptId) {
          setSelectedDeptId(archiveDeptId); // backend chỉ cho trưởng đơn vị xem đơn vị mình, TC-HC mọi đơn vị
        } else if (matched) {
          setSelectedDeptId(matched.id);
        } else if (depts.length > 0) {
          setSelectedDeptId(depts[0].id);
        }
      })
      .catch(() => toast.error(MSG.loadDepartmentFailed));
  }, []);

  const [loadingData, setLoadingData] = useState(false);
  /** Tăng sau mỗi lần nạp dữ liệu server — mốc so bản nháp trong trình duyệt. */
  const [loadedTick, setLoadedTick] = useState(0);
  const serverUpdatedAt = useRef(0);
  const loadData = async (periodId: string, deptId: string) => {
    setLoadingData(true);
    try {
      await loadDataInner(periodId, deptId);
    } finally {
      setLoadingData(false);
    }
  };

  const loadDataInner = async (periodId: string, deptId: string) => {
    if (!periodId || !deptId) return;
    try {
      const [evalData, dossierData, precheckData, staffEvals] = await Promise.all([
        evaluationApi.getUnitEvaluation(periodId, deptId),
        evaluationApi.getEmulationDossier(periodId, deptId),
        evaluationApi.getUnitPrecheckSummary(periodId, deptId),
        evaluationApi.getDepartmentEvaluations(deptId, periodId).catch(() => []),
      ]);
      const round1 = await meetingApi.current(periodId, deptId, "UNIT_RATING").catch(() => null);
      const round2 = await meetingApi.current(periodId, deptId, "UNIT_CSTDCS").catch(() => null);

      setUnitEval(evalData);
      setDossier(dossierData);
      setPrecheck(precheckData);
      setStaffEvaluations(staffEvals);

      // Điền Mẫu 06
      setMau07(parseMau07(evalData.criteriaScoresJson));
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

      setProposedRating(evalData.proposedRating || undefined);

      // Cuộc họp chung
      const dateCommon = dossierData.meetingDate || evalData.meetingDate || round1?.openedAt;
      setMeetingDate(localDay(dateCommon));
      const staffTotal = evalData.totalStaffCount || precheckData.totalStaff || 0;
      const attendees = round1?.attendeeCount ?? dossierData.attendeeCount ?? 0;
      setAttendeeCount(attendees);
      setTotalStaffCount(staffTotal);
      setAbsentCount(attendees ? Math.max(0, staffTotal - attendees) : 0);
      setVoteRatioQuality(evalData.voteRatio || 100);

      // Bộ File Scan Minh chứng
      setScannedCollectiveReportUrl(dossierData.scannedCollectiveReportUrl || "");
      setScannedProposalUrl(dossierData.scannedProposalUrl || "");
      setScannedIndividualMinutesUrl(dossierData.scannedIndividualMinutesUrl || "");
      setScannedQualityMinutesUrl(dossierData.scannedQualityMinutesUrl || "");
      setScannedMinutesUrl(dossierData.scannedMinutesUrl || "");
      setScannedSummaryListUrl(dossierData.scannedSummaryListUrl || "");
      setMeetingSecretaryId(dossierData.meetingSecretaryId || "");
      evaluationApi.getLeaderComments(periodId, deptId).then(setLeaderComments).catch(() => setLeaderComments(null));
      evaluationApi.getDecision(periodId).then(setDecision).catch(() => setDecision(null));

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
      // giờ kết thúc họp: chưa nhập thì lấy lúc đóng vòng bầu cuối cùng
      const endAt = round2?.closedAt ?? round1?.closedAt;
      if (endAt) {
        const t = new Date(endAt);
        const hhmm = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
        setCollectiveReport((prev) => (prev.meetingEndTime ? prev : { ...prev, meetingEndTime: hhmm }));
      }

      // Bình xét thi đua
      setProposalNumber(dossierData.proposalNumber || "");
      setProposalDate(localDay(dossierData.proposalDate));
      setUnitTitleProposed(dossierData.unitTitleProposed || "NONE");
      setMeetingMinutesNumber(dossierData.meetingMinutesNumber || "");
      // nominations (with the unit meeting's CSTĐCS votes) come from the server dossier
      setNominations(dossierData.nominations ?? []);

      setHasExceptionExplanation(dossierData.hasExceptionExplanation || false);
      setExceptionExplanationText(dossierData.exceptionExplanationText || "");
      setExceptionAttachmentUrl(dossierData.exceptionAttachmentUrl || "");

      serverUpdatedAt.current = Math.max(Date.parse(dossierData.updatedAt ?? "") || 0, Date.parse(evalData?.updatedAt ?? "") || 0);
      setLoadedTick((t) => t + 1);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.loadDataFailed));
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

  // Cá nhân được đề xuất, gộp theo người (một người có thể được đề xuất cả LĐTT và CSTĐCS)
  const recommendedPeople = (() => {
    const byPerson = new Map<string, { key: string; fullName?: string; personalId?: string; titles: EmulationNominationDto[] }>();
    nominations.filter((n) => n.isRecommended).forEach((n) => {
      const key = n.userId || n.personalId || n.userFullName || "";
      const entry = byPerson.get(key) ?? { key, fullName: n.userFullName, personalId: n.personalId, titles: [] };
      const title = (n.awardTitle || "").toUpperCase().replace("Đ", "D");
      if (!entry.titles.some((t) => (t.awardTitle || "").toUpperCase().replace("Đ", "D") === title)) entry.titles.push(n);
      byPerson.set(key, entry);
    });
    return [...byPerson.values()];
  })();

  const totalEligibleLdtt = Math.max(
    precheck?.eligibleLdttCount ?? 0,
    dossier?.totalEligibleLdtt ?? 0,
    nominatedLdttCount
  );

  // quota = 15% of the unit's LĐTT count (rounded down, CV 882 tr.5), computed by the server
  const cstdcsQuota = precheck?.cstdcsQuota ?? dossier?.cstdcsQuota ?? 0;
  // Giải trình chỉ khi chỉ tiêu = 0 mà vẫn bầu 1 người (S2-D1); chỉ tiêu giảm sau khi đã bầu thì giữ kết quả (PHASE-12 H10)
  const isCeilingExceeded = cstdcsQuota === 0 && cstdcsNominatedCount > 0;





  // Xuất trọn gói hồ sơ thi đua (.ZIP): Don_vi/ (1, 2, 3, 4/5, 7), Ca_nhan/ (01/02), Chi_bo/ (03), CSTDCS/ (06)
  const handleDownloadAllZipPackage = async () => {
    try {
      toast.info(MSG.zipStarting);
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      const cleanDeptName = (currentDept?.departmentName || "DonVi").replace(/[^a-zA-Z0-9_\u00C0-\u1EF9]/g, "_");
      const add = async (folder: string, d: UnitDoc) => {
        try { zip.file(`${folder}/${d.fileName}`, await d.make()); } catch (e) { console.warn("Không thêm được " + d.fileName, e); }
      };
      for (const d of unitDocs) await add("Don_vi", d);
      for (const r of leaderComments?.rows ?? []) for (const d of personDocs(r)) await add(d.folder, d);
      saveAs(await zip.generateAsync({ type: "blob" }), `Ho_So_Thi_Dua_${cleanDeptName}_${selectedPeriod?.academicYear ?? ""}.zip`);
      toast.success(MSG.zipSuccess);
    } catch (error: unknown) {
      console.error("Lỗi đóng gói hồ sơ ZIP:", error);
      toast.error(getErrorMessage(error, MSG.zipFailed));
    }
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

    return {
      periodId: selectedPeriodId,
      departmentId: selectedDeptId,
      workReportSummary: JSON.stringify(reportData),
      criteriaScoresJson: mau07Json(mau07),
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
      extraValues: { ...(dossier?.extraValues ?? {}), ...unitExtras },
      proposalNumber,
      unitTitleProposed,
      meetingMinutesNumber,
      meetingDate: meetingDate || undefined,
      attendeeCount,
      absentCount,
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
      meetingSecretaryId: meetingSecretaryId || undefined,
    };
  };

  const handleSaveDraft = async () => {
    if (!selectedPeriodId || !selectedDeptId) return;
    setSaving(true);
    try {
      await Promise.all([
        // đánh giá tập thể chỉ lưu được sau bình xét cá nhân (server chặn); trước đó chỉ lưu hồ sơ (vd. thư ký tạm)
        meetingDone ? evaluationApi.saveUnitEvaluationDraft(buildEvaluationRequestDto()) : Promise.resolve(),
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

  /** Không có signature: kiểm tra đủ điều kiện rồi mở hộp chọn chữ ký (Profile / ký mới); chọn xong gọi lại với chữ ký đó. */
  const handleSubmit = async (signature?: string) => {
    if (!selectedPeriodId || !selectedDeptId) return;

    if (isCeilingExceeded && (!hasExceptionExplanation || !exceptionExplanationText.trim())) {
      toast.error(MSG.ceilingNeedsExplanation);
      return;
    }

    const missing = [
      !proposalNumber.trim() && "số tờ trình",
      !meetingDate && "ngày họp",
      !meetingLocation.trim() && "địa điểm họp",
      !collectiveReport.meetingEndTime && "giờ kết thúc họp",
      (collectiveReport.meetingAgreeCount === "" || Number(collectiveReport.meetingAgreeCount) > attendeeCount) && "số người nhất trí (không vượt số dự họp)",
      !meetingSecretaryId && "thư ký cuộc họp",
      !dossier?.secretarySigned && "chữ ký thư ký cuộc họp trên biên bản",
    ].filter(Boolean);
    if (missing.length) {
      toast.error(`Chưa nộp được — còn thiếu: ${missing.join(", ")}.`);
      return;
    }
    if (!signature) {
      setSigning(true);
      return;
    }

    setSaving(true);
    try {
      await evaluationApi.saveUnitEvaluationDraft(buildEvaluationRequestDto());
      await evaluationApi.saveEmulationDossierDraft(buildDossierRequestDto());
      // Hệ thống điền Mẫu 1, 2, 3, 4/5 kèm chữ ký Profile và đính vào hồ sơ (thay bản scan — PHASE-14)
      // người ký là người đang nộp: tên dưới chữ ký và tên chủ trì phải khớp chữ ký
      const base = exportInput();
      const signer = user?.fullName ?? unitLeaderName;
      const input = { ...base, leaderName: signer, leaderSignature: signature, meeting: { ...base.meeting, chairmanName: signer } };
      const put = async (blob: Blob, name: string) =>
        (await evaluationApi.uploadDossierScan(new File([blob], name), selectedPeriodId, selectedDeptId)).objectKey;
      const files = {
        scannedProposalUrl: await put(await fill("MAU_1_TO_TRINH", buildMau01(input)), `01_ToTrinh_${fileDept}.docx`),
        scannedMinutesUrl: await put(await fill("MAU_2_BIEN_BAN", buildMau02(input)), `02_BienBanHopThiDua_${fileDept}.docx`),
        scannedSummaryListUrl: await put(await mau03Bytes(input), `03_TongHopKhenThuong_${fileDept}.xlsx`),
        scannedCollectiveReportUrl: UNIT_TITLE_LABEL[unitTitleProposed]
          ? await put(await fill(collectiveTemplate().code, await collectiveData(input)), `${collectiveTemplate().name}_${fileDept}.docx`)
          : undefined,
      };
      const submitted = await evaluationApi.submitEmulationDossier({ ...buildDossierRequestDto(), ...files, leaderSignature: signature });
      setDossier(submitted);
      autoArchive.current = true; // lưu bộ hồ sơ sau khi tải lại (đủ chữ ký trưởng đơn vị)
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

  // ── Xuất hồ sơ nộp cấp Trường (CV 882 tr.11): Mẫu 1, 2, 3, 4/5 — dữ liệu từ hồ sơ do server lập theo kết quả họp
  const exportInput = (): UnitDossierExport => ({
    departmentName: currentDept?.departmentName ?? "",
    academicYear: selectedPeriod?.academicYear ?? "",
    proposalNumber,
    proposalDate: signDay(),
    unitTitleProposed,
    unitRating: proposedRating,
    meeting: {
      date: meetingDate,
      location: meetingLocation,
      chairmanName: meetingChairman,
      chairmanPosition: collectiveReport.chairmanPosition,
      secretaryName: meetingSecretary,
      secretaryPosition: collectiveReport.secretaryPosition,
      attendeeCount: attendeeCount || null,
      absentCount: attendeeCount ? absentCount : null,
      endTime: collectiveReport.meetingEndTime,
      agreeCount: collectiveReport.meetingAgreeCount === "" ? null : Number(collectiveReport.meetingAgreeCount),
    },
    guidance: { number: selectedPeriod?.guidanceDocNumber, date: selectedPeriod?.guidanceDocDate },
    leaderName: unitLeaderName,
    leaderSignature: unitLeaderSignature,
    secretarySignature: dossier?.secretarySignature,
    nominations,
    genderByUser: Object.fromEntries(staffEvaluations.map((s) => [s.userId, reportGender(s.cstdcsReportJson)])),
  });
  const fileDept = currentDept?.departmentCode || "DonVi";

  // Thứ tự giai đoạn bình xét: chọn thư ký tạm (khi giai đoạn bắt đầu) → bình xét cá nhân →
  // nhận xét của lãnh đạo + đánh giá tập thể (song song) → tổng hợp & ký nộp (cần cả hai)
  const reviewDeadline = selectedPeriod?.reviewDeadline;
  const stageStarted = !reviewDeadline || new Date() >= new Date(reviewDeadline);
  const stageStartText = reviewDeadline ? new Date(reviewDeadline).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "";
  const meetingDone = !!leaderComments?.meetingFinished;
  const commentsDone = !!leaderComments?.meetingFinished && leaderComments.rows.every((r) => r.leaderSelf || !!r.leaderComment?.trim());
  const unitDone = !!unitEval?.proposedRating && mau07Valid(parseMau07(unitEval?.criteriaScoresJson));

  /** Mục III Mẫu 01/02: ngày + chữ ký + tên chỉ có sau khi Trưởng khoa ký duyệt & nộp. */
  const part3For = (r: LeaderCommentRow): Mau0102Part3 => {
    // trưởng đơn vị: chỉ ý kiến tập thể; nhận xét + chữ ký lãnh đạo trực tiếp để trống
    if (r.leaderSelf) return { ...(r.collectiveOpinion ? { collectiveOpinion: r.collectiveOpinion } : {}), ...LEADER_PART_BLANK };
    const signed = !!dossier?.leaderSignature;
    const [y = "", m = "", d = ""] = signDay().split("-");
    return {
      ...(r.collectiveOpinion ? { collectiveOpinion: r.collectiveOpinion } : {}),
      ...(r.leaderComment?.trim() ? { leaderComment: r.leaderComment } : {}),
      // chưa ký nộp: để dòng chấm (giá trị mặc định của mẫu)
      ...(signed ? { leaderSignature: dossier?.leaderSignature ?? "", leaderName: leaderComments?.leaderName ?? "", leaderSignDay: d, leaderSignMonth: m, leaderSignYear: y } : {}),
    };
  };
  const evaluationOf = (r: LeaderCommentRow) => staffEvaluations.find((e) => e.id === r.evaluationId) as DossierForExport | undefined;
  const downloadMau0102 = async (r: LeaderCommentRow) => {
    const ev = evaluationOf(r);
    if (!ev) { toast.error("Không tìm thấy hồ sơ của " + r.fullName); return; }
    try { await exportMau0102({ ...ev, departmentName: ev.departmentName || currentDept?.departmentName, academicYear: ev.academicYear || selectedPeriod?.academicYear }, part3For(r),
      part4From(ev as Parameters<typeof part4From>[0], decision)); }
    catch (e) { console.error(e); toast.error("Không xuất được Mẫu 01/02."); }
  };

  const collectiveTemplate = () =>
    unitTitleProposed === "TITLE_LDXS_TT"
      ? { code: "MAU_5_TAP_THE_LDXS" as const, name: "05_Bao_cao_thanh_tich_tap_the_LDXS" }
      : { code: "MAU_4_TAP_THE_LDTT" as const, name: "04_Bao_cao_thanh_tich_tap_the_LDTT" };

  // Lịch sử danh hiệu / khen thưởng tập thể: chỉ dòng đã được TC-HC xác thực
  const collectiveData = async (input: UnitDossierExport = exportInput()) =>
    buildMau0405(input, collectiveReport, await achievementApi.unitHistory(selectedDeptId).catch(() => []), {
      name: input.leaderName ?? "",
      signature: input.leaderSignature ?? "",
    });

  const handleExportCollectiveReportWithData = async () => {
    try {
      const t = collectiveTemplate();
      await exportUnit(t.code, await collectiveData(), `${t.name}_${fileDept}.docx`);
      toast.success(MSG.exportCollectiveSuccess);
    } catch (err: unknown) {
      console.error(err);
      toast.error(MSG.exportCollectiveFailed);
    }
  };

  const mau07Data = () => ({
    ...buildMau07Data(mau07, { level: precheck?.criteriaII1Level, score: precheck?.criteriaII1Score }, {
      departmentName: currentDept?.departmentName ?? "", academicYear: selectedPeriod?.academicYear ?? "",
      rating: proposedRating, signDate: signDay(),
    }, {
      criteriaJson: unitEval?.schoolCriteriaJson, rating: unitEval?.appraisalRating,
      signature: decision?.signature, signerName: decision?.signerName, signDate: decision?.signDate,
    }),
    // chữ ký Profile của Trưởng đơn vị (PHASE-14)
    leaderSignature: unitLeaderSignature,
    leaderName: unitLeaderName,
  });
  const handleExportMau07 = async () => {
    try {
      await exportUnit("MAU_07_DON_VI", mau07Data(), `07_PhieuDanhGiaDonVi_${fileDept}.docx`);
      toast.success(MSG.exportMau07Success);
    } catch (err: unknown) {
      console.error(err);
      toast.error(MSG.exportMau07Failed);
    }
  };

  const uploadScan = async (file: File) =>
    (await evaluationApi.uploadDossierScan(file, selectedPeriodId, selectedDeptId)).objectKey;

  const isDossierFinal =
    dossier?.status === "SUBMITTED" ||
    dossier?.status === "PENDING_COUNCIL_EXCEPTION" ||
    dossier?.status === "COUNCIL_APPROVED";

  // phần tập thể / hồ sơ đơn vị: trưởng đơn vị và thư ký sửa (QTV khoa chỉ xem); quản trị hệ thống vẫn sửa được
  const canEditUnit = (user?.roles ?? []).some((r) => ["TRUONG_KHOA", "TRUONG_DON_VI", "THU_KY", "ADMIN", "QUAN_TRI_VIEN_HE_THONG"].includes(r.name));
  const isReadOnly = isDossierFinal || !canEditUnit;

  // ── (1) Dữ liệu chưa lưu giữ trong trình duyệt: Mẫu 07, báo cáo tập thể, tờ trình / cuộc họp ──
  // Lưu tạm ở trình duyệt (không tự lưu lên server: tự lưu thông tin cuộc họp sẽ làm chữ ký thư ký mất hiệu lực).
  const draftKey = selectedPeriodId && selectedDeptId && user?.personalId ? `ees-unit-draft:${selectedPeriodId}:${selectedDeptId}:${user.personalId}` : "";
  const formSnapshot = JSON.stringify({
    mau07, collectiveReport, proposalNumber, proposalDate, meetingDate, meetingSecretaryId, proposedRating, unitTitleProposed,
    reportKetQua1, reportKetQua2, reportKetQua3, reportKetQua4, reportTonTai, reportNguyenNhan, reportPhuongHuong,
    hasExceptionExplanation, exceptionExplanationText,
  });
  const baseline = useRef<string | null>(null);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const applyDraft = (d: Record<string, unknown>) => {
    if (d.mau07) setMau07(d.mau07 as Mau07Input);
    if (d.collectiveReport) setCollectiveReport(d.collectiveReport as typeof collectiveReport);
    setProposalNumber(String(d.proposalNumber ?? "")); setProposalDate(String(d.proposalDate ?? ""));
    setMeetingDate(String(d.meetingDate ?? "")); setMeetingSecretaryId(String(d.meetingSecretaryId ?? ""));
    if (d.proposedRating) setProposedRating(d.proposedRating as AnnualEvaluationRating);
    if (d.unitTitleProposed) setUnitTitleProposed(String(d.unitTitleProposed));
    setReportKetQua1(String(d.reportKetQua1 ?? "")); setReportKetQua2(String(d.reportKetQua2 ?? ""));
    setReportKetQua3(String(d.reportKetQua3 ?? "")); setReportKetQua4(String(d.reportKetQua4 ?? ""));
    setReportTonTai(String(d.reportTonTai ?? "")); setReportNguyenNhan(String(d.reportNguyenNhan ?? ""));
    setReportPhuongHuong(String(d.reportPhuongHuong ?? ""));
    setHasExceptionExplanation(Boolean(d.hasExceptionExplanation)); setExceptionExplanationText(String(d.exceptionExplanationText ?? ""));
  };
  // vừa nạp xong dữ liệu server: lấy làm mốc; có bản nháp mới hơn thì khôi phục
  useEffect(() => {
    if (!loadedTick || !draftKey) return;
    baseline.current = formSnapshot;
    setRestoredAt(null);
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const draft = JSON.parse(raw) as { savedAt: number; form: string };
      if (isReadOnly || draft.savedAt <= serverUpdatedAt.current || draft.form === formSnapshot) { localStorage.removeItem(draftKey); return; }
      applyDraft(JSON.parse(draft.form));
      setRestoredAt(draft.savedAt);
    } catch { /* trình duyệt chặn bộ nhớ / bản nháp hỏng: bỏ qua */ }
  }, [loadedTick, draftKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const unsaved = !!baseline.current && formSnapshot !== baseline.current && !isReadOnly;
  // ghi bản nháp (sau 1 giây ngừng gõ); trùng dữ liệu đã lưu thì xoá
  useEffect(() => {
    if (!draftKey || !baseline.current) return;
    const t = window.setTimeout(() => {
      try {
        if (unsaved) localStorage.setItem(draftKey, JSON.stringify({ savedAt: Date.now(), form: formSnapshot }));
        else localStorage.removeItem(draftKey);
      } catch { /* bỏ qua */ }
    }, 1000);
    return () => window.clearTimeout(t);
  }, [formSnapshot, draftKey, unsaved]);
  // còn dữ liệu chưa lưu mà đóng / tải lại trang: hỏi lại
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  const discardDraft = () => {
    try { localStorage.removeItem(draftKey); } catch { /* bỏ qua */ }
    setRestoredAt(null);
    if (selectedPeriodId && selectedDeptId) void loadData(selectedPeriodId, selectedDeptId);
  };

  // ── (2) Đang chờ thư ký ký biên bản: kiểm tra mỗi 10 giây (và khi quay lại tab) ──
  const waitingMinutes = !!dossier?.id && !!dossier.meetingSecretaryId && !dossier.secretarySigned && !isReadOnly;
  // thông tin cuộc họp lần gần nhất đọc từ máy chủ — đổi (thư ký vừa lưu) thì nạp vào form, không đè khi chỉ mình sửa
  const lastMinutesRef = useRef<string | null>(null);
  const checkMinutes = async (manual = false) => {
    if (!dossier?.id) return;
    try {
      const m = await evaluationApi.getMinutes(dossier.id);
      const snap = JSON.stringify([m.meetingDate, m.meetingLocation, m.meetingEndTime, m.agreeCount, m.chairmanPosition, m.secretaryPosition]);
      if (lastMinutesRef.current !== null && lastMinutesRef.current !== snap && !m.signed) {
        setMeetingDate(m.meetingDate || "");
        setCollectiveReport((prev) => ({ ...prev, meetingLocation: m.meetingLocation, meetingEndTime: m.meetingEndTime,
          meetingAgreeCount: m.agreeCount, chairmanPosition: m.chairmanPosition, secretaryPosition: m.secretaryPosition }));
        toast.info(`${m.secretaryName || "Thư ký"} vừa cập nhật thông tin cuộc họp.`);
      }
      lastMinutesRef.current = snap;
      if (m.signed) {
        toast.success(`${m.secretaryName || "Thư ký"} đã ký biên bản.`);
        setDossier((d) => d ? { ...d, secretarySigned: true, secretarySignedAt: m.signedAt ?? undefined } : d);
        if (selectedPeriodId && selectedDeptId) void loadData(selectedPeriodId, selectedDeptId); // lấy ảnh chữ ký để điền biên bản
      } else if (m.rejectReason) {
        setDossier((d) => d ? { ...d, minutesSignRequested: false, secretaryRejectReason: m.rejectReason ?? undefined } : d);
        toast.warning("Thư ký báo sai biên bản: " + m.rejectReason);
      } else if (manual) toast.info("Thư ký chưa ký.");
    } catch { if (manual) toast.error("Không kiểm tra được trạng thái ký."); }
  };
  useEffect(() => {
    if (!waitingMinutes) return;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void checkMinutes(); }, 10_000);
    const onFocus = () => void checkMinutes();
    window.addEventListener("focus", onFocus);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [waitingMinutes, dossier?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bước 1: Họp Đơn Vị & Bình Xét Cá Nhân (Mở sẵn)
  // Họp xong thật (backend: đã đóng vòng cuối / danh sách rỗng) — không suy từ danh sách đề cử
  const isStep1Completed = isDossierFinal || meetingDone;

  // Bước 2: Đánh Giá & Thi Đua Tập Thể Đơn Vị (Mẫu 07)
  const isStep2Unlocked = isDossierFinal || meetingDone;
  const isStep2Completed =
    isDossierFinal || (isStep2Unlocked && (!!proposedRating || !!unitEval?.proposedRating));

  // Bước 3: Tổng Hợp Gói Hồ Sơ CV 882 & Ký Nộp Cấp Trường
  const isStep3Unlocked = isDossierFinal || (unitDone && commentsDone);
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

  // chỉ các bước của đơn vị; Hội đồng trường xét / kết quả xem ở trang Tổng quan (quyết định 2026-11-23)
  const unitSteps: ProgressStep[] = stepList.map((st) => ({ key: st.id, label: st.title, at: st.id === "proposal" ? dossier?.submittedAt : undefined }));
  const unitCurrent = isDossierFinal ? unitSteps.length : !isStep1Completed ? 0 : !isStep2Completed ? 1 : 2;

  // ── Tổng hợp & ký nộp: hồ sơ xem trước / tải, điều kiện nộp ──
  const [previewDoc, setPreviewDoc] = useState<PreviewDoc | null>(null);
  const [docBusy, setDocBusy] = useState<string | null>(null);
  const [archiving, setArchiving] = useState<{ done: number; total: number } | null>(null);
  const [signing, setSigning] = useState(false);
  const autoArchive = useRef(false);
  const [recPage, setRecPage] = useState(0);
  /** archiveKey: mã của file trong bộ hồ sơ lưu lúc nộp (Mẫu 7, từng người 01/02, 03, 6). */
  type UnitDoc = { form: string; title: string; kind: PreviewDoc["kind"]; fileName: string; make: () => Promise<Blob>; archiveKey?: string };
  // bộ hồ sơ đã lưu lúc nộp: tải đúng file đó (đổi mẫu / dữ liệu sau này không làm đổi hồ sơ); chưa lưu thì sinh từ dữ liệu hiện tại
  const archived = dossier?.archivedFiles ?? {};
  const kept = (docKey: string, make: () => Promise<Blob>) => () => (archived[docKey] ? evaluationApi.getDossierScan(archived[docKey]) : make());
  const collectiveTpl = collectiveTemplate();
  // đã nộp: dùng đúng file đã sinh và ký lúc nộp; chưa nộp: sinh bản xem trước
  const stored = (key: string, make: () => Promise<Blob>) => () => (isDossierFinal && key ? evaluationApi.getDossierScan(key) : make());
  const unitDocs: UnitDoc[] = [
    { form: "Mẫu số 1", title: "Tờ trình đề nghị khen thưởng", kind: "docx", fileName: `01_ToTrinh_${fileDept}.docx`,
      make: stored(scannedProposalUrl, () => fill("MAU_1_TO_TRINH", buildMau01(exportInput()))) },
    { form: "Mẫu số 2", title: "Biên bản họp thi đua đơn vị", kind: "docx", fileName: `02_BienBanHopThiDua_${fileDept}.docx`,
      make: stored(scannedMinutesUrl, () => fill("MAU_2_BIEN_BAN", buildMau02(exportInput()))) },
    { form: "Mẫu số 3", title: "Danh sách đề nghị khen thưởng", kind: "xlsx", fileName: `03_TongHopKhenThuong_${fileDept}.xlsx`,
      make: stored(scannedSummaryListUrl, () => mau03Bytes(exportInput())) },
    ...(UNIT_TITLE_LABEL[unitTitleProposed] ? [{
      form: unitTitleProposed === "TITLE_LDXS_TT" ? "Mẫu số 5" : "Mẫu số 4", title: "Báo cáo thành tích tập thể", kind: "docx" as const,
      fileName: `${collectiveTpl.name}_${fileDept}.docx`, make: stored(scannedCollectiveReportUrl, async () => fill(collectiveTpl.code, await collectiveData())),
    }] : []),
    { form: "Mẫu số 7", title: "Phiếu đánh giá, xếp loại đơn vị", kind: "docx", fileName: `07_DanhGiaXepLoaiDonVi_${fileDept}.docx`,
      archiveKey: "MAU_07", make: kept("MAU_07", () => fill("MAU_07_DON_VI", mau07Data())) },
  ];
  // hồ sơ cá nhân: Mẫu 01/02 mọi người; Mẫu 03 nếu chi bộ đã nhận xét; Mẫu 6 nếu được đề nghị CSTĐCS
  const { data: partyCells = [] } = usePartyCells();
  const isCstdcsNominee = (userId: string) => nominations.some((n) => n.userId === userId && n.isRecommended && /CSTDCS|CSTĐCS/i.test(n.awardTitle ?? ""));
  // mẫu bổ sung của đợt (đơn vị, từng người, chi bộ) — vào bộ hồ sơ như các mẫu khác
  const { data: supplementDocs } = useQuery({
    queryKey: ["ees-supplements-dossier", dossier?.id],
    queryFn: () => formTemplateApi.supplementsOfDossier(dossier!.id),
    enabled: !!dossier?.id,
  });
  const supplementDoc = (s: SupplementItem, ownerId: string, folder: string, who: string, context: SourceContext) => ({
    folder, form: "Mẫu bổ sung", title: `${s.name}${who ? ` — ${who}` : ""}`, kind: "docx" as const,
    fileName: `BS_${s.name.replace(/[\\/:*?"<>|]+/g, "_")}${who ? `_${who}` : ""}.docx`, archiveKey: `BS:${s.templateId}:${ownerId}`,
    make: kept(`BS:${s.templateId}:${ownerId}`, () => formTemplateApi.renderSupplement(s.templateId, s.values, context)),
  });
  unitDocs.push(...(supplementDocs?.unit ?? []).map((s) => supplementDoc(s, dossier!.id, "", "", { periodId: selectedPeriodId, dossierId: dossier!.id })));
  const personDocs = (r: LeaderCommentRow): (UnitDoc & { folder: string })[] => {
    const full = staffEvaluations.find((e) => e.id === r.evaluationId);
    if (!full) return [];
    const ev = { ...full, departmentName: full.departmentName || currentDept?.departmentName, academicYear: full.academicYear || selectedPeriod?.academicYear };
    const worker = isWorkerForm(ev.formType);
    const out: (UnitDoc & { folder: string })[] = [{
      folder: "Ca_nhan", form: worker ? "Mẫu 02" : "Mẫu 01", title: r.fullName, kind: "docx", fileName: `${worker ? "02" : "01"}_${ev.personalId || r.fullName}.docx`,
      archiveKey: `MAU_0102:${ev.id}`,
      make: kept(`MAU_0102:${ev.id}`, async () => (await mau0102Blob(ev, part3For(r), part4From(ev as Parameters<typeof part4From>[0], decision))).blob),
    }];
    if (ev.partyCellReview) out.push({
      folder: "Chi_bo", form: "Mẫu 03", title: r.fullName, kind: "docx", fileName: `03_Nhan_xet_chi_bo_${ev.personalId || r.fullName}.docx`,
      archiveKey: `MAU_03:${ev.id}`,
      make: kept(`MAU_03:${ev.id}`, async () => (await mau03PartyBlob(ev, partyCells.find((c) => c.id === ev.partyCellId)?.name))!.blob),
    });
    if (isCstdcsNominee(ev.userId)) out.push({
      folder: "CSTDCS", form: "Mẫu 6", title: r.fullName, kind: "docx", fileName: `06_Bao_cao_CSTDCS_${ev.personalId || r.fullName}.docx`,
      archiveKey: `MAU_06:${ev.id}`,
      make: kept(`MAU_06:${ev.id}`, () => fillForm("MAU_06_CSTDCS", buildMau06Data(ev), undefined, { evaluationId: ev.id })), // theo phiếu của người này
    });
    const who = ev.personalId || r.fullName;
    for (const s of supplementDocs?.persons?.[ev.id] ?? []) out.push(supplementDoc(s, ev.id, "Ca_nhan", who, { periodId: selectedPeriodId, evaluationId: ev.id }));
    for (const s of supplementDocs?.party?.[ev.id] ?? []) out.push(supplementDoc(s, ev.id, "Chi_bo", who, { periodId: selectedPeriodId, evaluationId: ev.id }));
    return out;
  };
  const isUnitHead = (user?.roles ?? []).some((r) => r.name === "TRUONG_KHOA" || r.name === "TRUONG_DON_VI");
  const archiveTargets = () => [...unitDocs, ...(leaderComments?.rows ?? []).flatMap(personDocs)].filter((d) => d.archiveKey && !archived[d.archiveKey]);
  /** Lưu bộ hồ sơ đã nộp thành file (tải lên kho của đơn vị), ghi nhận từng lô 10 file; lỗi giữa chừng thì lần sau lưu tiếp phần thiếu. */
  const archiveAll = async () => {
    const dossierId = dossier?.id;
    const todo = archiveTargets();
    if (!dossierId || archiving || todo.length === 0) return;
    setArchiving({ done: 0, total: todo.length });
    let batch: Record<string, string> = {};
    let failed = 0;
    const flush = async () => {
      if (!Object.keys(batch).length) return;
      const saved = await evaluationApi.addArchivedFiles(dossierId, batch);
      batch = {};
      setDossier((prev) => (prev ? { ...prev, archivedFiles: saved } : prev));
    };
    try {
      for (const [i, d] of todo.entries()) {
        try {
          batch[d.archiveKey!] = (await evaluationApi.uploadDossierScan(new File([await d.make()], d.fileName), selectedPeriodId, selectedDeptId)).objectKey;
        } catch (e) {
          console.warn("Không lưu được " + d.fileName, e);
          failed++;
        }
        if (Object.keys(batch).length >= 10) await flush();
        setArchiving({ done: i + 1, total: todo.length });
      }
      await flush();
      if (failed) toast.warning(`Còn ${failed} file chưa lưu được — bấm "Lưu lại bộ hồ sơ" để lưu tiếp.`);
      else toast.success("Đã lưu bộ hồ sơ.");
    } catch (e) {
      toast.error(getErrorMessage(e, 'Chưa lưu xong bộ hồ sơ — bấm "Lưu lại bộ hồ sơ" để lưu tiếp.'));
    } finally {
      setArchiving(null);
    }
  };
  // ngay sau khi ký nộp và tải lại dữ liệu (hồ sơ đã có chữ ký trưởng đơn vị)
  useEffect(() => {
    if (!autoArchive.current || !isDossierFinal) return;
    autoArchive.current = false;
    void archiveAll();
  }, [loadedTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const runDoc = async (d: UnitDoc, mode: "view" | "download") => {
    setDocBusy(`${d.form}-${mode}`);
    try {
      const blob = await d.make();
      if (mode === "view") setPreviewDoc({ title: `${d.form} · ${d.title}`, fileName: d.fileName, kind: d.kind, blob });
      else saveAs(blob, d.fileName);
    } catch (err) {
      console.error(err);
      toast.error(mode === "view" ? "Không tạo được bản xem trước." : "Không tải được file.");
    } finally {
      setDocBusy(null);
    }
  };

  const packageCard = (
    <UnitPackageCard unitDocs={unitDocs} rows={(leaderComments?.rows ?? []).map((r) => ({ name: r.fullName, docs: personDocs(r) }))}
      busy={docBusy} onDoc={(d, mode) => void runDoc(d, mode)} onZip={() => void handleDownloadAllZipPackage()}
      missing={archiveTargets().length} archiving={archiving} onArchive={isUnitHead ? () => void archiveAll() : undefined} />
  );

  const agreeOk = collectiveReport.meetingAgreeCount !== "" && Number(collectiveReport.meetingAgreeCount) <= attendeeCount;
  const meetingInfoOk = !!meetingDate && !!meetingLocation?.trim() && !!collectiveReport.meetingEndTime && agreeOk && !!meetingSecretaryId;
  const explanationOk = !isCeilingExceeded || (hasExceptionExplanation && !!exceptionExplanationText.trim());
  // cùng điều kiện với handleSubmit — hiện trước để người dùng biết còn thiếu gì
  const readiness: { label: string; ok: boolean; wait?: boolean; href: string }[] = [
    { label: "Đánh giá đơn vị (Mẫu 07) đã lưu", ok: unitDone, href: "#unit-steps" },
    ...(isCeilingExceeded ? [{ label: "Giải trình vượt chỉ tiêu CSTĐCS", ok: explanationOk, href: "#khoi-danh-sach" }] : []),
    { label: "Số tờ trình", ok: !!proposalNumber.trim(), href: "#don-vi-to-trinh" },
    { label: "Thông tin cuộc họp và thư ký", ok: meetingInfoOk, href: "#khoi-bien-ban" },
    { label: "Thư ký cuộc họp ký biên bản", ok: !!dossier?.secretarySigned, wait: !!dossier?.meetingSecretaryId && !dossier?.secretarySigned, href: "#khoi-bien-ban" },
  ];
  const missingCount = readiness.filter((r) => !r.ok).length;
  const recPages = Math.max(1, Math.ceil(recommendedPeople.length / 10));
  const recSafePage = Math.min(recPage, recPages - 1);
  const unitTasks: (DossierTask & { tab: string })[] = [
    { key: "hop", label: "Họp và bình xét cá nhân", level: "required", tab: "meeting_individual", href: "#unit-steps", done: isStep1Completed },
    { key: "mau07", label: "Tự đánh giá đơn vị (Mẫu 07)", level: "required", tab: "collective", href: "#don-vi-mau07", done: isDossierFinal || (meetingDone && mau07Valid(mau07)) },
    { key: "xep-loai", label: "Đề xuất xếp loại chất lượng đơn vị", level: "required", tab: "collective", href: "#don-vi-xep-loai", done: isDossierFinal || (meetingDone && !!proposedRating) },
    { key: "danh-hieu", label: "Đề xuất danh hiệu tập thể", level: "optional", tab: "collective", href: "#don-vi-danh-hieu", done: meetingDone && unitTitleProposed !== "NONE" },
    { key: "to-trinh", label: "Nhập số tờ trình", level: "required", tab: "proposal", href: "#don-vi-to-trinh", done: isDossierFinal || (meetingDone && !!proposalNumber.trim()) },
    { key: "nop", label: NO_SCHOOL ? "Ký và hoàn tất hồ sơ đơn vị" : "Ký duyệt và nộp cấp Trường", level: "required", tab: "proposal", href: "#don-vi-to-trinh", done: isDossierFinal },
  ];
  const openUnitTask = (task: DossierTask) => {
    const step = stepList.find((st) => st.id === unitTasks.find((t) => t.key === task.key)?.tab);
    if (!step) return;
    handleStepClick(step);
    if (step.isUnlocked || isDossierFinal) setTimeout(() => document.querySelector(task.href)?.scrollIntoView({ behavior: "smooth" }), 50);
  };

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


  if (archiveView) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 pb-16">
        <PageHeader
          title={`Hồ sơ đã nộp — ${currentDept?.departmentName ?? ""}`}
          breadcrumbs={[{ label: "Hồ sơ đã nộp", href: "/evaluation/submitted-dossiers" }, { label: selectedPeriod?.academicYear ?? "" }]}
          actions={<Button variant="outline" onClick={() => navigate("/evaluation/submitted-dossiers")}>Quay lại danh sách</Button>}
        />
        {loadingData ? <PageLoading text="Đang tải hồ sơ..." /> : isDossierFinal ? (
          packageCard
        ) : (
          <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">Đơn vị chưa có hồ sơ đã nộp trong đợt này.</p>
        )}
        <DocumentPreviewDialog doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16 2xl:max-w-[1760px]">
      {loadingData && <PageLoading text="Đang tải dữ liệu đơn vị..." />}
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
            <ActivePeriodLabel period={periods.find((p) => p.id === selectedPeriodId)} />
            <Button variant="outline" onClick={() => navigate("/evaluation/workflow")}>
              Xem quy trình
              <ArrowRight className="h-4 w-4" />
            </Button>
          </>
        }
      />

      {/* Quy trình 3 bước */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          const step = stepList.find((s) => s.id === val);
          if (step) handleStepClick(step);
          else handleTabChange(val);
        }}
      >
        {/* Màn hình rộng: cột phải (hạn nộp, việc cần làm) nằm ngay cạnh thanh bước từ đầu trang */}
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <aside className="space-y-4 xl:sticky xl:top-20 xl:order-last">
          {selectedPeriod?.unitDeadline && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {NO_SCHOOL ? "Hạn bình xét (đợt tự kết thúc):" : "Hạn nộp hồ sơ cấp Trường:"}{" "}
                <strong>{new Date(selectedPeriod.unitDeadline).toLocaleDateString("vi-VN")} (hết ngày)</strong>
              </span>
            </div>
          )}
          {isDossierFinal && isUnitHead && (
            packageCard
          )}
          <DossierTaskList tasks={unitTasks} onSelect={openUnitTask} />
        </aside>
        <div className="min-w-0">
        <Card id="unit-steps" className="scroll-mt-24 border-slate-200 px-2 py-3 shadow-xs">
          <ProgressSteps
            steps={unitSteps}
            current={unitCurrent}
            selected={stepList.findIndex((st) => st.id === activeTab)}
            onSelect={(i) => handleStepClick(stepList[i])}
            canSelect={(i) => i < stepList.length && (stepList[i].isUnlocked || isDossierFinal)}
          />
        </Card>

        {/* ══════════════════════════════════════════════════════════════════
            BƯỚC 1: CUỘC HỌP ĐƠN VỊ & BÌNH XÉT CÁ NHÂN VIÊN CHỨC
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="meeting_individual" className="space-y-6 pt-4">
          {/* Thư ký tạm: chọn ngay khi vào giai đoạn bình xét, người này điền & ký biên bản (đổi được ở bước 3) */}
          <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="min-w-[240px] flex-1 space-y-1.5">
              <Label htmlFor="meeting-secretary-early" className="text-xs font-semibold">Thư ký cuộc họp (tạm)</Label>
              <select id="meeting-secretary-early" value={meetingSecretaryId} onChange={(e) => setMeetingSecretaryId(e.target.value)}
                disabled={isReadOnly || !stageStarted || saving}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm disabled:bg-slate-50">
                <option value="">— Chọn viên chức —</option>
                {secretaryOptions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>
            <Button type="button" variant="outline" disabled={isReadOnly || !stageStarted || saving || meetingSecretaryId === (dossier?.meetingSecretaryId ?? "")}
              onClick={() => void handleSaveDraft()}>Lưu thư ký</Button>
            {!stageStarted && (
              <p role="status" className="w-full text-xs text-amber-800">Chưa tới giai đoạn bình xét thi đua (bắt đầu từ {stageStartText}).</p>
            )}
          </div>
          <IndividualReviewPanel
            periodId={selectedPeriodId}
            departmentId={selectedDeptId}
            evaluations={staffEvaluations}
            // điều hành họp: trưởng đơn vị / thư ký (thư ký cuộc họp điều hành ở trang Biên bản họp)
            readOnly={isReadOnly || !(user?.roles ?? []).some((r) => ["TRUONG_KHOA", "TRUONG_DON_VI", "THU_KY"].includes(r.name))}
            onChanged={() => void loadData(selectedPeriodId, selectedDeptId)}
            onDone={() => { void loadData(selectedPeriodId, selectedDeptId); handleTabChange("collective"); }}
          />
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            BƯỚC 2: ĐÁNH GIÁ CHẤT LƯỢNG & BÌNH XÉT THI ĐUA TẬP THỂ ĐƠN VỊ
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="collective" className="space-y-6 pt-4">
          {restoredAt && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
              <span>Đã khôi phục dữ liệu <strong>chưa lưu</strong> lúc {new Date(restoredAt).toLocaleString("vi-VN")}. Bấm <strong>Lưu nháp</strong> để lưu lên hệ thống.</span>
              <Button type="button" size="sm" variant="outline" className="bg-white" onClick={discardDraft}>Bỏ bản nháp</Button>
            </div>
          )}
          <LeaderCommentsPanel periodId={selectedPeriodId} departmentId={selectedDeptId} data={leaderComments}
            canEdit={isDeanOrHead && !isReadOnly} onSaved={setLeaderComments} onDownload={(r) => void downloadMau0102(r)} />
          {!meetingDone && (
            <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              Đánh giá tập thể (Mẫu 07) mở sau khi <strong>xong bình xét thi đua cá nhân</strong> (đã đóng vòng xếp loại và vòng bầu CSTĐCS).
            </p>
          )}
          <fieldset disabled={!meetingDone} className="space-y-6 disabled:opacity-60">
          {/* Mức đề xuất & kỷ luật */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
              <span className="block text-xs font-medium text-slate-500">Mức xếp loại đề xuất</span>
              <div className="mt-1 text-base font-semibold text-slate-900">
                {proposedRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
                  ? "Hoàn thành xuất sắc nhiệm vụ"
                  : proposedRating === "HOAN_THANH_TOT_NHIEM_VU"
                  ? "Hoàn thành tốt nhiệm vụ"
                  : proposedRating === "HOAN_THANH_NHIEM_VU"
                  ? "Hoàn thành nhiệm vụ"
                  : proposedRating === "KHONG_HOAN_THANH_NHIEM_VU"
                  ? "Không hoàn thành nhiệm vụ"
                  : "Chưa chọn"}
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

          {/* Mẫu 07: Phiếu đánh giá, xếp loại chất lượng đơn vị — căn cứ chọn mức xếp loại (PHASE-13) */}
          {(() => {
            const t = mau07Totals(mau07, precheck?.criteriaII1Score);
            const setI = (k: number, v: string) => setMau07({ ...mau07, i: mau07.i.map((x, j) => (j === k ? v : x)) });
            return (
              <Card id="don-vi-mau07" className="scroll-mt-24 border-slate-200 shadow-xs">
                <CardHeader className="border-b border-slate-200 pb-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <CardTitle className="text-base font-semibold">Phiếu tự đánh giá, xếp loại chất lượng đơn vị (Mẫu 07)</CardTitle>
                    <Button size="sm" variant="outline" onClick={handleExportMau07} className="self-start sm:self-auto">
                      <Download className="h-4 w-4" />
                      Xuất Mẫu 07
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5 pt-5 text-sm">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>Tiêu chí I — Tiêu chí chung</span>
                      <span className="tabular-nums">{t.totalI ?? "—"} / 100</span>
                    </div>
                    {MAU07_I.map((text, k) => (
                      <div key={k} className="flex items-start justify-between gap-3">
                        <Label htmlFor={`m07-i${k}`} className="text-xs font-normal leading-snug text-slate-700">{k + 1}. {text}</Label>
                        <Input id={`m07-i${k}`} type="number" min={0} max={20} placeholder="0–20" className="h-8 w-20 shrink-0 bg-white"
                          value={mau07.i[k]} onChange={(e) => setI(k, e.target.value)} disabled={isReadOnly} />
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>Tiêu chí II — Kết quả ĐG, XLCL của VC, NLĐ và thực hiện nhiệm vụ</span>
                      <span className="tabular-nums">{t.totalII ?? "—"} / 100</span>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                      <div className="flex items-center justify-between font-semibold text-slate-800">
                        <span>1. Kết quả đánh giá VC, NLĐ (hệ thống tính)</span>
                        <span className="tabular-nums">{precheck?.criteriaII1Score ?? "—"} / 60</span>
                      </div>
                      <p className="mt-1 text-slate-600">
                        {precheck?.criteriaII1Level
                          ? `Mức ${precheck.criteriaII1Level}: ${MAU07_II1.find((l) => l.level === precheck.criteriaII1Level)?.text}. `
                          : "Chưa xác định mức. "}
                        {precheck?.criteriaII1Reason}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold text-slate-800">2. Thực hiện nhiệm vụ (chọn 1 mức)</span>
                      {MAU07_II2.map((l) => (
                        <label key={l.level} className="flex cursor-pointer items-start gap-2 text-xs text-slate-700">
                          <input type="radio" name="m07-ii2" className="mt-0.5 h-4 w-4 accent-[#21409A]" disabled={isReadOnly}
                            checked={mau07.ii2Level === l.level} onChange={() => setMau07({ ...mau07, ii2Level: l.level })} />
                          <span>{l.level} · {l.text} <strong className="tabular-nums">({l.score} điểm)</strong></span>
                        </label>
                      ))}
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <Label htmlFor="m07-ii3" className="text-xs font-normal leading-snug text-slate-700">
                        3. Nhiệm vụ khác được Nhà trường phê duyệt (hội nghị, hội thảo, đề án, hoạt động cho SV / VC, NLĐ, phục vụ cộng đồng…) —
                        nhập <strong>số nhiệm vụ</strong> (1 nhiệm vụ = 2 điểm, tối đa 10)
                      </Label>
                      <Input id="m07-ii3" type="number" min={0} max={5} placeholder="0–5" className="h-8 w-20 shrink-0 bg-white"
                        value={mau07.ii3Count} onChange={(e) => setMau07({ ...mau07, ii3Count: e.target.value })} disabled={isReadOnly} />
                    </div>
                  </div>
                  {!mau07Valid(mau07) && (
                    <p className="text-xs text-amber-700">Cần nhập đủ 5 mục Tiêu chí I (0–20), chọn mức II.2 và số nhiệm vụ II.3 trước khi nộp.</p>
                  )}
                  <p className="text-xs text-slate-500">Cột "Ban Giám hiệu đánh giá" và phần "Kết quả xếp loại của Nhà trường" do Trường thực hiện.</p>
                </CardContent>
              </Card>
            );
          })()}

          {/* Xếp loại chất lượng đơn vị & tỷ lệ biểu quyết */}
          <Card id="don-vi-xep-loai" className="scroll-mt-24 border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="text-base font-semibold">Xếp loại chất lượng đơn vị</CardTitle>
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
          <Card id="don-vi-danh-hieu" className="scroll-mt-24 border-slate-200 shadow-xs">
            <CardHeader className="flex flex-col gap-3 border-b border-slate-200 pb-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-base font-semibold">Danh hiệu thi đua tập thể</CardTitle>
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
                      <div className="text-sm font-semibold text-primary">{opt.title}</div>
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
                <CardTitle className="text-base font-semibold">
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
                    <h4 className="text-sm font-semibold text-primary">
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
                    <h4 className="text-sm font-semibold text-primary">II. Thành tích đạt được</h4>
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

                  {/* III. Lấy từ lịch sử tập thể đã được TC-HC xác thực */}
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                    <h4 className="text-sm font-semibold text-primary">III. Danh hiệu thi đua & hình thức khen thưởng đã nhận</h4>
                    <p className="mt-1">
                      Tự động điền từ lịch sử thi đua của đơn vị đã được TC-HC xác thực (trang{" "}
                      <a href="/unit/history-review" className="text-[#21409A] underline">Lịch sử đơn vị</a>).
                    </p>
                  </div>
                </CardContent>
              )}
            </Card>
          )}

          {/* Chữ ký Trưởng đơn vị — lấy từ Profile khi bấm "Ký duyệt & nộp" (PHASE-14) */}
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="text-base font-semibold">Chữ ký Trưởng đơn vị</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 pb-4 pt-4 md:flex-row md:items-center">
              <div className="flex min-h-[90px] min-w-[220px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2">
                {unitLeaderSignature
                  ? <img src={unitLeaderSignature} alt="Chữ ký Trưởng đơn vị" className="max-h-20 max-w-[200px] object-contain" />
                  : <FileSignature className="h-6 w-6 text-slate-300" aria-hidden />}
              </div>
              <div className="space-y-1 text-sm text-slate-700">
                <div className="font-medium text-slate-900">{unitLeaderName || "—"}</div>
                {dossier?.leaderSignature ? (
                  <p className="flex items-center gap-1.5 text-emerald-700"><CheckCircle2 className="h-4 w-4" />Đã ký khi nộp hồ sơ.</p>
                ) : (
                  <p className="text-slate-600">Khi bấm <strong>{NO_SCHOOL ? "Ký & hoàn tất" : "Ký duyệt & nộp"}</strong>, chọn chữ ký trong Profile hoặc ký mới — chữ ký được chèn vào mọi mẫu của bộ hồ sơ đơn vị.</p>
                )}
              </div>
            </CardContent>
          </Card>

          </fieldset>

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
                className="bg-[#21409A] text-white hover:bg-[#1b347d]"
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
          {restoredAt && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
              <span>Đã khôi phục dữ liệu <strong>chưa lưu</strong> lúc {new Date(restoredAt).toLocaleString("vi-VN")}. Bấm <strong>Lưu nháp</strong> để lưu lên hệ thống.</span>
              <Button type="button" size="sm" variant="outline" className="bg-white" onClick={discardDraft}>Bỏ bản nháp</Button>
            </div>
          )}
          {/* Sẵn sàng nộp: điều kiện nộp, bấm để tới chỗ cần điền */}
          {isDossierFinal ? (
            <div role="status" className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 text-sm text-emerald-800">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>{NO_SCHOOL ? "Đã ký và hoàn tất hồ sơ đơn vị" : "Đã ký duyệt và nộp lên Trường"}{dossier?.submittedAt ? ` lúc ${new Date(dossier.submittedAt).toLocaleString("vi-VN")}` : ""}. {NO_SCHOOL ? "Hồ sơ cá nhân đã thành Đơn vị đã duyệt và được ghi vào Lịch sử thi đua." : "Kết quả Hội đồng trường xét xem ở trang Tổng quan."}</span>
              </p>
              <Button type="button" size="sm" variant="outline" className="shrink-0 bg-white" onClick={() => navigate("/evaluation/dashboard")}>
                Xem Tổng quan<ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Card className={cn("shadow-xs", missingCount ? "border-slate-200" : "border-emerald-200 bg-emerald-50/40")}>
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-primary">{NO_SCHOOL ? "Sẵn sàng hoàn tất hồ sơ đơn vị?" : "Sẵn sàng nộp lên Trường?"}</h3>
                  <span className={cn("text-sm font-medium", missingCount ? "text-amber-700" : "text-emerald-700")}>
                    {missingCount ? `Còn thiếu ${missingCount} mục` : "Đủ điều kiện ký duyệt và nộp"}
                  </span>
                </div>
                <ul className="grid gap-1.5 sm:grid-cols-2">
                  {readiness.map((r) => (
                    <li key={r.label}>
                      <a href={r.href} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50">
                        {r.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Đã đủ" />
                          : r.wait ? <Clock3 className="h-4 w-4 shrink-0 text-amber-600" aria-label="Đang chờ" />
                            : <XCircle className="h-4 w-4 shrink-0 text-rose-600" aria-label="Còn thiếu" />}
                        <span className={r.ok ? "text-slate-600" : "text-slate-900"}>{r.label}</span>
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-slate-500">
                  {isSecretary ? <>Thư ký lưu hồ sơ; <strong>Trưởng đơn vị</strong> {NO_SCHOOL ? "ký và hoàn tất hồ sơ." : "ký duyệt và nộp lên cấp Trường."}</> : NO_SCHOOL ? "Kiểm tra danh sách đề xuất trước khi ký và hoàn tất — hồ sơ cá nhân thành Đơn vị đã duyệt." : "Kiểm tra danh sách đề xuất trước khi ký duyệt và nộp lên Hội đồng Trường."}
                </p>
              </CardContent>
            </Card>
          )}

          {/* ① Danh sách đề nghị */}
          <SubmitBlock id="khoi-danh-sach" n={1} title="Danh sách đề nghị"
            status={explanationOk ? "ok" : "warn"} statusText={explanationOk ? `${recommendedPeople.length} cá nhân đề nghị` : "Cần giải trình vượt chỉ tiêu"}>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <span className="block text-xs text-slate-500">Danh hiệu tập thể</span>
                <div className="mt-1 text-sm font-semibold text-slate-900">{formatAwardTitle(unitTitleProposed)}</div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <span className="block text-xs text-slate-500">Lao động tiên tiến</span>
                <div className="mt-1 text-sm font-semibold text-slate-900">{totalEligibleLdtt} cá nhân</div>
              </div>
              <div className={cn("rounded-lg border p-3", isCeilingExceeded ? "border-red-200 bg-red-50" : "border-slate-200 bg-white")}>
                <span className="block text-xs text-slate-500">Chiến sĩ thi đua cơ sở</span>
                <div className={cn("mt-1 text-sm font-semibold", isCeilingExceeded ? "text-red-600" : "text-slate-900")}>
                  {cstdcsNominatedCount} / {cstdcsQuota} cá nhân {isCeilingExceeded && "(vượt trần)"}
                </div>
              </div>
            </div>

            <details className="group rounded-lg border border-slate-200 bg-white">
              <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-sm font-medium text-slate-900">
                Xem từng cá nhân được đề xuất ({recommendedPeople.length})
                <ChevronDown className="h-4 w-4 text-slate-500 transition-transform group-open:rotate-180" />
              </summary>
              <div className="divide-y divide-slate-200 border-t border-slate-200 text-sm">
                {recommendedPeople.length === 0 ? (
                  <div className="p-3 text-center text-slate-500">Chưa có cá nhân nào được đề xuất.</div>
                ) : recommendedPeople.slice(recSafePage * 10, (recSafePage + 1) * 10).map((p) => (
                  <div key={p.key} className="flex items-center justify-between gap-2 px-3 py-2">
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900">{p.fullName}</span>
                      <span className="ml-2 text-xs text-slate-500">{p.personalId || "VC"}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {p.titles.map((t) => (
                        <Badge key={t.awardTitle} variant="outline"
                          className={cn("text-xs font-medium", t.awardTitle?.toUpperCase().includes("CSTD") ? "border-amber-200 bg-amber-50 text-amber-700" : "border-slate-200 bg-slate-50 text-slate-700")}
                          title={t.votePercentage != null ? `${t.votePercentage}% phiếu` : undefined}>
                          {formatAwardTitle(t.awardTitle)}
                          {t.votePercentage != null && t.awardTitle?.toUpperCase().includes("CSTD") && ` · ${t.votePercentage}%`}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {recommendedPeople.length > 10 && (
                <div className="border-t border-slate-200 px-3 py-2">
                  <Pagination page={recSafePage} pageSize={10} totalElements={recommendedPeople.length} totalPages={recPages} onPageChange={setRecPage} />
                </div>
              )}
            </details>

            {/* Vượt trần: bắt buộc giải trình đặc cách */}
            {isCeilingExceeded && (
              <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />Cần giải trình đặc cách
                </div>
                <p className="text-xs leading-relaxed text-amber-700">
                  Đề xuất <strong>{cstdcsNominatedCount}</strong> CSTĐCS vượt chỉ tiêu <strong>{cstdcsQuota}</strong>; hồ sơ sẽ chuyển Hội đồng Trường xét đặc cách.
                </p>
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-900">
                  <input type="checkbox" checked={hasExceptionExplanation} onChange={(e) => setHasExceptionExplanation(e.target.checked)}
                    className="h-4 w-4 rounded border-amber-200" disabled={isReadOnly || !unitDone} />
                  Đính kèm văn bản giải trình
                </label>
                {hasExceptionExplanation && (
                  <div className="space-y-3 pt-1">
                    <div>
                      <Label className="text-xs font-semibold text-slate-900">Tóm tắt giải trình <span className="text-red-600">*</span></Label>
                      <Textarea rows={3} placeholder="VD: cá nhân có giải thưởng quốc tế, công trình khoa học tiêu biểu..." value={exceptionExplanationText}
                        onChange={(e) => setExceptionExplanationText(e.target.value)} disabled={isReadOnly || !unitDone} className="bg-white text-xs" />
                    </div>
                    <AttachmentUploader label="Văn bản giải trình (PDF/Scan)" value={exceptionAttachmentUrl} onChange={setExceptionAttachmentUrl}
                      upload={uploadScan} disabled={isReadOnly || !unitDone} helpText="Bản scan có chữ ký Trưởng đơn vị kèm minh chứng thành tích." />
                  </div>
                )}
              </div>
            )}
          </SubmitBlock>

          {!(unitDone && commentsDone) && (
            <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              Tờ trình và biên bản mở sau khi <strong>xong đánh giá tập thể</strong> (mức xếp loại đơn vị + đủ Mẫu 07)
              và <strong>có nhận xét của lãnh đạo cho tất cả mọi người</strong> (tab Đánh giá tập thể).
            </p>
          )}
          <fieldset disabled={!(unitDone && commentsDone)} className="space-y-6 disabled:opacity-60">
          {/* ② Tờ trình */}
          <SubmitBlock id="don-vi-to-trinh" n={2} title="Tờ trình"
            status={proposalNumber.trim() ? "ok" : "warn"}
            statusText={proposalNumber.trim() ? `Số ${proposalNumber}` : "Thiếu số tờ trình"}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="proposal-number" className="text-xs font-semibold">Số tờ trình <span className="text-red-600">*</span></Label>
                <Input id="proposal-number" placeholder="VD: 25/TTr-FIT" value={proposalNumber} onChange={(e) => setProposalNumber(e.target.value)} disabled={isReadOnly} className="bg-white" />
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Ngày tờ trình</span>
                <p className="flex h-9 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700">
                  {signDay().split("-").reverse().join("/")}
                  <span className="ml-2 text-xs text-slate-500">{isDossierFinal ? "(ngày đã ký nộp)" : "(tự lấy ngày ký duyệt & nộp)"}</span>
                </p>
              </div>
            </div>
          </SubmitBlock>

          {/* ③ Biên bản họp */}
          <SubmitBlock id="khoi-bien-ban" n={3} title="Biên bản họp (Mẫu 2)"
            status={dossier?.secretarySigned ? "ok" : !meetingInfoOk ? "warn" : "wait"}
            statusText={dossier?.secretarySigned ? "Thư ký đã ký" : !dossier?.meetingSecretaryId ? "Chưa chọn thư ký" : !meetingInfoOk ? "Thiếu thông tin cuộc họp" : "Chờ thư ký ký"}>
            <p className="text-xs text-slate-500">
              Đã tự điền từ buổi họp: ngày họp, số người dự họp ({attendeeCount || "—"}/{totalStaffCount || "—"}), giờ kết thúc (lúc đóng vòng bầu cuối), chủ trì. Kiểm tra lại rồi bổ sung phần còn thiếu.
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="meeting-date" className="text-xs font-semibold">Ngày họp <span className="text-red-600">*</span></Label>
                <Input id="meeting-date" type="date" value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} disabled={isReadOnly} className="bg-white" />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="meeting-location" className="text-xs font-semibold">Địa điểm <span className="text-red-600">*</span></Label>
                <Input id="meeting-location" value={meetingLocation} onChange={(e) => setCollectiveReport({ ...collectiveReport, meetingLocation: e.target.value })} disabled={isReadOnly} className="bg-white" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meeting-end" className="text-xs font-semibold">Giờ kết thúc <span className="text-red-600">*</span></Label>
                <Input id="meeting-end" type="time" value={collectiveReport.meetingEndTime} onChange={(e) => setCollectiveReport({ ...collectiveReport, meetingEndTime: e.target.value })} disabled={isReadOnly} className="bg-white" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meeting-agree" className="text-xs font-semibold">Số người nhất trí <span className="text-red-600">*</span></Label>
                <Input id="meeting-agree" type="number" min={0} max={attendeeCount || undefined} value={collectiveReport.meetingAgreeCount}
                  onChange={(e) => setCollectiveReport({ ...collectiveReport, meetingAgreeCount: e.target.value.replace(/\D/g, "") })} disabled={isReadOnly} className="bg-white" />
                <p className="text-xs text-slate-500">
                  {collectiveReport.meetingAgreeCount && attendeeCount
                    ? `${collectiveReport.meetingAgreeCount}/${attendeeCount} người — tỉ lệ ${agreement(Number(collectiveReport.meetingAgreeCount), attendeeCount).agreeRatio}%`
                    : `Trên ${attendeeCount || "—"} người dự họp`}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Chủ trì (Trưởng đơn vị)</Label>
                <Input value={meetingChairman || "—"} disabled className="bg-slate-50" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="chair-position" className="text-xs font-semibold">Chức vụ chủ trì</Label>
                <Input id="chair-position" value={collectiveReport.chairmanPosition} onChange={(e) => setCollectiveReport({ ...collectiveReport, chairmanPosition: e.target.value })} disabled={isReadOnly} className="bg-white" placeholder="VD: Trưởng khoa" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meeting-secretary" className="text-xs font-semibold">Thư ký cuộc họp <span className="text-red-600">*</span></Label>
                <select id="meeting-secretary" value={meetingSecretaryId} onChange={(e) => setMeetingSecretaryId(e.target.value)} disabled={isReadOnly}
                  className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm disabled:bg-slate-50">
                  <option value="">— Chọn viên chức —</option>
                  {secretaryOptions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="secretary-position" className="text-xs font-semibold">Chức vụ thư ký</Label>
                <Input id="secretary-position" value={collectiveReport.secretaryPosition} onChange={(e) => setCollectiveReport({ ...collectiveReport, secretaryPosition: e.target.value })} disabled={isReadOnly} className="bg-white" placeholder="VD: Giảng viên" />
              </div>
            </div>

            {/* Thư ký cuộc họp ký biên bản bằng chữ ký Profile (PHASE-14) */}
            <div role="status" className={cn("flex flex-col gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center sm:justify-between",
              dossier?.secretarySigned ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : dossier?.secretaryRejectReason ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800")}>
              <div>
                {dossier?.secretarySigned ? (
                  <span className="flex items-center gap-1.5 font-medium"><CheckCircle2 className="h-4 w-4" />{meetingSecretary} đã ký biên bản
                    {dossier.secretarySignedAt && ` lúc ${new Date(dossier.secretarySignedAt).toLocaleString("vi-VN")}`}.</span>
                ) : dossier?.meetingSecretaryId ? (
                  <span>
                    {dossier.secretaryRejectReason && <><strong>Thư ký báo cần sửa:</strong> {dossier.secretaryRejectReason}. </>}
                    <strong>{meetingSecretary}</strong> (thư ký cuộc họp) điền thông tin cuộc họp và ký biên bản. Trang tự cập nhật mỗi 10 giây; lãnh đạo / thư ký đơn vị vẫn sửa được ở trên.{" "}
                    <button type="button" className="font-medium underline" onClick={() => void checkMinutes(true)}>Kiểm tra lại</button>
                  </span>
                ) : (
                  <span>Chọn <strong>Thư ký cuộc họp</strong> ở trên rồi bấm <strong>Lưu nháp</strong> — hệ thống báo cho người đó vào điền và ký biên bản (không cần cấp vai trò).</span>
                )}
              </div>
              {dossier?.id && dossier.meetingSecretaryId && (
                <Button type="button" size="sm" variant="outline" className="shrink-0 bg-white" onClick={() => navigate(`/evaluation/minutes-sign/${dossier.id}`)}>
                  Mở trang biên bản
                </Button>
              )}
            </div>
          </SubmitBlock>

          {/* ④ Xem trước hồ sơ */}
          <SubmitBlock id="khoi-xem-truoc" n={4} title="Xem trước hồ sơ nộp Trường" status="info"
            statusText={isDossierFinal ? "Đã nộp" : "Hệ thống tự điền và ký khi nộp"}>
            <p className="text-xs text-slate-600">
              Xem ngay trên trình duyệt hoặc tải về. Khi bấm <strong>{NO_SCHOOL ? "Ký & hoàn tất" : "Ký duyệt & nộp"}</strong>, hệ thống tự điền chữ ký và đính kèm các file này — không cần in, ký tay hay scan.
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">
              {unitDocs.map((d) => (
                <div key={d.form} className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
                  <div>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="border-slate-200 bg-slate-50 text-xs font-medium text-slate-700">{d.form}</Badge>
                      <span className="text-xs text-slate-500">{d.kind === "xlsx" ? "Excel" : "Word"}</span>
                    </div>
                    <h5 className="mt-1.5 text-sm font-semibold text-slate-900">{d.title}</h5>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" className="flex-1 bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={!!docBusy}
                      loading={docBusy === `${d.form}-view`} onClick={() => void runDoc(d, "view")}>
                      {docBusy !== `${d.form}-view` && <Eye className="h-4 w-4" />}Xem
                    </Button>
                    <Button type="button" size="sm" variant="outline" className="flex-1" disabled={!!docBusy}
                      loading={docBusy === `${d.form}-download`} onClick={() => void runDoc(d, "download")}>
                      {docBusy !== `${d.form}-download` && <Download className="h-4 w-4" />}Tải
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="outline" onClick={handleDownloadAllZipPackage}>
                <FolderDown className="h-4 w-4" />Tải cả gói ZIP
              </Button>
              {isDossierFinal && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-slate-600">File đã nộp:</span>
                  {([
                    ["Tờ trình", scannedProposalUrl],
                    ["Biên bản", scannedMinutesUrl],
                    ["Bảng tổng hợp", scannedSummaryListUrl],
                    ...(UNIT_TITLE_LABEL[unitTitleProposed] ? [["Báo cáo tập thể", scannedCollectiveReportUrl]] : []),
                  ] as [string, string][]).filter(([, key]) => !!key).map(([label, key]) => (
                    <Button key={label} type="button" size="sm" variant="ghost" className="text-[#21409A]"
                      onClick={() => evaluationApi.openDossierScan(key).catch(() => toast.error("Không mở được tệp."))}>
                      <Download className="h-4 w-4" />{label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </SubmitBlock>
          </fieldset>

          {/* thanh thao tác luôn hiện ở đáy màn hình */}
          <div className="sticky bottom-0 z-10 -mx-1 flex flex-col gap-2 border-t border-slate-200 bg-white/95 px-1 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <Button type="button" variant="outline" onClick={() => handleTabChange("collective")}>
              <ArrowLeft className="h-4 w-4" />Quay lại
            </Button>
            <div className="flex flex-wrap items-center justify-end gap-3">
              {!isDossierFinal && (
                <span className={cn("text-sm", missingCount ? "text-amber-700" : "text-emerald-700")}>
                  {missingCount ? `Còn thiếu ${missingCount} mục` : "Sẵn sàng nộp"}
                </span>
              )}
              <Button type="button" variant="outline" onClick={handleSaveDraft} disabled={saving || isReadOnly}>
                <Save className="h-4 w-4" />Lưu nháp
              </Button>
              {isSecretary ? (
                <Button type="button" onClick={async () => { await handleSaveDraft(); toast.success(MSG.secretarySaved); }}
                  disabled={saving || isReadOnly} className="bg-[#21409A] text-white hover:bg-[#1b347d]">
                  <Save className="h-4 w-4" />Lưu chờ duyệt
                </Button>
              ) : (
                <Button type="button" onClick={() => void handleSubmit()} disabled={saving || isReadOnly || missingCount > 0}
                  title={missingCount ? "Còn thiếu mục trong \"Sẵn sàng nộp\"" : undefined} className="bg-[#21409A] text-white hover:bg-[#1b347d]">
                  <Send className="h-4 w-4" />{NO_SCHOOL ? "Ký & hoàn tất" : "Ký duyệt & nộp"}
                </Button>
              )}
            </div>
          </div>
          {dossier?.id && selectedPeriodId && (
            <SupplementForms periodId={selectedPeriodId} ownerType="UNIT" ownerId={dossier.id} readOnly={isDossierFinal || isReadOnly} />
          )}
          {selectedPeriodId && (
            <UnitExtraForms periodId={selectedPeriodId} readOnly={isDossierFinal || isReadOnly}
              values={{ ...(dossier?.extraValues ?? {}), ...unitExtras }}
              onChange={(code, v) => setUnitExtras((prev) => ({ ...prev, [code]: v }))} />
          )}
          <DocumentPreviewDialog doc={previewDoc} onClose={() => setPreviewDoc(null)} />
          <SignatureCaptureModal open={signing} onOpenChange={setSigning} onConfirm={(sig) => { setSigning(false); void handleSubmit(sig); }}
            title={NO_SCHOOL ? "Ký & hoàn tất hồ sơ đơn vị" : "Ký duyệt & nộp hồ sơ"} description="Chọn chữ ký trong Profile hoặc ký mới — chữ ký được chèn vào Mẫu 1, 2, 3, 4/5, 7, phần nhận xét Mẫu 01/02 và Mẫu 6." />
        </TabsContent>
        {/* Công cụ dữ liệu thử nghiệm (thu gọn mặc định) — chỉ khi backend bật công cụ thử nghiệm */}
        {devTools && <details className="group rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs shadow-2xs">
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
        </details>}
        </div>
        </div>
      </Tabs>


    </div>
  );
}

/** Một khối của bước "Tổng hợp & ký nộp": số thứ tự, tiêu đề, nhãn trạng thái; khối chưa đủ mở sẵn, khối đã đủ thu gọn được. */
function SubmitBlock({ id, n, title, status, statusText, children }: {
  id: string; n: number; title: string; status: "ok" | "warn" | "wait" | "info"; statusText: string; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(status !== "ok");
  const tone = status === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : status === "warn" ? "border-amber-200 bg-amber-50 text-amber-700"
      : status === "wait" ? "border-blue-200 bg-blue-50 text-[#21409A]" : "border-slate-200 bg-slate-50 text-slate-600";
  const Icon = status === "ok" ? CheckCircle2 : status === "warn" ? AlertCircle : status === "wait" ? Clock3 : FileSignature;
  return (
    <Card id={id} className="scroll-mt-24 border-slate-200 shadow-xs">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 rounded-t-xl px-4 py-3 text-left hover:bg-slate-50">
        <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
          status === "ok" ? "bg-emerald-600 text-white" : "bg-white text-[#21409A] ring-2 ring-[#21409A]/30")}>
          {status === "ok" ? <CheckCircle2 className="h-4 w-4" aria-label="Đã đủ" /> : n}
        </span>
        <span className="flex-1 text-base font-semibold text-slate-900">{title}</span>
        <span className={cn("hidden items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium sm:inline-flex", tone)}>
          <Icon className="h-3.5 w-3.5" />{statusText}
        </span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-500 transition-transform", open && "rotate-180")} />
      </button>
      {open && <CardContent className="space-y-4 border-t border-slate-200 pt-4">{children}</CardContent>}
    </Card>
  );
}

type PackageDoc = { form: string; title: string; kind: PreviewDoc["kind"]; fileName: string; make: () => Promise<Blob> };

/** Hồ sơ đơn vị đã nộp — trưởng đơn vị xem / tải từng file hoặc cả gói để nộp thủ công. */
function UnitPackageCard({ unitDocs, rows, busy, onDoc, onZip, missing, archiving, onArchive }: {
  unitDocs: PackageDoc[]; rows: { name: string; docs: PackageDoc[] }[]; busy: string | null;
  onDoc: (d: PackageDoc, mode: "view" | "download") => void; onZip: () => void;
  /** Số file chưa lưu thành bộ hồ sơ; onArchive: chỉ trưởng đơn vị. */
  missing: number; archiving: { done: number; total: number } | null; onArchive?: () => void;
}) {
  const [q, setQ] = useState("");
  const shown = rows.filter((r) => r.name.toLowerCase().includes(q.trim().toLowerCase()));
  const DocButtons = ({ d }: { d: PackageDoc }) => (
    <span className="inline-flex items-center gap-1">
      <span className="text-xs font-medium text-slate-700">{d.form}</span>
      <Button type="button" size="icon" variant="ghost" className="h-7 w-7" title={`Xem ${d.form}`} aria-label={`Xem ${d.form} ${d.title}`}
        disabled={!!busy} onClick={() => onDoc(d, "view")}><Eye className="h-4 w-4" /></Button>
      <Button type="button" size="icon" variant="ghost" className="h-7 w-7" title={`Tải ${d.form}`} aria-label={`Tải ${d.form} ${d.title}`}
        disabled={!!busy} onClick={() => onDoc(d, "download")}><Download className="h-4 w-4" /></Button>
    </span>
  );
  return (
    <Card className="border-emerald-200 shadow-xs">
      <CardHeader className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="flex items-center gap-2 text-base"><FolderDown className="h-4 w-4 text-emerald-700" />Hồ sơ đơn vị đã nộp</CardTitle>
        <Button type="button" size="sm" className="bg-[#21409A] text-white hover:bg-[#1b347d]" onClick={onZip}>
          <FolderDown className="h-4 w-4" />Tải toàn bộ (ZIP)
        </Button>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        {archiving ? (
          <p className="rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-800" role="status">Đang lưu bộ hồ sơ {archiving.done}/{archiving.total}… Giữ trang này mở đến khi xong.</p>
        ) : missing > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <span>Còn {missing} file chưa lưu vào bộ hồ sơ — các file này đang tạo từ dữ liệu và mẫu hiện tại.</span>
            {onArchive && <Button type="button" size="sm" variant="outline" onClick={onArchive}>Lưu lại bộ hồ sơ</Button>}
          </div>
        )}
        <div>
          <p className="mb-2 text-sm font-semibold text-slate-800">Hồ sơ của đơn vị</p>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {unitDocs.map((d) => <span key={d.form} className="rounded-md border border-slate-200 px-2 py-1"><DocButtons d={d} /> <span className="text-xs text-slate-500">{d.title}</span></span>)}
          </div>
        </div>
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">Hồ sơ cá nhân ({rows.length})</p>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên" aria-label="Tìm hồ sơ cá nhân theo tên"
              className="h-8 w-48 rounded-md border border-slate-300 px-2 text-sm" />
          </div>
          <div className="max-h-80 overflow-y-auto rounded-md border border-slate-200">
            <table className="w-full text-sm">
              <tbody>
                {shown.map((r) => (
                  <tr key={r.name} className="border-t border-slate-100 first:border-t-0">
                    <td className="px-3 py-1.5 font-medium text-slate-900">{r.name}</td>
                    <td className="px-3 py-1.5"><div className="flex flex-wrap justify-end gap-3">{r.docs.map((d) => <DocButtons key={d.fileName} d={d} />)}</div></td>
                  </tr>
                ))}
                {shown.length === 0 && <tr><td className="px-3 py-4 text-center text-xs text-slate-500">Không có hồ sơ.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
