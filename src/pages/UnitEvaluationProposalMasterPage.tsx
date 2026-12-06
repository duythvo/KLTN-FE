import { IndividualReviewPanel } from "@/features/evaluation/meeting/IndividualReviewPanel";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { shapeFields, splitUnitForm, unitFormIssues, unitFormValues, useUnitFormFields } from "@/features/evaluation/unitTemplateForm";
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
  Loader2,
  ChevronDown,
  ChevronUp,
  FileSignature,
  FolderDown,
  FlaskConical,
  Clock3,
  XCircle,
  Eye,
} from "lucide-react";
import { Pagination } from "@/components/common/Pagination";
import { DocumentPreviewDialog, type PreviewDoc } from "@/features/evaluation/components/DocumentPreviewDialog";
import { useAuth } from "@/context/AuthContext";
import { LeaderCommentsPanel } from "@/components/evaluation/LeaderCommentsPanel";
import { exportMau0102, isWorkerForm, LEADER_PART_BLANK, mau0102Blob, mau0102Payload, type DocPayload, type Mau0102Part3 } from "@/features/evaluation/exportDossier";
import type { LeaderCommentRow } from "@/features/evaluation/api";
import { useEvaluationDevTools } from "@/features/evaluation/useEvaluationDevTools";
import { PageHeader } from "@/components/common/PageHeader";
import { stageOpensOn, stageReached } from "@/features/evaluation/stages";
import { ProgressSteps, type ProgressStep } from "@/components/common/ProgressSteps";
import { DossierTaskList, type DossierTask } from "@/features/evaluation/components/DossierTaskList";
import { cn, getErrorMessage } from "@/lib/utils";
import { UNIT_PROPOSAL_MESSAGES as MSG } from "@/constants/messages-unit-proposal";
import { saveAs } from "file-saver";
import { evaluationApi } from "@/features/evaluation/api";
import { meetingApi } from "@/features/evaluation/meeting/api";
import { achievementApi } from "@/features/evaluation/history";
import {
  buildMau01, buildMau0405, buildMau03Data, mau03Bytes, UNIT_TITLE_LABEL, type UnitDossierExport,
} from "@/features/evaluation/exportUnitDossier";

import {
  buildMau07Data, EMPTY_MAU07, MAU07_II1, MAU07_II2, mau07Json, mau07Totals, parseMau07, type Mau07Input,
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
  SnapshotFailure,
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
import { highestTitles } from "@/features/evaluation/titles";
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
        r.name === "QUAN_TRI_VIEN_KHOA" ||
        r.name === "ADMIN"
    ) || false;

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
  // Tờ trình, Mẫu 07, Mẫu 4/5 sinh theo mẫu của đợt (ô bind + biến mới); mẫu không có ô nhập → không hiện form
  const m1Query = useUnitFormFields("MAU_1_TO_TRINH", selectedPeriodId);
  const m07Query = useUnitFormFields("MAU_07_DON_VI", selectedPeriodId);
  const m4Query = useUnitFormFields("MAU_4_TAP_THE_LDTT", selectedPeriodId);
  const m5Query = useUnitFormFields("MAU_5_TAP_THE_LDXS", selectedPeriodId);

  const currentDept = departments.find((d) => d.id === selectedDeptId);
  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const [staffEvaluations, setStaffEvaluations] = useState<PersonalEvaluationResponseDto[]>([]);

  const [unitEval, setUnitEval] = useState<UnitEvaluationResponseDto | null>(null);
  const [dossier, setDossier] = useState<EmulationDossierResponseDto | null>(null);
  const [precheck, setPrecheck] = useState<UnitPrecheckSummaryDto | null>(null);
  const [saving, setSaving] = useState(false);

  // Chữ ký (PHASE-14): Trưởng đơn vị và thư ký cuộc họp ký bằng chữ ký Profile — không vẽ / scan trên trang này
  /** Nhận xét của lãnh đạo (Mẫu 01/02 III) — mở sau khi họp xong. */
  const [leaderComments, setLeaderComments] = useState<import("@/features/evaluation/api").LeaderComments | null>(null);
  /** PHASE-15: quyết định đã ký — điền mục IV Mẫu 01/02 và phần Nhà trường Mẫu 07. */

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
  // ── KẾT QUẢ BÌNH XÉT ONLINE (ngày = ngày đóng vòng 1; số người dự = số người đã bỏ phiếu) ────
  const [meetingDate, setMeetingDate] = useState("");
  const [totalStaffCount, setTotalStaffCount] = useState<number>(0);
  // Số người dự họp lấy từ vòng 1 cuộc họp đơn vị (mẫu số tỷ lệ biểu quyết, PHASE-10 S2-D2)
  const [attendeeCount, setAttendeeCount] = useState<number>(0);
  const [absentCount, setAbsentCount] = useState<number>(0);
  const [voteRatioQuality, setVoteRatioQuality] = useState<number>(100);

  // ── BÌNH XÉT THI ĐUA (Tờ trình 01, Bảng tổng hợp Mẫu 03) ──────────
  const [unitTitleProposed, setUnitTitleProposed] = useState("NONE");
  const [proposalNumber, setProposalNumber] = useState("");
  // Mẫu 07: Phiếu đánh giá, xếp loại chất lượng đơn vị (PHASE-13) — không điền sẵn điểm
  const [mau07, setMau07] = useState<Mau07Input>(EMPTY_MAU07);
  const [proposalDate, setProposalDate] = useState("");
  // Ngày tờ trình = ngày ký duyệt & nộp (PHASE-16 F): BE tự gán lúc nộp; trước khi nộp, bản xem trước dùng hôm nay (giờ Việt Nam)
  const signDay = () => (dossier?.status && dossier.status !== "DRAFT" && dossier.status !== "RETURNED" && proposalDate
    ? proposalDate : new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }));

  const [nominations, setNominations] = useState<EmulationNominationDto[]>([]);
  const devTools = useEvaluationDevTools();

  // ── BỘ FILE MINH CHỨNG SCAN NỘP CẤP TRƯỜNG ──
  const [scannedCollectiveReportUrl, setScannedCollectiveReportUrl] = useState("");
  const [scannedProposalUrl, setScannedProposalUrl] = useState("");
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
    chairmanName: string;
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
    chairmanName: "",
  });
  const meetingChairman = dossier?.leaderName || collectiveReport.chairmanName;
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
      const dateCommon = round1?.closedAt || round1?.openedAt || evalData.meetingDate;
      setMeetingDate(localDay(dateCommon));
      const staffTotal = evalData.totalStaffCount || precheckData.totalStaff || 0;
      const attendees = round1?.attendeeCount ?? 0;
      setAttendeeCount(attendees);
      setTotalStaffCount(staffTotal);
      setAbsentCount(attendees ? Math.max(0, staffTotal - attendees) : 0);
      setVoteRatioQuality(evalData.voteRatio || 100);

      // Bộ File Scan Minh chứng
      setScannedCollectiveReportUrl(dossierData.scannedCollectiveReportUrl || "");
      setScannedProposalUrl(dossierData.scannedProposalUrl || "");
      setScannedSummaryListUrl(dossierData.scannedSummaryListUrl || "");
      evaluationApi.getLeaderComments(periodId, deptId).then(setLeaderComments).catch(() => setLeaderComments(null));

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
      setProposalNumber(dossierData.proposalNumber || "");
      setProposalDate(localDay(dossierData.proposalDate));
      setUnitTitleProposed(dossierData.unitTitleProposed || "NONE");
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
    // người được đề nghị CSTĐCS chỉ hiện CSTĐCS (đề nghị LĐTT đi kèm vẫn giữ để tính trần / tỷ lệ)
    return [...byPerson.values()].map((p) => ({ ...p, titles: highestTitles(p.titles, (t) => t.awardTitle) }));
  })();

  const totalEligibleLdtt = Math.max(
    precheck?.eligibleLdttCount ?? 0,
    dossier?.totalEligibleLdtt ?? 0,
    nominatedLdttCount
  );

  // quota = 15% of the unit's LĐTT count (rounded down, CV 882 tr.5), computed by the server
  const cstdcsQuota = precheck?.cstdcsQuota ?? dossier?.cstdcsQuota ?? 0;
  // Giải trình khi chỉ tiêu = 0 mà vẫn bầu 1 người (S2-D1) hoặc Trưởng khoa đề nghị vượt trần (2026-11-29);
  // chỉ tiêu giảm sau khi đã bầu thì giữ kết quả (PHASE-12 H10)
  const isCeilingExceeded = Boolean(dossier?.isCeilingExceeded) || (cstdcsQuota === 0 && cstdcsNominatedCount > 0);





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
      const jobs: (() => Promise<void>)[] = [
        ...unitDocs.map((d) => () => add("Don_vi", d)),
        ...(leaderComments?.rows ?? []).flatMap((r) => personDocs(r).map((d) => () => add(d.folder, d))),
      ];
      // 4 file cùng lúc: lần mở đầu server điền mẫu từ dữ liệu chốt (~1s/file); nhiều hơn sẽ dồn máy chủ 2 nhân
      let next = 0;
      await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => { while (next < jobs.length) await jobs[next++](); }));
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
      hasExceptionExplanation: isCeilingExceeded ? hasExceptionExplanation : false,
      exceptionExplanationText: isCeilingExceeded ? exceptionExplanationText : undefined,
      exceptionAttachmentUrl: isCeilingExceeded ? exceptionAttachmentUrl : undefined,
      scannedCollectiveReportUrl,
      scannedProposalUrl,
      scannedSummaryListUrl,
      collectiveReportJson: JSON.stringify(collectiveReport),
    };
  };

  const handleSaveDraft = async () => {
    if (!selectedPeriodId || !selectedDeptId) return;
    // nháp được để trống, nhưng ô đã nhập phải hợp lệ (vd. điểm I trong 0–20)
    const m07Invalid = meetingDone ? unitFormIssues(m07Fields.map((f) => f.field), m07Values(mau07)).filter((m) => !m.endsWith("bắt buộc nhập")) : [];
    if (m07Invalid.length) {
      toast.error(`Mẫu 07 chưa hợp lệ: ${m07Invalid.join("; ")}`);
      return;
    }
    setSaving(true);
    try {
      await Promise.all([
        // đánh giá tập thể chỉ lưu được sau bình xét cá nhân (server chặn); trước đó chỉ lưu hồ sơ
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
      !commentsDone && `nhận xét của lãnh đạo (${commentsLeft.map((r) => r.fullName).join(", ")})`,
      m1Issues.length > 0 && `tờ trình (${m1Issues.join("; ")})`,
      mCIssues.length > 0 && `báo cáo thành tích tập thể (${mCIssues.join("; ")})`,
    ].filter(Boolean);
    if (missing.length) {
      toast.error(`Chưa nộp được — còn thiếu: ${missing.join(", ")}.`);
      return;
    }
    // dữ liệu chốt cần danh sách nhận xét + mẫu bổ sung đã tải xong
    if (dossier?.id && (!leaderComments || !supplementsFetched)) {
      toast.info("Đang tải dữ liệu bộ hồ sơ — thử lại sau giây lát.");
      return;
    }
    if (!signature) {
      setSigning(true);
      return;
    }

    setSaving(true);
    const signer = user?.fullName ?? unitLeaderName;
    const sign: SubmitSign = { signature, name: signer, day: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }) };
    try {
      await evaluationApi.saveUnitEvaluationDraft(buildEvaluationRequestDto());
      await evaluationApi.saveEmulationDossierDraft(buildDossierRequestDto());
      // dữ liệu chốt của mọi tài liệu (Mẫu 07, Mẫu 01 từng người, Mẫu 6, mẫu bổ sung) — gửi cùng request nộp
      const todo = archiveTargets();
      setSubmitting({ total: todo.length + 3 });
      // Hệ thống điền Mẫu 1, 3, 4/5 kèm chữ ký và đính vào hồ sơ: server điền và lưu ngay trong request nộp (2026-11-29)
      // người ký là người đang nộp: tên dưới chữ ký và tên chủ trì phải khớp chữ ký
      const base = exportInput();
      const input = { ...base, leaderName: signer, leaderSignature: signature, meeting: { ...base.meeting, chairmanName: signer } };
      const collective = UNIT_TITLE_LABEL[unitTitleProposed] ? collectiveTemplate() : null;
      const summaryDocs: NonNullable<EmulationDossierRequestDto["summaryDocs"]> = [
        { slot: "PROPOSAL", code: "MAU_1_TO_TRINH", values: { ...extrasOf("MAU_1_TO_TRINH"), ...buildMau01(input) }, context: unitContext(), fileName: `01_ToTrinh_${fileDept}.docx` },
        { slot: "SUMMARY", code: "MAU_3", values: buildMau03Data(input) as unknown as Record<string, unknown>, fileName: `03_TongHopKhenThuong_${fileDept}.xlsx` },
        ...(collective ? [{ slot: "COLLECTIVE" as const, code: collective.code, values: { ...extrasOf(collective.code), ...(await collectiveData(input)) },
          context: unitContext(), fileName: `${collective.name}_${fileDept}.docx` }] : []),
      ];
      // chưa có mẫu V3 (server báo thiếu mẫu, chưa nộp gì): trình duyệt điền mẫu {tenBien} rồi tải lên như trước
      const uploadSummaries = async () => {
        const put = async (blob: Promise<Blob>, name: string) =>
          (await evaluationApi.uploadDossierScan(new File([await blob], name), selectedPeriodId, selectedDeptId)).objectKey;
        const [scannedProposalUrl, scannedSummaryListUrl, scannedCollectiveReportUrl] = await Promise.all([
          put(fill("MAU_1_TO_TRINH", buildMau01(input)), `01_ToTrinh_${fileDept}.docx`),
          put(mau03Bytes(input), `03_TongHopKhenThuong_${fileDept}.xlsx`),
          collective ? put(collectiveData(input).then((data) => fill(collective.code, data)), `${collective.name}_${fileDept}.docx`) : Promise.resolve(undefined),
        ]);
        return { scannedProposalUrl, scannedSummaryListUrl, scannedCollectiveReportUrl };
      };
      const request: EmulationDossierRequestDto = { ...buildDossierRequestDto(), leaderSignature: signature, snapshot: snapshotBody(todo, sign), summaryDocs };
      const send = async (req: EmulationDossierRequestDto) => {
        try {
          return await evaluationApi.submitEmulationDossier(req);
        } catch (err) {
          if (getErrorMessage(err, "").includes("SUMMARY_TEMPLATE_MISSING")) throw err;
          // request bị cắt (mạng / proxy) nhưng server có thể đã nộp xong: xem lại trạng thái hồ sơ
          const fresh = await evaluationApi.getEmulationDossier(selectedPeriodId, selectedDeptId).catch(() => null);
          if (!fresh || fresh.status === "DRAFT" || fresh.status === "RETURNED") throw err;
          return fresh;
        }
      };
      let submitted: EmulationDossierResponseDto;
      try {
        submitted = await send(request);
      } catch (err) {
        if (!getErrorMessage(err, "").includes("SUMMARY_TEMPLATE_MISSING")) throw err;
        submitted = await send({ ...request, summaryDocs: undefined, ...(await uploadSummaries()) });
      }
      setDossier(submitted);
      // tài liệu chưa có mẫu V3: lưu file như trước (trình duyệt điền rồi tải lên)
      const skipped = todo.filter((d) => submitted.snapshotSkipped?.includes(d.archiveKey!));
      if (skipped.length) setSnapSkipped((prev) => [...new Set([...prev, ...submitted.snapshotSkipped!])]);
      const uploadFailed = skipped.length && submitted.id ? await uploadFiles(submitted.id, skipped, 0, skipped.length, sign) : 0;
      const failures = submitted.snapshotFailed ?? [];
      setSnapFailures(failures);
      const ok = submitted.status === "PENDING_COUNCIL_EXCEPTION" ? MSG.submitExceptionSuccess : MSG.submitSuccess;
      if (failures.length || uploadFailed)
        toast.warning(`${ok} Còn ${failures.length + uploadFailed} tài liệu chưa chốt được — xem lý do ở mục "Hồ sơ đơn vị đã nộp".`);
      else toast.success(`${ok} Đã chốt bộ hồ sơ.`);
      await loadData(selectedPeriodId, selectedDeptId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.submitFailed));
    } finally {
      setSubmitting(null);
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
    // bình xét online: ngày = ngày đóng vòng 1, số người dự = số người đã bỏ phiếu; không còn địa điểm / thư ký
    meeting: {
      date: meetingDate,
      location: "",
      chairmanName: meetingChairman,
      chairmanPosition: "",
      secretaryName: "",
      secretaryPosition: "",
      attendeeCount: attendeeCount || null,
      absentCount: attendeeCount ? absentCount : null,
      endTime: "",
      agreeCount: null,
    },
    guidance: { number: selectedPeriod?.guidanceDocNumber, date: selectedPeriod?.guidanceDocDate },
    leaderName: unitLeaderName,
    leaderSignature: unitLeaderSignature,
    nominations,
    genderByUser: Object.fromEntries(staffEvaluations.map((s) => [s.userId, reportGender(s.cstdcsReportJson)])),
  });
  const fileDept = currentDept?.departmentCode || "DonVi";

  // Thứ tự giai đoạn bình xét: bình xét cá nhân online →
  // nhận xét của lãnh đạo + đánh giá tập thể (song song) → tổng hợp & ký nộp (cần cả hai)
  const meetingDone = !!leaderComments?.meetingFinished;
  // nhận xét của lãnh đạo luôn bắt buộc cho mọi người trừ chính trưởng đơn vị (không theo cờ "Bắt buộc" của mẫu)
  const commentsLeft = (leaderComments?.rows ?? []).filter((r) => !r.leaderSelf && !r.leaderComment?.trim());
  const commentsDone = !!leaderComments?.meetingFinished && commentsLeft.length === 0;
  // ── Mẫu 07: ô theo mẫu, phần tính điểm (tổng I, II, II.1 hệ thống) giữ trong code ──
  const ii2Option = (l: (typeof MAU07_II2)[number]) => `${l.level} · ${l.text} (${l.score} điểm)`;
  const m07Fields = shapeFields(m07Query.data ?? [], ({ bind }) =>
    bind && /^i[1-5]$/.test(bind) ? { type: "number", min: 0, max: 20, placeholder: "0–20" }
      : bind === "ii2" ? { type: "select", options: MAU07_II2.map(ii2Option), placeholder: "Chọn 1 mức" }
      : bind === "ii3" ? { type: "number", min: 0, max: 5, placeholder: "Số nhiệm vụ khác (1 nhiệm vụ = 2 điểm, tối đa 5)" } : null);
  const m07Values = (x: Mau07Input) => unitFormValues(m07Fields, {
    i1: x.i[0], i2: x.i[1], i3: x.i[2], i4: x.i[3], i5: x.i[4], ii3: x.ii3Count,
    ii2: (() => { const l = MAU07_II2.find((v) => v.level === x.ii2Level); return l ? ii2Option(l) : ""; })(),
  }, extrasOf("MAU_07_DON_VI"));
  const mau07Ok = (x: Mau07Input) => unitFormIssues(m07Fields.map((f) => f.field), m07Values(x)).length === 0;
  const applyM07 = (v: Record<string, unknown>) => {
    const { binds, extras } = splitUnitForm(m07Fields, v);
    setMau07((prev) => ({
      i: prev.i.map((old, k) => (`i${k + 1}` in binds ? binds[`i${k + 1}`] : old)),
      ii2Level: "ii2" in binds ? MAU07_II2.find((l) => ii2Option(l) === binds.ii2)?.level ?? "" : prev.ii2Level,
      ii3Count: "ii3" in binds ? binds.ii3 : prev.ii3Count,
    }));
    setUnitExtras((p) => ({ ...p, MAU_07_DON_VI: extras }));
  };
  // phiếu đơn vị tự tạo khi mở trang đã có sẵn mức xếp loại mặc định của DB: chỉ tính là xong khi Trưởng khoa đã lưu (criteriaScoresJson có giá trị)
  const unitSaved = !!unitEval?.criteriaScoresJson;
  const unitDone = unitSaved && !!unitEval?.proposedRating && mau07Ok(parseMau07(unitEval?.criteriaScoresJson));

  // ── Tờ trình (Mẫu 1): số tờ trình + biến mới theo mẫu ──
  const m1Fields = m1Query.data ?? [];
  const m1Values = unitFormValues(m1Fields, { proposalNumber }, extrasOf("MAU_1_TO_TRINH"));
  const m1Issues = unitFormIssues(m1Fields.map((f) => f.field), m1Values);
  const applyM1 = (v: Record<string, unknown>) => {
    const { binds, extras } = splitUnitForm(m1Fields, v);
    if ("proposalNumber" in binds) setProposalNumber(binds.proposalNumber);
    setUnitExtras((p) => ({ ...p, MAU_1_TO_TRINH: extras }));
  };

  // ── Báo cáo thành tích tập thể (Mẫu 4 / 5) theo danh hiệu tập thể đề nghị ──
  const collectiveCode: FormTemplateCode = unitTitleProposed === "TITLE_LDXS_TT" ? "MAU_5_TAP_THE_LDXS" : "MAU_4_TAP_THE_LDTT";
  const mCFields = (collectiveCode === "MAU_5_TAP_THE_LDXS" ? m5Query : m4Query).data ?? [];
  const mCValues = unitFormValues(mCFields, {
    ...collectiveReport,
    tasksResult: collectiveReport.tasksResult || reportKetQua2, measuresAndCauses: collectiveReport.measuresAndCauses || reportPhuongHuong,
    partyPolicyCompliance: collectiveReport.partyPolicyCompliance || reportKetQua1, partyAndUnionActivities: collectiveReport.partyAndUnionActivities || reportKetQua3,
  }, extrasOf(collectiveCode));
  const mCIssues = unitTitleProposed !== "NONE" ? unitFormIssues(mCFields.map((f) => f.field), mCValues) : [];
  const applyMC = (v: Record<string, unknown>) => {
    const { binds, extras } = splitUnitForm(mCFields, v);
    setCollectiveReport((prev) => ({ ...prev, ...binds }));
    setUnitExtras((p) => ({ ...p, [collectiveCode]: extras }));
  };

  /** Mục III Mẫu 01/02: ngày + chữ ký + tên chỉ có sau khi Trưởng khoa ký duyệt & nộp. */
  const part3For = (r: LeaderCommentRow, sign?: SubmitSign): Mau0102Part3 => {
    // trưởng đơn vị: chỉ ý kiến tập thể; nhận xét + chữ ký lãnh đạo trực tiếp để trống
    if (r.leaderSelf) return { ...(r.collectiveOpinion ? { collectiveOpinion: r.collectiveOpinion } : {}), ...LEADER_PART_BLANK };
    const o = sign;
    const signed = !!o || !!dossier?.leaderSignature;
    const [y = "", m = "", d = ""] = (o?.day ?? signDay()).split("-");
    return {
      ...(r.collectiveOpinion ? { collectiveOpinion: r.collectiveOpinion } : {}),
      ...(r.leaderComment?.trim() ? { leaderComment: r.leaderComment } : {}),
      // chưa ký nộp: để dòng chấm (giá trị mặc định của mẫu)
      ...(signed ? { leaderSignature: o?.signature ?? dossier?.leaderSignature ?? "", leaderName: o?.name ?? leaderComments?.leaderName ?? "", leaderSignDay: d, leaderSignMonth: m, leaderSignYear: y } : {}),
    };
  };
  const evaluationOf = (r: LeaderCommentRow) => staffEvaluations.find((e) => e.id === r.evaluationId) as DossierForExport | undefined;
  const downloadMau0102 = async (r: LeaderCommentRow) => {
    const ev = evaluationOf(r);
    if (!ev) { toast.error("Không tìm thấy hồ sơ của " + r.fullName); return; }
    try { await exportMau0102({ ...ev, departmentName: ev.departmentName || currentDept?.departmentName, academicYear: ev.academicYear || selectedPeriod?.academicYear }, part3For(r),
      {}); }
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

  const mau07Data = (sign?: SubmitSign) => ({
    ...buildMau07Data(mau07, { level: precheck?.criteriaII1Level, score: precheck?.criteriaII1Score }, {
      departmentName: currentDept?.departmentName ?? "", academicYear: selectedPeriod?.academicYear ?? "",
      rating: proposedRating, signDate: sign?.day ?? signDay(),
    }),
    // chữ ký Trưởng đơn vị: đang nộp thì chữ ký vừa chọn, không thì chữ ký đã nộp / Profile (PHASE-14)
    leaderSignature: sign?.signature ?? unitLeaderSignature,
    leaderName: sign?.name ?? unitLeaderName,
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
    dossier?.status === "COUNCIL_APPROVED" ||
    // GĐ4 Công bố: Hội đồng trường từ chối là kết thúc — không sửa / nộp lại
    (NO_SCHOOL && dossier?.status === "RETURNED");

  // phần tập thể / hồ sơ đơn vị: trưởng đơn vị và thư ký sửa (QTV khoa chỉ xem); quản trị hệ thống vẫn sửa được
  const canEditUnit = (user?.roles ?? []).some((r) => ["QUAN_TRI_VIEN_KHOA", "ADMIN"].includes(r.name));
  const isReadOnly = isDossierFinal || !canEditUnit;

  // ── (1) Dữ liệu chưa lưu giữ trong trình duyệt: Mẫu 07, báo cáo tập thể, tờ trình / cuộc họp ──
  // Lưu tạm ở trình duyệt (chỉ lưu lên server khi bấm Lưu nháp).
  const draftKey = selectedPeriodId && selectedDeptId && user?.personalId ? `ees-unit-draft:${selectedPeriodId}:${selectedDeptId}:${user.personalId}` : "";
  const formSnapshot = JSON.stringify({
    mau07, collectiveReport, proposalNumber, proposalDate, proposedRating, unitTitleProposed,
    reportKetQua1, reportKetQua2, reportKetQua3, reportKetQua4, reportTonTai, reportNguyenNhan, reportPhuongHuong,
    hasExceptionExplanation, exceptionExplanationText,
  });
  const baseline = useRef<string | null>(null);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const applyDraft = (d: Record<string, unknown>) => {
    if (d.mau07) setMau07(d.mau07 as Mau07Input);
    if (d.collectiveReport) setCollectiveReport(d.collectiveReport as typeof collectiveReport);
    setProposalNumber(String(d.proposalNumber ?? "")); setProposalDate(String(d.proposalDate ?? ""));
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
  /** thông báo nộp thành công: hiện sau khi chốt xong bộ hồ sơ (tránh thoát trang khi chưa chốt) */
  const pendingSubmitMsg = useRef<string | null>(null);
  /** mã server báo chưa có mẫu V3 — lưu file kiểu cũ */
  const [snapSkipped, setSnapSkipped] = useState<string[]>([]);
  /** tài liệu không chốt được (lý do + người xử lý) — từ lần nộp / chốt gần nhất */
  const [snapFailures, setSnapFailures] = useState<SnapshotFailure[]>([]);
  /** đang Ký & nộp: lớp chờ toàn màn hình */
  const [submitting, setSubmitting] = useState<{ total: number } | null>(null);
  const [recPage, setRecPage] = useState(0);
  /** archiveKey: mã của file trong bộ hồ sơ lưu lúc nộp (Mẫu 7, từng người 01/02, 03, 6). */
  /** payload: dữ liệu để chốt tài liệu lúc nộp (server điền khi có người mở) — cùng giá trị với make(). */
  /** sign: chữ ký vừa chọn khi đang Ký & nộp (dữ liệu dựng trước khi server lưu chữ ký vào hồ sơ). */
  type UnitDoc = { form: string; title: string; kind: PreviewDoc["kind"]; fileName: string; make: (sign?: SubmitSign) => Promise<Blob>; archiveKey?: string; payload?: (sign?: SubmitSign) => DocPayload | null };
  // bộ hồ sơ đã nộp: file đã lưu (kiểu cũ) → tài liệu đã chốt dữ liệu (server tạo file từ dữ liệu lúc nộp) → chưa có thì sinh từ dữ liệu hiện tại
  const archived = dossier?.archivedFiles ?? {};
  const snapKeys = new Set(dossier?.snapshotKeys ?? []);
  const kept = (docKey: string, make: (sign?: SubmitSign) => Promise<Blob>) => async (sign?: SubmitSign) => {
    if (archived[docKey]) return evaluationApi.getDossierScan(archived[docKey]);
    if (dossier?.id && snapKeys.has(docKey)) {
      const doc = await evaluationApi.getDossierDocument(dossier.id, docKey);
      if (doc) return doc.blob;
    }
    return make(sign);
  };
  const collectiveTpl = collectiveTemplate();
  // đã nộp: dùng đúng file đã sinh và ký lúc nộp; chưa nộp: sinh bản xem trước
  const stored = (key: string, make: () => Promise<Blob>) => () => (isDossierFinal && key ? evaluationApi.getDossierScan(key) : make());
  const unitDocs: UnitDoc[] = [
    { form: "Mẫu số 1", title: "Tờ trình đề nghị khen thưởng", kind: "docx", fileName: `01_ToTrinh_${fileDept}.docx`,
      make: stored(scannedProposalUrl, () => fill("MAU_1_TO_TRINH", buildMau01(exportInput()))) },
    { form: "Mẫu số 3", title: "Danh sách đề nghị khen thưởng", kind: "xlsx", fileName: `03_TongHopKhenThuong_${fileDept}.xlsx`,
      make: stored(scannedSummaryListUrl, () => mau03Bytes(exportInput())) },
    ...(UNIT_TITLE_LABEL[unitTitleProposed] ? [{
      form: unitTitleProposed === "TITLE_LDXS_TT" ? "Mẫu số 5" : "Mẫu số 4", title: "Báo cáo thành tích tập thể", kind: "docx" as const,
      fileName: `${collectiveTpl.name}_${fileDept}.docx`, make: stored(scannedCollectiveReportUrl, async () => fill(collectiveTpl.code, await collectiveData())),
    }] : []),
    { form: "Mẫu số 7", title: "Phiếu đánh giá, xếp loại đơn vị", kind: "docx", fileName: `07_DanhGiaXepLoaiDonVi_${fileDept}.docx`,
      archiveKey: "MAU_07", make: kept("MAU_07", (sign) => fill("MAU_07_DON_VI", mau07Data(sign))),
      payload: (sign) => ({ kind: "FORM", code: "MAU_07_DON_VI", values: { ...extrasOf("MAU_07_DON_VI"), ...mau07Data(sign) }, context: unitContext() }) },
  ];
  // hồ sơ cá nhân: Mẫu 01/02 mọi người; Mẫu 6 nếu được đề nghị CSTĐCS
  const isCstdcsNominee = (userId: string) => nominations.some((n) => n.userId === userId && n.isRecommended && /CSTDCS|CSTĐCS/i.test(n.awardTitle ?? ""));
  // mẫu bổ sung của đợt (đơn vị, từng người) — vào bộ hồ sơ như các mẫu khác
  const { data: supplementDocs, isFetched: supplementsFetched } = useQuery({
    queryKey: ["ees-supplements-dossier", dossier?.id],
    queryFn: () => formTemplateApi.supplementsOfDossier(dossier!.id),
    enabled: !!dossier?.id,
  });
  const supplementDoc = (s: SupplementItem, ownerId: string, folder: string, who: string, context: SourceContext) => ({
    folder, form: "Mẫu bổ sung", title: `${s.name}${who ? ` — ${who}` : ""}`, kind: "docx" as const,
    fileName: `BS_${s.name.replace(/[\\/:*?"<>|]+/g, "_")}${who ? `_${who}` : ""}.docx`, archiveKey: `BS:${s.templateId}:${ownerId}`,
    make: kept(`BS:${s.templateId}:${ownerId}`, () => formTemplateApi.renderSupplement(s.templateId, s.values, context)),
    payload: (): DocPayload => ({ kind: "SUPPLEMENT", templateId: s.templateId, values: s.values, context }),
  });
  unitDocs.push(...(supplementDocs?.unit ?? []).map((s) => supplementDoc(s, dossier!.id, "", "", { periodId: selectedPeriodId, dossierId: dossier!.id })));
  /** Mẫu 6 đã ký "Hoàn thành & tiếp tục": lúc nộp server thay bằng chữ ký nộp — dữ liệu chốt dùng đúng chữ ký đó. */
  /** Mẫu 6 chỉ dựng cho người được đề nghị CSTĐCS (cả vượt trần): lúc nộp server ký Mẫu 6 của họ bằng chữ ký nộp — dữ liệu chốt dùng đúng chữ ký đó. */
  const withLeaderSign = <T extends { leaderSignatureUrl?: string | null; leaderSignerName?: string | null }>(ev: T, sign?: SubmitSign): T =>
    sign ? { ...ev, leaderSignatureUrl: sign.signature, leaderSignerName: sign.name } : ev;
  const personDocs = (r: LeaderCommentRow): (UnitDoc & { folder: string })[] => {
    const full = staffEvaluations.find((e) => e.id === r.evaluationId);
    if (!full) return [];
    const ev = { ...full, departmentName: full.departmentName || currentDept?.departmentName, academicYear: full.academicYear || selectedPeriod?.academicYear };
    const worker = isWorkerForm(ev.formType);
    const out: (UnitDoc & { folder: string })[] = [{
      folder: "Ca_nhan", form: worker ? "Mẫu 02" : "Mẫu 01", title: r.fullName, kind: "docx", fileName: `${worker ? "02" : "01"}_${ev.personalId || r.fullName}.docx`,
      archiveKey: `MAU_0102:${ev.id}`,
      make: kept(`MAU_0102:${ev.id}`, async (sign) => (await mau0102Blob(ev, part3For(r, sign), {})).blob),
      payload: (sign) => mau0102Payload(ev, part3For(r, sign), {}),
    }];
    if (isCstdcsNominee(ev.userId)) out.push({
      folder: "CSTDCS", form: "Mẫu 6", title: r.fullName, kind: "docx", fileName: `06_Bao_cao_CSTDCS_${ev.personalId || r.fullName}.docx`,
      archiveKey: `MAU_06:${ev.id}`,
      make: kept(`MAU_06:${ev.id}`, (sign) => fillForm("MAU_06_CSTDCS", buildMau06Data(withLeaderSign(ev, sign)), undefined, { evaluationId: ev.id })), // theo phiếu của người này
      payload: (sign) => ({ kind: "FORM", code: "MAU_06_CSTDCS", values: buildMau06Data(withLeaderSign(ev, sign)), context: { evaluationId: ev.id } }),
    });
    const who = ev.personalId || r.fullName;
    for (const s of supplementDocs?.persons?.[ev.id] ?? []) out.push(supplementDoc(s, ev.id, "Ca_nhan", who, { periodId: selectedPeriodId, evaluationId: ev.id }));
    return out;
  };
  const isUnitHead = (user?.roles ?? []).some((r) => r.name === "QUAN_TRI_VIEN_KHOA");
  /** TC-HC chốt bù sau khi đã xử lý nguyên nhân lỗi (2026-11-28). */
  const isTchcUser = (user?.roles ?? []).some((r) => r.name === "ADMIN_TCHC");
  const archiveTargets = () => [...unitDocs, ...(leaderComments?.rows ?? []).flatMap(personDocs)]
    .filter((d) => d.archiveKey && !archived[d.archiveKey] && !snapKeys.has(d.archiveKey));
  /** Tài liệu chưa có mẫu V3 (server không chốt được): lưu file như trước — trình duyệt điền rồi tải lên. Trả về số file lỗi. */
  const uploadFiles = async (dossierId: string, todo: UnitDoc[], doneBefore: number, total: number, sign?: SubmitSign) => {
    let batch: Record<string, string> = {};
    let failed = 0;
    const flush = async () => {
      if (!Object.keys(batch).length) return;
      const saved = await evaluationApi.addArchivedFiles(dossierId, batch);
      batch = {};
      setDossier((prev) => (prev ? { ...prev, archivedFiles: saved } : prev));
    };
    for (const [i, d] of todo.entries()) {
      try {
        batch[d.archiveKey!] = (await evaluationApi.uploadDossierScan(new File([await d.make(sign)], d.fileName), selectedPeriodId, selectedDeptId)).objectKey;
      } catch (e) {
        console.warn("Không lưu được " + d.fileName, e);
        failed++;
      }
      if (Object.keys(batch).length >= 10) await flush();
      setArchiving({ done: doneBefore + i + 1, total });
    }
    await flush();
    return failed;
  };
  /** Dữ liệu chốt của các tài liệu (mỗi ảnh chữ ký gửi một lần dạng "asset:<id>"); bỏ tài liệu chưa có mẫu V3. */
  const snapshotBody = (todo: UnitDoc[], sign?: SubmitSign) => {
    const assets: Record<string, string> = {};
    const ids = new Map<string, string>();
    const asset = (url: string) => {
      let id = ids.get(url);
      if (id === undefined) { id = String(ids.size); ids.set(url, id); assets[id] = url; }
      return `asset:${id}`;
    };
    const swap = (v: unknown): unknown => typeof v === "string" ? (v.startsWith("data:image/") ? asset(v) : v)
      : Array.isArray(v) ? v.map(swap)
      : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, swap(x)])) : v;
    const items = todo.filter((d) => !snapSkipped.includes(d.archiveKey!))
      .map((d) => ({ d, p: d.payload?.(sign) ?? null }))
      .filter((x): x is { d: UnitDoc; p: DocPayload } => !!x.p)
      .map(({ d, p }) => ({ ...p, values: swap(p.values) as Record<string, unknown>, archiveKey: d.archiveKey!, fileName: d.fileName }));
    return { items, assets };
  };
  /**
   * Chốt bộ hồ sơ đã nộp: MỘT request gửi dữ liệu của mọi tài liệu (mỗi ảnh chữ ký gửi một lần); server lưu dữ liệu đã chốt,
   * file tạo khi có người mở lần đầu. Chỉ tài liệu chưa có mẫu V3 mới lưu file như trước.
   */
  const archiveAll = async () => {
    const dossierId = dossier?.id;
    const todo = archiveTargets();
    const submittedMsg = pendingSubmitMsg.current;
    pendingSubmitMsg.current = null;
    if (!dossierId || archiving || todo.length === 0) {
      if (submittedMsg) toast.success(submittedMsg);
      return;
    }
    setArchiving({ done: 0, total: todo.length });
    try {
      const { items, assets } = snapshotBody(todo);
      const result = items.length ? await evaluationApi.snapshotDossier(dossierId, { items, assets }) : { keys: dossier?.snapshotKeys ?? [], skipped: [], failed: [] };
      setDossier((prev) => (prev ? { ...prev, snapshotKeys: result.keys } : prev));
      setSnapSkipped((prev) => [...new Set([...prev, ...result.skipped])]);
      setSnapFailures(result.failed ?? []);
      const chot = new Set(result.keys);
      // tài liệu lỗi (đã báo lý do) không lưu file thay: chờ xử lý nguyên nhân rồi chốt lại
      const failedKeys = new Set((result.failed ?? []).map((f) => f.archiveKey));
      const rest = todo.filter((d) => !chot.has(d.archiveKey!) && !failedKeys.has(d.archiveKey!));
      setArchiving({ done: todo.length - rest.length, total: todo.length });
      const failed = rest.length ? await uploadFiles(dossierId, rest, todo.length - rest.length, todo.length) : 0;
      if (failed || failedKeys.size) toast.warning(`${submittedMsg ? submittedMsg + " " : ""}Còn ${failed + failedKeys.size} tài liệu chưa chốt được — xem lý do ở mục "Hồ sơ đơn vị đã nộp".`);
      else toast.success(submittedMsg ? `${submittedMsg} Đã chốt bộ hồ sơ.` : "Đã chốt bộ hồ sơ.");
    } catch (e) {
      toast.error(getErrorMessage(e, `${submittedMsg ? "Đã nộp nhưng chưa" : "Chưa"} chốt được bộ hồ sơ — bấm "Chốt bộ hồ sơ" để thử lại.`));
    } finally {
      setArchiving(null);
    }
  };
  /** mã đã tự chốt trong lần mở trang này — lỗi thì không tự thử lại liên tục (còn nút "Chốt bộ hồ sơ") */
  const autoTried = useRef<Set<string>>(new Set());
  // tự chốt: ngay sau khi ký nộp, và mỗi khi trưởng khoa mở lại hồ sơ đã nộp còn tài liệu chưa chốt
  // (lần trước lỗi / đóng trang giữa chừng). Chờ đủ dữ liệu: danh sách người, mẫu bổ sung.
  useEffect(() => {
    if (saving || !isDossierFinal || !dossier?.id || archiving || !(isUnitHead || autoArchive.current)) return;
    if (!leaderComments || !supplementsFetched) return;
    const fresh = archiveTargets().map((d) => d.archiveKey!).filter((k) => !autoTried.current.has(k));
    if (!fresh.length) {
      if (autoArchive.current) { autoArchive.current = false; void archiveAll(); } // không còn gì để chốt: vẫn báo nộp thành công
      return;
    }
    autoArchive.current = false;
    fresh.forEach((k) => autoTried.current.add(k));
    void archiveAll();
  }, [loadedTick, leaderComments, supplementsFetched, dossier?.id, dossier?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  // đang nộp / đang chốt: nhắc trước khi đóng trang (chỉ vài giây)
  useEffect(() => {
    if (!saving && !archiving) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving, archiving]);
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
      missing={archiveTargets().length} archiving={archiving} failures={snapFailures}
      onArchive={isUnitHead || isTchcUser ? () => void archiveAll() : undefined} />
  );

  // Hội đồng trường xem hồ sơ đã nộp: CSTĐCS đề nghị vượt trần (lý do lưu trong ghi chú đề cử) + giải trình của khoa
  const OVER_PREFIX = "Vượt trần 15% — ";
  const overNominees = (dossier?.nominations ?? []).filter((n) => n.awardTitle === "TITLE_CSTDCS" && n.isRecommended && n.note?.startsWith(OVER_PREFIX));
  const overCeilingCard = dossier?.isCeilingExceeded ? (
    <Card className="border-amber-200">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />CSTĐCS đề nghị vượt trần
          <span className="font-normal text-slate-600">· chỉ tiêu {dossier.cstdcsQuota}, đề nghị {dossier.cstdcsNominatedCount ?? "—"}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {overNominees.length > 0 && (
          <ul className="space-y-2">
            {overNominees.map((n) => (
              <li key={n.id ?? n.userId} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="font-medium text-slate-900">{n.userFullName}</p>
                <p className="text-slate-700">Lý do: {n.note!.slice(OVER_PREFIX.length) || "—"}</p>
              </li>
            ))}
          </ul>
        )}
        <div>
          <p className="font-medium text-slate-900">Giải trình của khoa</p>
          <p className="whitespace-pre-line text-slate-700">{dossier.exceptionExplanationText?.trim() || "Khoa chưa nhập giải trình."}</p>
        </div>
      </CardContent>
    </Card>
  ) : null;

  const explanationOk = !isCeilingExceeded || (hasExceptionExplanation && !!exceptionExplanationText.trim());
  // cùng điều kiện với handleSubmit — hiện trước để người dùng biết còn thiếu gì
  const readiness: { label: string; ok: boolean; wait?: boolean; href: string }[] = [
    { label: commentsLeft.length ? `Nhận xét các cá nhân (còn ${commentsLeft.length}: ${commentsLeft.map((r) => r.fullName).join(", ")})` : "Nhận xét các cá nhân",
      ok: commentsDone, href: "#don-vi-nhan-xet" },
    { label: "Đánh giá đơn vị (Mẫu 07) đã lưu", ok: unitDone, href: "#unit-steps" },
    ...(isCeilingExceeded ? [{ label: "Giải trình vượt chỉ tiêu CSTĐCS", ok: explanationOk, href: "#khoi-danh-sach" }] : []),
    { label: "Tờ trình (Mẫu 1)", ok: m1Issues.length === 0, href: "#don-vi-to-trinh" },
    ...(unitTitleProposed !== "NONE" ? [{ label: "Báo cáo thành tích tập thể (Mẫu 4/5)", ok: mCIssues.length === 0, href: "#don-vi-danh-hieu" }] : []),
  ];
  const missingCount = readiness.filter((r) => !r.ok).length;
  const recPages = Math.max(1, Math.ceil(recommendedPeople.length / 10));
  const recSafePage = Math.min(recPage, recPages - 1);
  const unitTasks: (DossierTask & { tab: string })[] = [
    { key: "hop", label: "Bình xét cá nhân (bỏ phiếu online)", level: "required", tab: "meeting_individual", href: "#unit-steps", done: isStep1Completed },
    // bước tập thể: chỉ tích khi đã LƯU lên hệ thống (không tính lựa chọn chưa lưu / giá trị hệ thống tự điền)
    { key: "nhan-xet", label: "Nhận xét các cá nhân", level: "required", tab: "collective", href: "#don-vi-nhan-xet", done: isDossierFinal || commentsDone },
    { key: "mau07", label: "Tự đánh giá đơn vị (Mẫu 07)", level: "required", tab: "collective", href: "#don-vi-mau07",
      done: isDossierFinal || (meetingDone && !!unitEval?.criteriaScoresJson && mau07Ok(parseMau07(unitEval.criteriaScoresJson))) },
    { key: "xep-loai", label: "Đề xuất xếp loại chất lượng đơn vị", level: "required", tab: "collective", href: "#don-vi-xep-loai", done: isDossierFinal || (meetingDone && unitSaved && !!unitEval?.proposedRating) },
    { key: "danh-hieu", label: "Đề xuất danh hiệu tập thể", level: "optional", tab: "collective", href: "#don-vi-danh-hieu",
      done: meetingDone && !!dossier?.unitTitleProposed && dossier.unitTitleProposed !== "NONE" },
    { key: "nop", label: NO_SCHOOL ? "Ký và nộp lên Trường (tờ trình, ký)" : "Ký duyệt và nộp cấp Trường", level: "required", tab: "proposal", href: "#don-vi-to-trinh", done: isDossierFinal },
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
        return { label: "Trường đã duyệt", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
      case "APPROVED":
        return { label: "Đã duyệt", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
      case "RETURNED":
        return { label: NO_SCHOOL ? "Trường từ chối" : "Trả lại", className: "border-red-200 bg-red-50 text-red-600" };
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
          <>{overCeilingCard}{packageCard}</>
        ) : (
          <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">Đơn vị chưa có hồ sơ đã nộp trong đợt này.</p>
        )}
        <DocumentPreviewDialog doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      </div>
    );
  }

  // chưa tới giai đoạn Bình xét: không thao tác được — chỉ báo ngày mở (qua rồi vẫn vào xem lại)
  if (selectedPeriod && !stageReached(selectedPeriod, "STAGE_2_UNIT_MEETING")) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 pb-16">
        <PageHeader title="Đánh giá & bình xét cấp đơn vị" breadcrumbs={[{ label: "Đánh giá & thi đua", href: "/evaluation/dashboard" }, { label: "Bình xét đơn vị" }]} />
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-800">
          Chưa tới giai đoạn Bình xét{stageOpensOn(selectedPeriod, "STAGE_2_UNIT_MEETING") ? ` — mở sau ngày ${stageOpensOn(selectedPeriod, "STAGE_2_UNIT_MEETING")} (chốt danh sách bình xét)` : ""}.
        </p>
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
          <IndividualReviewPanel
            periodId={selectedPeriodId}
            departmentId={selectedDeptId}
            evaluations={staffEvaluations}
            // bình xét online: chỉ Trưởng đơn vị đặt lịch, xếp loại lại, chọn khi bằng phiếu
            readOnly={isReadOnly || !(user?.roles ?? []).some((r) => r.name === "QUAN_TRI_VIEN_KHOA")}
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
          <div id="don-vi-nhan-xet" className="scroll-mt-24" />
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
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 font-semibold text-slate-900">
                      <span>Tiêu chí I — Tiêu chí chung</span><span className="tabular-nums">{t.totalI ?? "—"} / 100</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 font-semibold text-slate-900">
                      <span>Tiêu chí II — Kết quả và thực hiện nhiệm vụ</span><span className="tabular-nums">{t.totalII ?? "—"} / 100</span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-slate-800">
                      <span>II.1 Kết quả đánh giá VC, NLĐ (hệ thống tính)</span>
                      <span className="tabular-nums">{precheck?.criteriaII1Score ?? "—"} / 60</span>
                    </div>
                    <p className="mt-1 text-slate-600">
                      {precheck?.criteriaII1Level
                        ? `Mức ${precheck.criteriaII1Level}: ${MAU07_II1.find((l) => l.level === precheck.criteriaII1Level)?.text}. `
                        : "Chưa xác định mức. "}
                      {precheck?.criteriaII1Reason}
                    </p>
                  </div>
                  {m07Query.isPending ? <p className="text-xs text-slate-500">Đang tải Mẫu 07…</p> : m07Fields.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">Mẫu 07 của đợt không có ô cần nhập — hệ thống tự điền khi xuất.</p>
                  ) : (
                    <MarkerTemplateForm sectioned key={`m07-${loadedTick}-${m07Fields.map((f) => f.field.name).join(",")}`} fields={m07Fields.map((f) => f.field)}
                      initialValues={m07Values(mau07) as never} readOnly={isReadOnly} onChange={(v) => applyM07(v as Record<string, unknown>)}
                      onSubmit={async () => { toast.success("Phiếu Mẫu 07 hợp lệ."); }} submitLabel="Kiểm tra Mẫu 07" />
                  )}
                  {!mau07Ok(mau07) && (
                    <p className="text-xs text-amber-700">Còn ô bắt buộc của Mẫu 07 chưa điền hoặc chưa hợp lệ.</p>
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
                  Trưởng đơn vị: <strong>{meetingChairman || "—"}</strong> · Đã bỏ phiếu (vòng 1):{" "}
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
                  {(collectiveCode === "MAU_5_TAP_THE_LDXS" ? m5Query : m4Query).isPending ? <p className="text-xs text-slate-500">Đang tải mẫu…</p>
                    : mCFields.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">Mẫu báo cáo tập thể của đợt không có ô cần nhập — hệ thống tự điền khi xuất.</p>
                    ) : (
                      <MarkerTemplateForm sectioned key={`mc-${collectiveCode}-${loadedTick}-${mCFields.map((f) => f.field.name).join(",")}`} fields={mCFields.map((f) => f.field)}
                        initialValues={mCValues as never} readOnly={isReadOnly} onChange={(v) => applyMC(v as Record<string, unknown>)}
                        onSubmit={async () => { toast.success("Báo cáo thành tích tập thể hợp lệ."); }} submitLabel="Kiểm tra báo cáo" />
                    )}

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
                  <p className="text-slate-600">Khi bấm <strong>{NO_SCHOOL ? "Ký & nộp lên Trường" : "Ký duyệt & nộp"}</strong>, chọn chữ ký trong Profile hoặc ký mới — chữ ký được chèn vào mọi mẫu của bộ hồ sơ đơn vị.</p>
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
                <span>{"Đã ký và nộp hồ sơ lên Trường"}{dossier?.submittedAt ? ` lúc ${new Date(dossier.submittedAt).toLocaleString("vi-VN")}` : ""}. {"Hết hạn nộp hồ sơ đơn vị thì sang giai đoạn Công bố: Hội đồng trường bỏ phiếu duyệt; kết quả ghi Lịch sử thi đua, xem ở trang Tổng quan."}</span>
              </p>
              <Button type="button" size="sm" variant="outline" className="shrink-0 bg-white" onClick={() => navigate("/evaluation/dashboard")}>
                Xem Tổng quan<ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Card className={cn("shadow-xs", missingCount ? "border-slate-200" : "border-emerald-200 bg-emerald-50/40")}>
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-primary">{"Sẵn sàng nộp lên Trường?"}</h3>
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
                  {NO_SCHOOL ? "Kiểm tra danh sách đề xuất trước khi ký và hoàn tất — hồ sơ cá nhân thành Đơn vị đã duyệt." : "Kiểm tra danh sách đề xuất trước khi ký duyệt và nộp lên Hội đồng Trường."}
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
              Tờ trình mở sau khi <strong>xong đánh giá tập thể</strong> (mức xếp loại đơn vị + đủ Mẫu 07)
              và <strong>có nhận xét của lãnh đạo cho tất cả mọi người</strong> (tab Đánh giá tập thể).
            </p>
          )}
          <fieldset disabled={!(unitDone && commentsDone)} className="space-y-6 disabled:opacity-60">
          {/* ② Tờ trình */}
          <SubmitBlock id="don-vi-to-trinh" n={2} title="Tờ trình"
            status={m1Issues.length === 0 ? "ok" : "warn"}
            statusText={m1Issues.length === 0 ? (proposalNumber.trim() ? `Số ${proposalNumber}` : "Đủ") : "Còn ô chưa điền"}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                {m1Query.isPending ? <p className="text-xs text-slate-500">Đang tải tờ trình…</p> : m1Fields.length === 0 ? (
                  <p className="text-xs text-slate-500">Tờ trình của đợt không có ô cần nhập — hệ thống tự điền khi xuất.</p>
                ) : (
                  <MarkerTemplateForm sectioned key={`m1-${loadedTick}-${m1Fields.map((f) => f.field.name).join(",")}`} fields={m1Fields.map((f) => f.field)}
                    initialValues={m1Values as never} readOnly={isReadOnly} onChange={(v) => applyM1(v as Record<string, unknown>)}
                    onSubmit={async () => { toast.success("Tờ trình hợp lệ."); }} submitLabel="Kiểm tra tờ trình" />
                )}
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

          {/* ③ Xem trước hồ sơ */}
          <SubmitBlock id="khoi-xem-truoc" n={3} title="Xem trước hồ sơ nộp Trường" status="info"
            statusText={isDossierFinal ? "Đã nộp" : "Hệ thống tự điền và ký khi nộp"}>
            <p className="text-xs text-slate-600">
              Xem ngay trên trình duyệt hoặc tải về. Khi bấm <strong>{NO_SCHOOL ? "Ký & nộp lên Trường" : "Ký duyệt & nộp"}</strong>, hệ thống tự điền chữ ký và đính kèm các file này — không cần in, ký tay hay scan.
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
              {(
                <Button type="button" onClick={() => void handleSubmit()} disabled={saving || isReadOnly || missingCount > 0}
                  title={missingCount ? "Còn thiếu mục trong \"Sẵn sàng nộp\"" : undefined} className="bg-[#21409A] text-white hover:bg-[#1b347d]">
                  <Send className="h-4 w-4" />{NO_SCHOOL ? "Ký & nộp lên Trường" : "Ký duyệt & nộp"}
                </Button>
              )}
            </div>
          </div>
          {dossier?.id && selectedPeriodId && (
            <SupplementForms periodId={selectedPeriodId} ownerType="UNIT" ownerId={dossier.id} readOnly={isDossierFinal || isReadOnly} />
          )}
          <DocumentPreviewDialog doc={previewDoc} onClose={() => setPreviewDoc(null)} />
          <SignatureCaptureModal open={signing} onOpenChange={setSigning} onConfirm={(sig) => { setSigning(false); void handleSubmit(sig); }}
            title={NO_SCHOOL ? "Ký & hoàn tất hồ sơ đơn vị" : "Ký duyệt & nộp hồ sơ"} description="Chọn chữ ký trong Profile hoặc ký mới — chữ ký được chèn vào Mẫu 1, 3, 4/5, 7, phần nhận xét Mẫu 01/02 và Mẫu 6." />
          {submitting && <SubmitOverlay total={submitting.total} />}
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

/** Chữ ký vừa chọn khi Ký & nộp — dữ liệu chốt dựng trước khi server lưu chữ ký vào hồ sơ. */
type SubmitSign = { signature: string; name: string; day: string };

type PackageDoc = { form: string; title: string; kind: PreviewDoc["kind"]; fileName: string; make: () => Promise<Blob> };

/** Lớp chờ toàn màn hình khi Ký & nộp (nộp + chốt bộ hồ sơ là một request: không có tiến độ thật, hiện số giây đã chạy). */
function SubmitOverlay({ total }: { total: number }) {
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(started);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const seconds = Math.max(0, Math.floor((now - started) / 1000));
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 px-4" role="dialog" aria-modal="true" aria-labelledby="submit-overlay-title">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-xl" role="status" aria-live="polite">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#21409A]" aria-hidden />
        <p id="submit-overlay-title" className="mt-4 text-base font-semibold text-slate-900">Đang nộp và chốt bộ hồ sơ</p>
        <p className="mt-1 text-sm text-slate-600">{total} tài liệu · đã chạy {seconds} giây</p>
        <p className="mt-3 text-xs text-slate-500">Vui lòng không đóng hoặc tải lại trang. Khoa lớn có thể mất vài chục giây.</p>
      </div>
    </div>
  );
}

/** Hồ sơ đơn vị đã nộp — trưởng đơn vị xem / tải từng file hoặc cả gói để nộp thủ công. */
function UnitPackageCard({ unitDocs, rows, busy, onDoc, onZip, missing, archiving, failures, onArchive }: {
  unitDocs: PackageDoc[]; rows: { name: string; docs: PackageDoc[] }[]; busy: string | null;
  onDoc: (d: PackageDoc, mode: "view" | "download") => void; onZip: () => void;
  /** Số file chưa lưu thành bộ hồ sơ; failures: tài liệu không chốt được (lý do + người xử lý); onArchive: Trưởng khoa, TC-HC. */
  missing: number; archiving: { done: number; total: number } | null; failures: SnapshotFailure[]; onArchive?: () => void;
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
          <p className="rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-800" role="status">Đang chốt bộ hồ sơ ({archiving.done}/{archiving.total} tài liệu)… Vui lòng chờ vài giây, đừng đóng trang.</p>
        ) : missing > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <span>Còn {missing} tài liệu chưa chốt vào bộ hồ sơ — các tài liệu này đang tạo từ dữ liệu và mẫu hiện tại.</span>
            {onArchive && <Button type="button" size="sm" variant="outline" onClick={onArchive}>Chốt bộ hồ sơ</Button>}
          </div>
        )}
        {!archiving && failures.length > 0 && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            <p className="font-semibold">{failures.length} tài liệu chưa chốt được — xử lý nguyên nhân rồi bấm "Chốt bộ hồ sơ":</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {failures.map((f) => <li key={f.archiveKey}><span className="font-medium">{f.document}:</span> {f.message}</li>)}
            </ul>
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
