import { downloadStoredFile, exportMau0102, exportMau06, part4From, type DossierForExport } from "@/features/evaluation/exportDossier";
import { SupplementForms } from "@/features/evaluation/SupplementForms";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { markerFormSchema } from "@/features/formTemplates/markerFormValidation";
import { formTemplateApi } from "@/features/evaluation/formTemplates";
import { PageLoading } from "@/components/common/PageLoading";
import { historyApi, toDossierTables } from "@/features/evaluation/history";
import { MonthlyRatingGrid } from "@/features/evaluation/components/MonthlyRatingGrid";
import { EligibilityChecklist } from "@/features/evaluation/components/EligibilityChecklist";
import { DossierStatusCard } from "@/features/evaluation/components/DossierStatusCard";
import { DossierTaskList, type DossierTask } from "@/features/evaluation/components/DossierTaskList";
import { buildEligibilityChecklist } from "@/features/evaluation/eligibilityChecklist";
import { BELOW_A } from "@/features/evaluation/grades";
import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Save,
  Send,
  CheckCircle2,
  Award,
  AlertTriangle,
  Download,
  ArrowRight,
  ClipboardList,
  FlaskConical,
  Pen,
  FileDown,
  Unlock,
  Users,
} from "lucide-react";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import type { MyJourney } from "@/features/evaluation/dossierSteps";
import { useEvaluationDevTools } from "@/features/evaluation/useEvaluationDevTools";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { DOSSIER_MESSAGES } from "@/constants/messages-dossier";
import { cn, getErrorMessage, scrollPageToTop } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { evaluationApi } from "@/features/evaluation/api";
import type {
  PeriodResponseDto,
  PersonalEvaluationResponseDto,
  PersonalEvaluationRequestDto,
  AnnualEvaluationRating,
  EvaluationFormType,
} from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export interface InitiativeRecord {
  name: string;
  year: string;
  coauthor?: boolean;
  summary: string;
  scope: string;
  decision: string;
}

export interface HistoryRecord {
  year: string;
  content: string;
  decision: string;
}


export interface CstdcsReportState {
  /** "YYYY-MM-DD" (ô chọn ngày). */
  birthDate?: string;
  gender?: string;
  /** "Kinh" | "Khác". */
  ethnicity?: string;
  religion?: string;
  homeTown?: string;
  residence?: string;
  educationLevel?: string;
  degree?: string;
  position?: string;
  duties: string;
  results: string;
  /** Cũ (trước 2026-11-21): một sáng kiến — được chuyển sang `initiatives` khi tải hồ sơ. */
  initiativeName?: string;
  decisionNumber?: string;
  initiativeSummary?: string;
  /** Sáng kiến trình bày trong mục II.2 Mẫu 6 (nếu có): tên, năm, nội dung / hiệu quả, phạm vi ảnh hưởng, QĐ công nhận. */
  initiatives: InitiativeRecord[];
  ratingsHistory: HistoryRecord[];
  titlesHistory: HistoryRecord[];
  awardsHistory: HistoryRecord[];
  /** Biến mới của mẫu Mẫu 6 của đợt (ngoài các ô lý lịch / thành tích cố định). */
  extraValues?: Record<string, unknown>;
}

const initialCstdcsReport: CstdcsReportState = {
  birthDate: "",
  gender: "",
  ethnicity: "",
  religion: "",
  homeTown: "",
  residence: "",
  educationLevel: "",
  degree: "",
  position: "",
  duties: "",
  results: "",
  initiatives: [],
  ratingsHistory: [],
  titlesHistory: [],
  awardsHistory: [],
};

/** Có sáng kiến được Hội đồng sáng kiến Nhà trường công nhận (backend tra module Sáng kiến, trả trong metrics thẩm định). */
const hasApprovedInnovation = (d?: PersonalEvaluationResponseDto | null) => Boolean(d?.cstdcsResult?.metrics?.hasApprovedInnovation);

export default function PersonalEvaluationDossierPage() {
  const navigate = useNavigate();
  const [confirm, confirmDialog] = useConfirmDialog();
  const [searchParams] = useSearchParams();
  const queryPeriodId = searchParams.get("periodId");

  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [dossier, setDossier] = useState<PersonalEvaluationResponseDto | null>(null);
  const [journey, setJourney] = useState<MyJourney | null>(null);
  /** PHASE-15: quyết định đã ký của đợt — điền mục IV khi tải Mẫu 01/02. */
  const [decision, setDecision] = useState<import("@/features/evaluation/api").SchoolDecision | null>(null);
  // Lý do không có hồ sơ (đợt chưa mở / đã đóng, tài khoản không thuộc diện đánh giá...) — hiện thay cho form
  const [loadError, setLoadError] = useState<string>("");
  const devTools = useEvaluationDevTools();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form states - Section II
  /** "" = chưa chọn: người kê khai tự chọn Mẫu 01 (viên chức) / Mẫu 02 (người lao động). */
  const [formType, setFormType] = useState<EvaluationFormType | "">("");
  // "Thông tin bổ sung": ô nhập tự sinh từ biến của mẫu Mẫu 01 / 02 của đợt mà hệ thống không có dữ liệu (deploy_v6)
  const [extraValues, setExtraValues] = useState<Record<string, unknown>>({});
  // Quê quán: 34 tỉnh / thành mới (sau sáp nhập 2025) từ API công khai; lỗi mạng thì cho gõ tay
  const provinces = useQuery({
    queryKey: ["vn-provinces-v2"],
    queryFn: async () => {
      const res = await fetch("https://provinces.open-api.vn/api/v2/p/");
      if (!res.ok) throw new Error(String(res.status));
      return ((await res.json()) as { name: string }[]).map((p) => ({ value: p.name, label: p.name }));
    },
    staleTime: Infinity,
    retry: 1,
  });
  const [selfRating, setSelfRating] = useState<AnnualEvaluationRating>("HOAN_THANH_TOT_NHIEM_VU");
  const [registeredTitles, setRegisteredTitles] = useState<string[]>([]);
  const [strengths, setStrengths] = useState<string>("");
  const [weaknesses, setWeaknesses] = useState<string>("");
  const [remedies, setRemedies] = useState<string>("");

  // Form states - Section I (Tiêu chuẩn quy định tại Nghị định 90/2020/NĐ-CP & Mẫu 01/02)
  /** "Chức vụ, chức danh" (Mẫu 01) / "Chức danh nghề nghiệp" (Mẫu 02) — người kê khai tự ghi, không điền cứng. */
  const [position, setPosition] = useState<string>("");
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
  /** Nội dung form đã lưu lên server gần nhất (null: vừa tải hồ sơ) — chỉ tự lưu nền khi có thay đổi. */
  const lastServerFormRef = useRef<string | null>(null);

  // the three CSTĐCS history tables mirror "Lịch sử thi đua" (/evaluation/my-history) while the dossier is editable
  useEffect(() => {
    if (!dossier || (dossier.status !== "DRAFT" && dossier.status !== "RETURNED")) return;
    let cancelled = false;
    historyApi.mine().then((items) => {
      if (!cancelled) setCstdcsReport((prev) => ({ ...prev, ...toDossierTables(items, dossier.academicYear) }));
    }).catch(() => { /* keep what the dossier already holds */ });
    return () => { cancelled = true; };
  }, [dossier?.id, dossier?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        // Mở từ trang "Hồ sơ đã nộp": đúng đợt được chọn (kể cả đợt đã đóng)
        const asked = queryPeriodId ? (data || []).find((p) => p.id === queryPeriodId) : undefined;
        if (asked) {
          setPeriods([asked]);
          setSelectedPeriodId(asked.id);
          return;
        }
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
    lastServerFormRef.current = null;
    if (!periodId) return;
    setLoading(true);
    try {
      // Hồ sơ đã kèm kết quả thẩm định (ldttResult, cstdcsResult, lưới 12 tháng) nên không gọi thêm API điều kiện.
      const [dossierRes, journeyRes] = await Promise.allSettled([evaluationApi.getMyEvaluation(periodId), evaluationApi.getMyJourney(periodId)]);
      setJourney(journeyRes.status === "fulfilled" ? journeyRes.value : null);

      if (dossierRes.status === "fulfilled") {
        const data = dossierRes.value;
        setDossier(data);
        setLoadError("");
        const rawForm = data.formType;
        setFormType(!rawForm ? "" : rawForm === "MAU_02_NGUOI_LAO_DONG" || rawForm === "MAU_06_NGUOI_LAO_DONG"
          ? "MAU_02_NGUOI_LAO_DONG" : "MAU_01_VIEN_CHUC");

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
            if (initialRating === "HOAN_THANH_TOT_NHIEM_VU" && !hasApprovedInnovation(data)) {
              initialTitles = data.registeredTitles.filter((t) => !t.includes("CSTDCS") && !t.includes("CSTĐCS"));
              if (initialTitles.length === 0 && data.registeredTitles.length > 0) {
                initialTitles = ["TITLE_LDTT_CN"];
              }
            } else {
              initialTitles = data.registeredTitles;
            }
          }
          // Chưa đăng ký thì để trống: cán bộ tự chọn danh hiệu, không chọn sẵn LĐTT.
        }
        setRegisteredTitles(initialTitles);
        setStrengths(data.strengths || "");
        setWeaknesses(data.weaknesses || "");
        setRemedies(data.remedies || "");

        if (data.criteriaScoresJson) {
          try {
            const parsed = typeof data.criteriaScoresJson === "string" ? JSON.parse(data.criteriaScoresJson) : data.criteriaScoresJson;
            setPosition(parsed.position || "");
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
        setExtraValues((data.extraValues as Record<string, unknown> | null) ?? {});
        if (data.cstdcsReportJson) {
          try {
            const parsed = typeof data.cstdcsReportJson === "string" ? JSON.parse(data.cstdcsReportJson) : data.cstdcsReportJson;
            setCstdcsReport((prev) => ({ ...prev, ...parsed }));
          } catch (e) {
            console.warn("Lỗi parse cstdcsReportJson:", e);
          }
        }

        // Restore local draft if exists, not yet submitted and still editable (quá hạn thì hiển thị đúng dữ liệu đã lưu trên server)
        if ((data.status === "DRAFT" || data.status === "RETURNED") && data.editable !== false) {
          const localDraftKey = `eval_draft_${periodId}_${data.userId || "me"}`;
          const localRaw = localStorage.getItem(localDraftKey);
          if (localRaw) {
            try {
              const localData = JSON.parse(localRaw);
              // Bản trên máy mới hơn bản đã lưu trên server (sửa xong rồi rời trang trước khi lưu) thì dùng bản trên máy.
              const localNewer = localData?.savedAt && (!data.updatedAt || new Date(localData.savedAt) > new Date(data.updatedAt));
              if (localData && localNewer) {
                if (localData.strengths != null) setStrengths(localData.strengths);
                if (localData.weaknesses != null) setWeaknesses(localData.weaknesses);
                if (localData.remedies != null) setRemedies(localData.remedies);
                if (localData.selfRating) setSelfRating(localData.selfRating);
                if (localData.registeredTitles) setRegisteredTitles(localData.registeredTitles);
                if (localData.position != null) setPosition(localData.position);
                if (localData.politicalIdeology != null) setPoliticalIdeology(localData.politicalIdeology);
                if (localData.ethicsLifestyle != null) setEthicsLifestyle(localData.ethicsLifestyle);
                if (localData.workStyle != null) setWorkStyle(localData.workStyle);
                if (localData.disciplineSense != null) setDisciplineSense(localData.disciplineSense);
                if (localData.taskPerformance != null) setTaskPerformance(localData.taskPerformance);
                if (localData.serviceAttitude != null) setServiceAttitude(localData.serviceAttitude);
                if (localData.unitOperationResult != null) setUnitOperationResult(localData.unitOperationResult);
                if (localData.leadershipCapacity != null) setLeadershipCapacity(localData.leadershipCapacity);
                if (localData.solidarityCapacity != null) setSolidarityCapacity(localData.solidarityCapacity);
                if (localData.cstdcsReport) setCstdcsReport((prev) => ({ ...prev, ...localData.cstdcsReport }));
              }
            } catch (err) {
              console.warn("Lỗi đọc local draft:", err);
            }
          }
        }
        // Mẫu 6: sáng kiến LUÔN lấy từ hệ thống Sáng kiến — được công nhận trong năm học, kể cả đồng tác giả (không tự nhập)
        const innovations = data.approvedInnovations ?? [];
        setCstdcsReport((prev) => ({ ...prev, initiativeName: undefined, decisionNumber: undefined, initiativeSummary: undefined,
          initiatives: innovations.map((i) => ({ name: i.name, year: i.academicYear, coauthor: !i.mainAuthor, summary: "", scope: "", decision: "" })) }));
      } else {
        // Không giữ hồ sơ của đợt đang xem trước đó
        setDossier(null);
        setLoadError(getErrorMessage(dossierRes.reason, DOSSIER_MESSAGES.loadDossierFailed));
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
  useEffect(() => {
    if (!selectedPeriodId) return;
    evaluationApi.getDecision(selectedPeriodId).then(setDecision).catch(() => setDecision(null));
  }, [selectedPeriodId]);
  const isPeriodClosed = selectedPeriod?.status === "CLOSED";

  // Khóa theo mốc hạn do backend tính (cờ editable): nháp sửa đến hạn cá nhân, hồ sơ bị trả về sửa đến hạn duyệt.
  // Không tự so giờ máy người dùng để tránh lệch giờ với server.
  const isLockedByDeadline =
    !!dossier && (dossier.status === "DRAFT" || dossier.status === "RETURNED") && dossier.editable === false;

  // Form is editable as long as it is a DRAFT or RETURNED, still within its deadline, and period is not CLOSED.
  // Chưa đủ 12 tháng điểm vẫn được kê khai bản tự kiểm điểm (NĐ 90); điều kiện danh hiệu do engine CV 882 quyết định.
  const extraCode = formType === "MAU_02_NGUOI_LAO_DONG" ? "MAU_02" : "MAU_01";
  const extraFieldsQuery = useQuery({
    queryKey: ["ees-input-fields", extraCode, selectedPeriodId],
    queryFn: () => formTemplateApi.inputFields(extraCode, selectedPeriodId || undefined),
    enabled: !!formType && !!selectedPeriodId,
    staleTime: 5 * 60_000,
  });
  const extraFields = formType ? extraFieldsQuery.data ?? [] : [];
  // Phương án A — form sinh theo mẫu của đợt: thứ tự, nhãn, ô bắt buộc theo mẫu; ô có ý nghĩa nghiệp vụ (bind) ghi vào đúng
  // trường hệ thống (các bước sau đọc như cũ), biến mới vào "Thông tin bổ sung". Chưa có mẫu V3 → form cố định như trước.
  const formFieldsQuery = useQuery({
    queryKey: ["ees-form-fields", extraCode, selectedPeriodId],
    queryFn: () => formTemplateApi.formFields(extraCode, selectedPeriodId || undefined),
    enabled: !!formType && !!selectedPeriodId,
    staleTime: 5 * 60_000,
  });
  // Mẫu 6 cũng sinh theo mẫu của đợt: ô lý lịch / thành tích (bind) hiện khi có trong mẫu, biến mới → extraValues của báo cáo
  const m6FieldsQuery = useQuery({
    queryKey: ["ees-form-fields", "MAU_06_CSTDCS", selectedPeriodId],
    queryFn: () => formTemplateApi.formFields("MAU_06_CSTDCS", selectedPeriodId || undefined),
    enabled: !!formType && !!selectedPeriodId,
    staleTime: 5 * 60_000,
  });
  const m6Fields = m6FieldsQuery.data ?? [];
  const m6Dynamic = m6Fields.some((x) => x.bind);
  /** Ô cố định của Mẫu 6 có trong mẫu của đợt không (Tôn giáo đi cùng ô "Dân tộc, tôn giáo"). */
  const m6Asks = (key: string) => !m6Dynamic || m6Fields.some((x) => x.bind === (key === "religion" ? "ethnicity" : key));
  const m6Extra = m6Fields.filter((x) => !x.bind).map((x) => x.field);
  // nhãn nguồn form: theo mẫu đợt đã ghim (tên + phiên bản) / mẫu gắn chung / form cố định
  const pinsQuery = useQuery({
    queryKey: ["ees-period-templates", selectedPeriodId],
    queryFn: () => formTemplateApi.periodTemplates(selectedPeriodId),
    enabled: !!formType && !!selectedPeriodId,
    staleTime: 5 * 60_000,
  });
  const formSource = (code: string, dynamic: boolean) => {
    if (!dynamic) return "Form cố định (mẫu của đợt chưa có ô nhập)";
    const pin = (pinsQuery.data ?? []).find((p) => p.code === code);
    return pin ? `Theo mẫu của đợt: ${pin.templateName}${pin.versionNumber ? ` (v${pin.versionNumber})` : ""}` : "Theo mẫu đang dùng chung";
  };
  const managerForm = !!dossier?.isManager && formType === "MAU_01_VIEN_CHUC";
  const MANAGER_BINDS = ["unitOperationResult", "leadershipCapacity", "solidarityCapacity"];
  const dynFields = (formType ? formFieldsQuery.data ?? [] : []).filter((x) => !(x.bind && MANAGER_BINDS.includes(x.bind) && !managerForm));
  const dynamicDeclaration = dynFields.some((x) => x.bind);
  const isReadOnly =
    (dossier ? dossier.status !== "DRAFT" && dossier.status !== "RETURNED" : false) ||
    isPeriodClosed ||
    isLockedByDeadline;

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
          position,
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
    const formKey = JSON.stringify([selfRating, registeredTitles, strengths, weaknesses, remedies, getCriteriaScoresJson(), cstdcsReport]);
    let serverTimer: ReturnType<typeof setTimeout> | undefined;
    if (lastServerFormRef.current === null) {
      lastServerFormRef.current = formKey; // lần chạy đầu sau khi tải hồ sơ: chưa có gì để lưu
    } else if (lastServerFormRef.current !== formKey && dossier) {
      serverTimer = setTimeout(() => {
        lastServerFormRef.current = formKey;
        void handleSaveDraft(true);
      }, 30_000);
    }
    return () => {
      clearTimeout(timer);
      if (serverTimer) clearTimeout(serverTimer);
    };
  }, [
    selectedPeriodId,
    dossier?.userId,
    isReadOnly,
    selfRating,
    registeredTitles,
    strengths,
    weaknesses,
    remedies,
    position,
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
    ? (dossier.emulationIneligibleReason || "Cá nhân chưa đủ điều kiện tiêu chuẩn thi đua (cần ít nhất 11 tháng loại A, không có tháng C/D — CV 882 tr.4).")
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

  // Quyền chọn CSTĐCS (CV 882 tr.5): đạt LĐTT + không tháng nào từ loại B trở xuống
  // + (Hoàn thành xuất sắc nhiệm vụ HOẶC có sáng kiến được Hội đồng sáng kiến Nhà trường công nhận)
  const hasInnovation = hasApprovedInnovation(dossier);
  const eligibilityTitles = buildEligibilityChecklist({
    ldtt: dossier?.ldttResult, cstdcs: dossier?.cstdcsResult, selfRating, hasInnovation,
  });
  const monthsBelowA = (dossier?.monthlyRatings ?? []).filter((m) => m.grade && BELOW_A.includes(m.grade)).length;
  const canSelectCstdcs = !isReadOnly && !isGeneralIneligible && !isRatingBelowGood && monthsBelowA === 0
    && (isRatingExcellent || hasInnovation);
  const cstdcsDisabledReason = isGeneralIneligible
    ? generalIneligibleReason
    : isRatingBelowGood
    ? `Mức tự xếp loại "${selfRating === "HOAN_THANH_NHIEM_VU" ? "Hoàn thành nhiệm vụ" : "Không hoàn thành nhiệm vụ"}" không thuộc diện bình xét Chiến sĩ thi đua cơ sở.`
    : monthsBelowA > 0
    ? `Có ${monthsBelowA} tháng xếp loại dưới A (B, C, D, nghỉ ốm hoặc không xếp loại); CSTĐCS yêu cầu cả năm học không có tháng nào từ loại B trở xuống (CV 882 tr.5).`
    : !isRatingExcellent && !hasInnovation
    ? 'CSTĐCS yêu cầu tự xếp loại "Hoàn thành xuất sắc nhiệm vụ" hoặc có sáng kiến được Hội đồng sáng kiến Nhà trường công nhận (CV 882 tr.5).'
    : "";

  const selectedTitleOption: "NONE" | "TITLE_LDTT_CN" | "TITLE_CSTDCS" =
    registeredTitles.some((t) => t.includes("CSTDCS") || t.includes("CSTĐCS"))
      ? "TITLE_CSTDCS"
      : registeredTitles.some((t) => t.includes("LDTT") || t.includes("LĐTT"))
      ? "TITLE_LDTT_CN"
      : "NONE";

  const filled = (...v: string[]) => v.every((x) => x.trim() !== "");
  /** Các trường bắt buộc còn trống (backend kiểm lại khi nộp). */
  const bindState: Record<string, [string, (v: string) => void]> = {
    position: [position, setPosition], politicalIdeology: [politicalIdeology, setPoliticalIdeology], ethicsLifestyle: [ethicsLifestyle, setEthicsLifestyle],
    workStyle: [workStyle, setWorkStyle], disciplineSense: [disciplineSense, setDisciplineSense], taskPerformance: [taskPerformance, setTaskPerformance],
    serviceAttitude: [serviceAttitude, setServiceAttitude], unitOperationResult: [unitOperationResult, setUnitOperationResult],
    leadershipCapacity: [leadershipCapacity, setLeadershipCapacity], solidarityCapacity: [solidarityCapacity, setSolidarityCapacity],
    strengths: [strengths, setStrengths], weaknesses: [weaknesses, setWeaknesses], remedies: [remedies, setRemedies],
  };
  const dynValues = Object.fromEntries(dynFields.map((x) => [x.field.name, x.bind ? bindState[x.bind]?.[0] ?? "" : extraValues[x.field.name]]));
  const applyDyn = (v: Record<string, unknown>) => {
    const extras = { ...extraValues };
    for (const x of dynFields) {
      const val = v[x.field.name];
      if (x.bind) bindState[x.bind]?.[1](val == null ? "" : String(val));
      else extras[x.field.name] = val;
    }
    setExtraValues(extras);
  };
  const dynCheck = markerFormSchema(dynFields.map((x) => x.field)).safeParse(dynValues);
  // việc mục I / mục II xét riêng: lỗi của ô ưu/khuyết điểm, khắc phục thuộc mục II, còn lại thuộc mục I
  const MUC2_BINDS = ["strengths", "weaknesses", "remedies"];
  const muc2Names = new Set(dynFields.filter((x) => x.bind && MUC2_BINDS.includes(x.bind)).map((x) => x.field.name));
  const dynIssues = dynCheck.success ? [] : dynCheck.error.issues;
  const dynMuc1Ok = !dynIssues.some((i) => !muc2Names.has(String(i.path[0])));
  const dynMuc2Ok = !dynIssues.some((i) => muc2Names.has(String(i.path[0])));
  const declarationMissing = () => {
    if (dynamicDeclaration) return [...(formType ? [] : ["Biểu mẫu (Mẫu 01 / Mẫu 02)"]), ...(dynCheck.success ? [] : dynCheck.error.issues.map((i) => i.message))];
    const fields: [string, string][] = [
      [position, "Chức vụ, chức danh"], [politicalIdeology, "Tư tưởng chính trị"], [ethicsLifestyle, "Phẩm chất đạo đức, lối sống"],
      [workStyle, "Tác phong, lề lối làm việc"], [disciplineSense, "Ý thức tổ chức kỷ luật"], [taskPerformance, "Kết quả thực hiện nhiệm vụ"],
      [serviceAttitude, "Thái độ phục vụ"],
      ...(dossier?.isManager && formType === "MAU_01_VIEN_CHUC" ? [[unitOperationResult, "Kết quả hoạt động của đơn vị"],
        [leadershipCapacity, "Năng lực lãnh đạo, quản lý"], [solidarityCapacity, "Năng lực tập hợp, đoàn kết"]] as [string, string][] : []),
      [strengths, "Ưu điểm"], [weaknesses, "Khuyết điểm"], [remedies, "Hướng khắc phục"],
    ];
    return [...(formType ? [] : ["Biểu mẫu (Mẫu 01 / Mẫu 02)"]), ...fields.filter(([v]) => !v.trim()).map(([, label]) => label)];
  };
  const m6ExtraCheck = markerFormSchema(m6Extra).safeParse(cstdcsReport.extraValues ?? {});
  const mau06Missing = () => [
    ...([
      ["birthDate", "Ngày sinh"], ["gender", "Giới tính"], ["ethnicity", "Dân tộc"], ["religion", "Tôn giáo"], ["homeTown", "Quê quán"],
      ["residence", "Nơi thường trú"], ["position", "Chức vụ (Đảng, chính quyền, đoàn thể)"], ["duties", "Quyền hạn, nhiệm vụ được giao"],
      ["results", "Thành tích đã đạt được của cá nhân"],
    ] as [keyof CstdcsReportState, string][]).filter(([k]) => m6Asks(k) && !String(cstdcsReport[k] ?? "").trim()).map(([, label]) => label),
    ...(m6ExtraCheck.success ? [] : m6ExtraCheck.error.issues.map((i) => i.message)),
  ];
  const m6Left = mau06Missing().length;
  const dossierTasks: DossierTask[] = [
    {
      key: "muc-1", label: "Điền kết quả tự đánh giá (mục I)", level: "required", href: "#muc-1",
      done: dynamicDeclaration ? dynMuc1Ok : filled(politicalIdeology, ethicsLifestyle, workStyle, disciplineSense, taskPerformance, serviceAttitude)
        && (!dossier?.isManager || formType === "MAU_02_NGUOI_LAO_DONG" || filled(unitOperationResult, leadershipCapacity, solidarityCapacity)),
    },
    { key: "muc-2", label: "Viết ưu điểm, khuyết điểm, hướng khắc phục và chọn mức tự xếp loại", level: "required", href: "#muc-2", done: dynamicDeclaration ? dynMuc2Ok : filled(strengths, weaknesses, remedies) },
    { key: "danh-hieu", label: "Chọn danh hiệu muốn đăng ký", level: "optional", href: "#danh-hieu", done: selectedTitleOption !== "NONE" },
    ...(selectedTitleOption === "TITLE_CSTDCS"
      ? [{ key: "mau-06", label: `Điền báo cáo thành tích (Mẫu 06)${m6Left ? ` — còn ${m6Left} ô` : ""}`, level: "required" as const, href: "#mau-06", done: m6Left === 0 }]
      : []),
    { key: "ky", label: "Ký xác nhận", level: "required", href: "#ky-nop", done: !!signatureUrl },
    { key: "nop", label: "Nộp hồ sơ", level: "required", href: "#nop", done: !!dossier && dossier.status !== "DRAFT" && dossier.status !== "RETURNED" },
  ];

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
    } else if (val === "HOAN_THANH_TOT_NHIEM_VU" && !hasInnovation) {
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
    if (isRatingGoodOnly && !hasInnovation) {
      return registeredTitles.filter((t) => !t.includes("CSTDCS") && !t.includes("CSTĐCS"));
    }
    return registeredTitles;
  };

  const getCriteriaScoresJson = () => {
    return JSON.stringify({
      position,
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

  /** silent: tự lưu nền (không thông báo, không khóa nút). */
  const handleSaveDraft = async (silent = false) => {
    if (!selectedPeriodId || isReadOnly) return;
    const finalTitles = getCleanRegisteredTitles();

    if (!silent) setSaving(true);
    try {
      const req: PersonalEvaluationRequestDto = {
        periodId: selectedPeriodId,
        formType: formType || undefined,
        selfRating,
        registeredTitles: finalTitles,
        strengths,
        weaknesses,
        remedies,
        criteriaScoresJson: getCriteriaScoresJson(),
        signatureUrl: signatureUrl || undefined,
        cstdcsReportJson: JSON.stringify(cstdcsReport),
        extraValues,
        isProxy: false,
      };
      const res = await evaluationApi.saveDraft(req);
      setDossier(res);
      if (!silent) toast.success(DOSSIER_MESSAGES.saveDraftSuccess);
    } catch (err: unknown) {
      if (!silent) toast.error(getErrorMessage(err, DOSSIER_MESSAGES.saveDraftFailed));
    } finally {
      if (!silent) setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPeriodId) return;
    const extraCheck = markerFormSchema(extraFields).safeParse(extraValues);
    const missing = [...declarationMissing(), ...(selectedTitleOption === "TITLE_CSTDCS" ? mau06Missing().map((m) => `Mẫu 06: ${m}`) : []),
      ...(extraCheck.success ? [] : extraCheck.error.issues.map((i) => `Thông tin bổ sung: ${i.message}`))];
    if (missing.length > 0) {
      toast.error(`Chưa điền đủ mẫu kê khai. Còn thiếu: ${missing.join(", ")}`);
      return;
    }

    if (isLockedByDeadline) {
      toast.error(dossier?.editLockReason || DOSSIER_MESSAGES.deadlinePassed);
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
        formType: formType || undefined,
        selfRating,
        registeredTitles: finalTitles,
        strengths,
        weaknesses,
        remedies,
        criteriaScoresJson: getCriteriaScoresJson(),
        signatureUrl: signatureUrl || undefined,
        cstdcsReportJson: JSON.stringify(cstdcsReport),
        extraValues,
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
      scrollPageToTop();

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
    setCstdcsReport((prev) => ({
      ...prev,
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
      initiatives: [{ name: "Giải pháp ứng dụng trí tuệ nhân tạo (AI) trong tự động hóa đánh giá và phân loại bài thực hành lập trình tại Trường Đại học Công nghiệp TP.HCM", year: selectedPeriod?.academicYear ?? "", summary: "Sáng kiến ứng dụng LLM và Unit Testing tự động giúp nâng cao 85% hiệu suất chấm bài thực hành lập trình cho hơn 1.200 sinh viên Khoa CNTT, phát hiện gian lận mã nguồn và cung cấp phản hồi học tập tức thì cho người học.", scope: "Khoa Công nghệ Thông tin", decision: "128/QĐ-ĐHCN ngày 15/03/2025 của Hiệu trưởng Trường ĐH Công nghiệp TP.HCM" }],
    }));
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
      const msg = await evaluationApi.seedDeclarations("CNTT,QTKD", selectedPeriodId);
      toast.success(msg, { duration: 15000 });
      await loadDossier(selectedPeriodId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, DOSSIER_MESSAGES.seedDepartmentFailed));
    }
  };

  // the Word forms use the unsaved state of the page, in the same shape as a saved dossier
  const exportSource = () => ({
    ...dossier, academicYear: selectedPeriod?.academicYear, formType: formType || undefined, selfRating: selfRating || undefined, strengths, weaknesses, remedies,
    criteriaScoresJson: getCriteriaScoresJson(), cstdcsReportJson: JSON.stringify(cstdcsReport), extraValues,
    signatureUrl: signatureUrl || dossier?.signatureUrl,
  } as DossierForExport);

  /** Bản đã lưu lúc đơn vị nộp (không đổi khi đổi mẫu); chưa lưu / lỗi tra cứu → undefined, sinh như cũ. */
  const storedKey = async (code: "MAU_0102" | "MAU_06") => !dossier?.id ? undefined
    : (await evaluationApi.getMySubmittedDossiers().catch(() => [])).find((m) => m.evaluationId === dossier.id)?.files?.[code];

  const handleExportFilledDocx = async () => {
    try {
      const key = await storedKey("MAU_0102");
      if (key) await downloadStoredFile(key);
      else await exportMau0102(exportSource(), dossier?.leaderComment ? { leaderComment: dossier.leaderComment } : {}, part4From(dossier ?? {}, decision));
      toast.success(DOSSIER_MESSAGES.exportFormSuccess);
    } catch (err) {
      toast.error(getErrorMessage(err, DOSSIER_MESSAGES.exportFormFailed));
    }
  };

  const handleExportCstdcsDocx = async () => {
    try {
      const key = await storedKey("MAU_06");
      if (key) await downloadStoredFile(key);
      else await exportMau06(exportSource());
      toast.success(DOSSIER_MESSAGES.exportCstdcsSuccess);
    } catch (err) {
      toast.error(getErrorMessage(err, DOSSIER_MESSAGES.exportCstdcsFailed));
    }
  };

  const renderStatusBadge = (status?: string) => {
    switch (status) {
      case "DRAFT":
        return <Badge variant="outline" className="border-slate-200 bg-slate-100 text-sm font-medium text-slate-700">Bản nháp</Badge>;
      case "SUBMITTED":
        return <Badge variant="outline" className="border-amber-200 bg-amber-50 text-sm font-medium text-amber-700">Đã nộp</Badge>;
      case "PARTY_REVIEWED":
        return <Badge variant="outline" className="border-amber-200 bg-amber-50 text-sm font-medium text-amber-700">Chi bộ đã nhận xét</Badge>;
      case "UNIT_APPROVED":
        return <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-sm font-medium text-emerald-700">Đơn vị đã duyệt</Badge>;
      case "UNIT_REVIEWED":
        return <Badge variant="outline" className="border-amber-200 bg-amber-50 text-sm font-medium text-amber-700">Đơn vị đã đánh giá</Badge>;
      case "FINAL_APPROVED":
        return <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-sm font-medium text-emerald-700">Trường đã phê duyệt</Badge>;
      case "RETURNED":
        return <Badge variant="outline" className="border-red-200 bg-red-50 text-sm font-medium text-red-600">Bị trả về</Badge>;
      default:
        return <Badge variant="outline" className="text-sm">{status}</Badge>;

    }
  };

  const renderCstdcsHistoryTable = (label: string, contentHeader: string, rows: HistoryRecord[] | undefined) => (
    <div className="space-y-2">
      <Label className="text-sm font-semibold text-slate-900">{label}</Label>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <Table className="text-sm">
          <TableHeader>
            <TableRow className="bg-slate-50 hover:bg-slate-50">
              <TableHead className="w-12 text-center text-sm">STT</TableHead>
              <TableHead className="w-36 text-sm">Năm học</TableHead>
              <TableHead className="text-sm">{contentHeader}</TableHead>
              <TableHead className="text-sm">Số QĐ, ngày ký</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows && rows.length > 0 ? (
              rows.map((row, idx) => (
                <TableRow key={idx}>
                  <TableCell className="text-center text-slate-500">{idx + 1}</TableCell>
                  <TableCell>{row.year}</TableCell>
                  <TableCell>{row.content}</TableCell>
                  <TableCell className="text-slate-600">{row.decision}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={4} className="py-4 text-center text-sm text-slate-500">Chưa có dữ liệu</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá cá nhân" }, { label: "Kê khai đánh giá" }]}
        title="Kê khai & Tự đánh giá cá nhân"
        badge={
          selectedPeriod ? (
            <>
              <Badge variant="outline" className="border-slate-200 bg-white text-sm font-medium text-slate-700">
                Năm học {selectedPeriod.academicYear}
              </Badge>
              {selectedPeriod.status === "OPEN" ? (
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-sm font-medium text-emerald-700">
                  Đang mở
                </Badge>
              ) : (
                <Badge variant="outline" className="border-slate-200 bg-slate-100 text-sm font-medium text-slate-600">
                  Đã đóng
                </Badge>
              )}
            </>
          ) : (
            <Badge variant="outline" className="border-slate-200 bg-slate-100 text-sm font-medium text-slate-600">
              Chưa có đợt đang mở
            </Badge>
          )
        }
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/evaluation/workflow")}
            className="gap-1.5 border-slate-200 text-sm text-slate-700 shadow-2xs"
          >
            Xem lộ trình
            <ArrowRight className="h-4 w-4" />
          </Button>
        }
      />

      {loading ? (
        <PageLoading text="Đang tải hồ sơ..." />
      ) : !dossier ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
          {loadError || "Không tìm thấy hồ sơ của đợt đánh giá này."}
        </div>
      ) : (
        <div className="space-y-6">
          <DossierStatusCard
            status={dossier.status}
            history={dossier.history}
            journey={journey}
            needsParty={!!dossier.isManager && !!dossier.isPartyMember}
            locked={isReadOnly}
            returnReason={dossier.returnReason}
            personalDeadline={selectedPeriod?.personalDeadline}
            reviewDeadline={dossier.reviewDeadline}
            titles={eligibilityTitles}
            actions={dossier.status !== "DRAFT" && dossier.status !== "RETURNED" && (
              <>
                <Button size="sm" variant="outline" onClick={handleExportFilledDocx} className="gap-1.5 bg-white">
                  <Download className="h-4 w-4" />
                  Tải Mẫu {formType === "MAU_02_NGUOI_LAO_DONG" ? "02" : "01"}
                </Button>
                {registeredTitles.includes("TITLE_CSTDCS") && (
                  <Button size="sm" variant="outline" onClick={handleExportCstdcsDocx} className="gap-1.5 bg-white">
                    <Download className="h-4 w-4" />
                    Tải Mẫu 06
                  </Button>
                )}
              </>
            )}
          />
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <aside className="space-y-4 lg:sticky lg:top-20 lg:order-last">
            <DossierTaskList tasks={dossierTasks} />
          </aside>
          <div className="min-w-0 space-y-6">

          {/* Dev test toolbar — chỉ khi backend bật công cụ thử nghiệm */}
          {devTools && (
          <div className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-slate-500" />
                <h4 className="text-sm font-semibold text-primary">Công cụ kiểm thử</h4>
              </div>

              {dossier.status !== "DRAFT" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleResetMyEvaluationDraft}
                  className="h-8 gap-1.5 self-end border-amber-200 bg-amber-50 text-sm text-amber-700 hover:bg-amber-100 sm:self-auto"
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
                className="h-8 gap-1.5 border-slate-200 bg-white text-sm text-slate-700"
              >
                <ClipboardList className="h-4 w-4" />
                Mẫu Giảng viên
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleFillPartyMemberCstdcsSample}
                className="h-8 gap-1.5 border-slate-200 bg-white text-sm text-slate-700"
              >
                <ClipboardList className="h-4 w-4" />
                Mẫu Đảng viên CSTĐCS
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleFillManagerSample}
                className="h-8 gap-1.5 border-slate-200 bg-white text-sm text-slate-700"
              >
                <ClipboardList className="h-4 w-4" />
                Mẫu Cán bộ quản lý
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleSeedDepartmentData}
                className="h-8 gap-1.5 border-slate-200 bg-white text-sm text-slate-700 sm:ml-auto"
                title="Tạo và nộp hồ sơ kê khai cho viên chức Khoa CNTT và QTKD chưa nộp (người đã nộp giữ nguyên) để kiểm thử các bước sau"
              >
                <Users className="h-4 w-4" />
                Tạo dữ liệu Khoa
              </Button>
            </div>
          </div>
          )}

          {/* Administrative Info Card */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Thông tin hành chính</CardTitle>
                <div>{renderStatusBadge(dossier.status)}</div>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 pt-4 text-sm md:grid-cols-3">
              <div>
                <span className="block text-sm text-slate-500">Họ và tên</span>
                <strong className="font-semibold text-slate-900">{dossier.fullName}</strong>
              </div>
              <div>
                <span className="block text-sm text-slate-500">Mã viên chức</span>
                <strong className="font-mono text-[#21409A]">{dossier.personalId}</strong>
              </div>
              <div>
                <span className="block text-sm text-slate-500">Đơn vị</span>
                <strong className="font-semibold text-slate-900">{dossier.departmentName || "—"}</strong>
              </div>
              <div>
                <span className="block text-sm text-slate-500">Phân loại đối tượng</span>
                <div className="mt-1 flex gap-2">
                  <Badge variant="outline" className="border-slate-200 bg-slate-50 text-sm font-medium text-slate-700">
                    {dossier.isManager ? "Cán bộ quản lý" : "Viên chức thường"}
                  </Badge>
                  <Badge variant="outline" className="border-slate-200 bg-slate-50 text-sm font-medium text-slate-700">
                    {dossier.isPartyMember ? "Đảng viên" : "Chưa vào Đảng"}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="mb-1 block text-sm text-slate-500">Biểu mẫu áp dụng</span>
                {!isReadOnly ? (
                  <>
                  <Select value={formType} onValueChange={(val) => setFormType(val as EvaluationFormType)}>
                    <SelectTrigger aria-invalid={!formType}
                      className={cn("h-8 text-sm font-semibold", !formType && "border-2 border-amber-500 bg-amber-50 ring-2 ring-amber-200")}>
                      <SelectValue placeholder="Chọn biểu mẫu (bắt buộc)" />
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
                  {!formType && (
                    <p role="alert" className="mt-1 text-xs font-medium text-amber-800">
                      Chọn mẫu đúng đối tượng: Viên chức → Mẫu 01; Người lao động (hợp đồng lao động) → Mẫu 02.
                    </p>
                  )}
                  </>
                ) : (
                  <strong className="font-semibold text-slate-900">
                    {!formType ? "Chưa chọn" : formType === "MAU_02_NGUOI_LAO_DONG" || formType === "MAU_06_NGUOI_LAO_DONG"
                      ? "Mẫu 02 (Dành cho Người lao động)"
                      : "Mẫu 01 (Dành cho Viên chức)"}
                  </strong>
                )}
              </div>
              <div>
                <span className="block text-sm text-slate-500">Thời gian nộp</span>
                <span className="text-slate-700">
                  {dossier.submittedAt ? new Date(dossier.submittedAt).toLocaleString("vi-VN") : "Chưa nộp"}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Chưa chọn mẫu → không hiện form nào (tránh form cũ gán cứng) */}
          {formType && (<>
          {dynamicDeclaration && (
            <Card id="muc-1" className="scroll-mt-24 border border-slate-200 shadow-xs">
              <CardHeader className="border-b border-slate-200 pb-3">
                <CardTitle className="text-base font-semibold">I. Nội dung tự đánh giá</CardTitle>
                <p className="text-sm text-slate-500">{formSource(extraCode, true)} · mục có dấu * bắt buộc khi nộp.</p>
              </CardHeader>
              <CardContent className="pt-4">
                <MarkerTemplateForm key={`dyn-${extraCode}-${dossier?.id ?? ""}-${dynFields.map((x) => x.field.name).join(",")}`}
                  fields={dynFields.map((x) => x.field)} initialValues={dynValues as never} readOnly={isReadOnly}
                  onChange={(v) => applyDyn(v as Record<string, unknown>)}
                  onSubmit={async () => { toast.success("Nội dung tự đánh giá hợp lệ."); }} submitLabel="Kiểm tra nội dung" />
              </CardContent>
            </Card>
          )}
          {!dynamicDeclaration && (<>
          {/* SECTION I (Mẫu 01 / Mẫu 02) */}
          <Card id="muc-1" className="scroll-mt-24 border border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="text-base font-semibold">
                I. Kết quả tự đánh giá
              </CardTitle>
              <p className="text-sm text-slate-500">{formSource(extraCode, false)}</p>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div>
                <Label htmlFor="position" className="mb-1 block text-sm font-semibold text-slate-700">
                  {formType === "MAU_02_NGUOI_LAO_DONG" ? "Chức danh nghề nghiệp:" : "Chức vụ, chức danh:"}
                </Label>
                <Input
                  id="position"
                  disabled={isReadOnly}
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder={formType === "MAU_02_NGUOI_LAO_DONG" ? "Ví dụ: Chuyên viên" : "Ví dụ: Giảng viên chính; Phó Trưởng khoa"}
                />
              </div>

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
                <span className="mb-1 block text-sm text-slate-500">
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
                <span className="mb-1 block text-sm text-slate-500">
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
                  <div className="text-sm font-semibold text-primary">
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

          </>)}
          {/* SECTION II: TỰ NHẬN XÉT, XẾP LOẠI CHẤT LƯỢNG */}
          <Card id="muc-2" className="scroll-mt-24 border border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="text-base font-semibold">
                II. Tự nhận xét, xếp loại chất lượng
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-4">
              {!dynamicDeclaration && (<>
              {/* Tự nhận xét ưu, khuyết điểm */}
              <div className="space-y-4">
                <h4 className="border-b border-slate-200 pb-1 text-sm font-semibold text-primary">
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

              </>)}
              {/* Thông tin bổ sung: biến của mẫu Mẫu 01 / 02 (mẫu của đợt) mà hệ thống không có dữ liệu */}
              {!dynamicDeclaration && extraFields.length > 0 && (
                <div id="extra-info" className="scroll-mt-24 space-y-3 border-t border-slate-200 pt-4">
                  <h4 className="text-sm font-semibold text-primary">Thông tin bổ sung</h4>
                  <p className="text-xs text-slate-500">Các mục do biểu mẫu của đợt yêu cầu thêm; mục có dấu * bắt buộc khi nộp.</p>
                  <MarkerTemplateForm key={`${extraCode}-${extraFields.map((f) => f.name).join(",")}`} fields={extraFields}
                    initialValues={extraValues as never} readOnly={isReadOnly} onChange={(v) => setExtraValues(v)}
                    onSubmit={async () => { toast.success("Thông tin bổ sung hợp lệ."); }} submitLabel="Kiểm tra thông tin bổ sung" />
                </div>
              )}

              {/* Mẫu bổ sung của đợt cho viên chức (điền theo hồ sơ đã lưu nháp) */}
              {dossier?.id && selectedPeriodId && (
                <SupplementForms periodId={selectedPeriodId} ownerType="PERSON" ownerId={dossier.id} readOnly={isReadOnly} />
              )}

              {/* Tự xếp loại chất lượng */}
              <div id="self-rating" className="scroll-mt-24 space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-primary">
                    Tự xếp loại chất lượng
                  </h4>
                  {dossier.hasActiveDiscipline && (
                    <Badge variant="outline" className="border-red-200 bg-red-50 text-sm font-medium text-red-600">
                      Có kỷ luật trong kỳ
                    </Badge>
                  )}
                </div>

                {dossier.hasActiveDiscipline && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600 shadow-2xs">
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
                            <Badge variant="outline" className="ml-auto border-red-200 text-sm text-red-600">
                              Đã khóa
                            </Badge>
                          )}
                        </div>
                        <span className="ml-6 mt-1 text-sm text-slate-500">{item.desc}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Đăng ký danh hiệu thi đua */}
              <div id="danh-hieu" className="scroll-mt-24 space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-primary">
                    Đăng ký danh hiệu thi đua
                  </h4>
                  {dossier.workingMonths !== undefined && (
                    <span className="text-sm font-medium text-slate-500">
                      Thời gian công tác: <strong className="text-slate-900">{dossier.workingMonths} tháng</strong>
                    </span>
                  )}
                </div>

                <MonthlyRatingGrid months={dossier.monthlyRatings} />
                <EligibilityChecklist titles={eligibilityTitles} />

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
                        <span className="text-sm font-semibold text-slate-900">Không đăng ký</span>
                      </div>
                      <span className="ml-6 mt-1 text-sm text-slate-500">Chỉ xét xếp loại mức độ hoàn thành nhiệm vụ</span>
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
                        <span className={`text-sm font-semibold ${canSelectLdtt ? "text-slate-900" : "text-slate-500"}`}>
                          Lao động tiên tiến (LĐTT)
                        </span>
                        {!canSelectLdtt && (
                          <Badge variant="outline" className="ml-auto border-slate-300 text-sm text-slate-500">
                            Đã khóa
                          </Badge>
                        )}
                      </div>
                      <span className="ml-6 mt-1 text-sm text-slate-500">
                        {canSelectLdtt
                          ? "Đủ điều kiện đăng ký."
                          : "Chưa đủ điều kiện, xem các mục còn thiếu ở bảng phía trên."}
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
                        <span className={`text-sm font-semibold ${canSelectCstdcs ? "text-slate-900" : "text-slate-500"}`}>
                          Chiến sĩ thi đua cơ sở (CSTĐCS)
                        </span>
                        {!canSelectCstdcs && (
                          <Badge
                            variant="outline"
                            className={`ml-auto text-sm ${
                              isRatingGoodOnly
                                ? "border-amber-200 bg-amber-50 text-amber-700"
                                : "border-slate-300 text-slate-500"
                            }`}
                          >
                            Chưa đủ điều kiện
                          </Badge>
                        )}
                      </div>
                      <span className="ml-6 mt-1 text-sm text-slate-500">
                        {canSelectCstdcs
                          ? `Đủ điều kiện (căn cứ ${isRatingExcellent ? "Hoàn thành xuất sắc nhiệm vụ" : "sáng kiến được công nhận"}). Đơn vị bình xét trong trần 15% số cá nhân đạt LĐTT.`
                          : "Chưa đủ điều kiện, xem các mục còn thiếu ở bảng phía trên."}
                      </span>
                    </div>
                  </div>

                    {/* Form Báo cáo CSTĐCS (Mẫu 06) */}
                    {selectedTitleOption === "TITLE_CSTDCS" && (
                      <div id="mau-06" className="scroll-mt-24 mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 shadow-2xs">
                        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center">
                          <div className="text-sm font-semibold text-primary">
                            Báo cáo thành tích CSTĐCS (Mẫu 06)
                            <span className="mt-0.5 block text-xs font-normal text-slate-500">{formSource("MAU_06_CSTDCS", m6Dynamic || m6Extra.length > 0)}</span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleExportCstdcsDocx}
                            className="h-8 shrink-0 gap-1.5 border-slate-200 bg-white text-sm text-slate-700"
                          >
                            <Download className="h-4 w-4" />
                            Xuất Mẫu 06
                          </Button>
                        </div>

                        {/* Sơ yếu lý lịch ứng viên CSTĐCS */}
                        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5">
                          <div className="border-b border-slate-200 pb-1.5 text-sm font-semibold text-slate-900">
                            I. Sơ lược lý lịch
                          </div>
                          <div className="grid grid-cols-2 items-end gap-3 text-sm md:grid-cols-4">
                            <div className={m6Asks("birthDate") ? undefined : "hidden"}>
                              <Label htmlFor="m6-birth" className="text-sm font-medium text-slate-600">Ngày sinh <span className="text-red-600">*</span></Label>
                              <Input
                                id="m6-birth"
                                type="date"
                                value={/^\d{4}-\d{2}-\d{2}$/.test(cstdcsReport.birthDate || "") ? cstdcsReport.birthDate : ""}
                                max={new Date().toISOString().slice(0, 10)}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, birthDate: e.target.value })}
                                disabled={isReadOnly}
                                className="mt-1 h-9 bg-white text-sm"
                              />
                            </div>
                            <div className={m6Asks("gender") ? undefined : "hidden"}>
                              <Label className="text-sm font-medium text-slate-600">Giới tính <span className="text-red-600">*</span></Label>
                              <Select value={cstdcsReport.gender || ""} disabled={isReadOnly}
                                onValueChange={(v) => setCstdcsReport({ ...cstdcsReport, gender: v })}>
                                <SelectTrigger aria-label="Giới tính" className="mt-1 h-9 bg-white text-sm"><SelectValue placeholder="Chọn" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="Nam">Nam</SelectItem>
                                  <SelectItem value="Nữ">Nữ</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className={m6Asks("ethnicity") ? undefined : "hidden"}>
                              <Label className="text-sm font-medium text-slate-600">Dân tộc <span className="text-red-600">*</span></Label>
                              <Select value={cstdcsReport.ethnicity || ""} disabled={isReadOnly}
                                onValueChange={(v) => setCstdcsReport({ ...cstdcsReport, ethnicity: v })}>
                                <SelectTrigger aria-label="Dân tộc" className="mt-1 h-9 bg-white text-sm"><SelectValue placeholder="Chọn" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="Kinh">Kinh</SelectItem>
                                  <SelectItem value="Khác">Khác</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className={m6Asks("religion") ? undefined : "hidden"}>
                              <Label htmlFor="m6-religion" className="text-sm font-medium text-slate-600">Tôn giáo <span className="text-red-600">*</span></Label>
                              <Input
                                id="m6-religion"
                                value={cstdcsReport.religion || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, religion: e.target.value })}
                                placeholder="Không / Phật giáo / Công giáo..."
                                disabled={isReadOnly}
                                className="mt-1 h-9 bg-white text-sm"
                              />
                            </div>
                            <div className={m6Asks("position") ? undefined : "hidden"}>
                              <Label className="text-sm font-medium text-slate-600">Chức vụ (Đảng, chính quyền, đoàn thể) <span className="text-red-600">*</span></Label>
                              <Input
                                value={cstdcsReport.position || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, position: e.target.value })}
                                placeholder="Giảng viên"
                                disabled={isReadOnly}
                                className="mt-1 h-9 bg-white text-sm"
                              />
                            </div>
                            <div className={m6Asks("homeTown") ? undefined : "hidden"}>
                              <Label className="text-sm font-medium text-slate-600">Quê quán (tỉnh / thành) <span className="text-red-600">*</span></Label>
                              {provinces.isError ? (
                                <Input
                                  value={cstdcsReport.homeTown || ""}
                                  onChange={(e) => setCstdcsReport({ ...cstdcsReport, homeTown: e.target.value })}
                                  placeholder="Không tải được danh sách tỉnh — gõ tay"
                                  disabled={isReadOnly}
                                  className="mt-1 h-9 bg-white text-sm"
                                />
                              ) : (
                                <SearchableSelect
                                  className="mt-1"
                                  value={cstdcsReport.homeTown || ""}
                                  onChange={(v) => setCstdcsReport({ ...cstdcsReport, homeTown: v })}
                                  options={[...(provinces.data ?? []),
                                    // giá trị cũ không còn trong 34 tỉnh mới vẫn hiện để người dùng chọn lại
                                    ...(cstdcsReport.homeTown && !(provinces.data ?? []).some((p) => p.value === cstdcsReport.homeTown)
                                      ? [{ value: cstdcsReport.homeTown, label: cstdcsReport.homeTown }] : [])]}
                                  isLoading={provinces.isLoading}
                                  placeholder="Chọn tỉnh / thành"
                                  searchPlaceholder="Gõ để tìm (vd: k → Khánh Hòa, Đắk Lắk...)"
                                  disabled={isReadOnly}
                                />
                              )}
                            </div>
                            <div className={m6Asks("residence") ? undefined : "hidden"}>
                              <Label className="text-sm font-medium text-slate-600">Nơi thường trú <span className="text-red-600">*</span></Label>
                              <Input
                                value={cstdcsReport.residence || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, residence: e.target.value })}
                                placeholder="Địa chỉ hiện tại..."
                                disabled={isReadOnly}
                                className="mt-1 h-9 bg-white text-sm"
                              />
                            </div>
                            <div className={m6Asks("educationLevel") ? undefined : "hidden"}>
                              <Label className="text-sm font-medium text-slate-600">Trình độ lý luận chính trị, chuyên môn, nghiệp vụ (nếu có)</Label>
                              <Input
                                value={cstdcsReport.educationLevel || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, educationLevel: e.target.value })}
                                placeholder="Trung cấp LLCT; Thạc sĩ CNTT..."
                                disabled={isReadOnly}
                                className="mt-1 h-9 bg-white text-sm"
                              />
                            </div>
                            <div className={m6Asks("degree") ? undefined : "hidden"}>
                              <Label className="text-sm font-medium text-slate-600">Học hàm, học vị, danh hiệu, giải thưởng (nếu có)</Label>
                              <Input
                                value={cstdcsReport.degree || ""}
                                onChange={(e) => setCstdcsReport({ ...cstdcsReport, degree: e.target.value })}
                                placeholder="Thạc sĩ / Tiến sĩ..."
                                disabled={isReadOnly}
                                className="mt-1 h-9 bg-white text-sm"
                              />
                            </div>
                          </div>
                        </div>

                        {/* I. Quyền hạn, nhiệm vụ được giao */}
                        <div className={cn("space-y-1", !m6Asks("duties") && "hidden")}>
                          <Label className="text-sm font-semibold text-slate-900">
                            II.1. Quyền hạn, nhiệm vụ được giao hoặc đảm nhận <span className="text-red-600">*</span>
                          </Label>
                          <Textarea
                            rows={2}
                            value={cstdcsReport.duties}
                            onChange={(e) => setCstdcsReport({ ...cstdcsReport, duties: e.target.value })}
                            placeholder="Ghi rõ khối lượng giảng dạy, NCKH, hướng dẫn tốt nghiệp và nhiệm vụ được phân công..."
                            disabled={isReadOnly}
                            className="bg-white text-sm"
                          />
                        </div>

                        {/* II. Kết quả đạt được */}
                        <div className={cn("space-y-1", !m6Asks("results") && "hidden")}>
                          <Label className="text-sm font-semibold text-slate-900">
                            II.2. Thành tích đã đạt được của cá nhân trong năm học <span className="text-red-600">*</span>
                          </Label>
                          <p className="text-sm italic text-slate-500">
                            Nêu kết quả thực hiện nhiệm vụ được giao: năng suất, chất lượng, hiệu quả; giải pháp đổi mới công tác; học tập
                            nâng cao trình độ, phẩm chất đạo đức; vai trò trong công tác Đảng, đoàn thể, hoạt động xã hội (hướng dẫn của mẫu số 6).
                            {!isRatingExcellent && " Đăng ký theo tiêu chí sáng kiến: trình bày sáng kiến ở phần bên dưới."}
                          </p>
                          <Textarea
                            rows={5}
                            value={cstdcsReport.results}
                            onChange={(e) => setCstdcsReport({ ...cstdcsReport, results: e.target.value })}
                            placeholder="Khối lượng hoàn thành nhiệm vụ, năng suất, chất lượng, hiệu quả giảng dạy và công tác..."
                            disabled={isReadOnly}
                            className="bg-white text-sm"
                          />
                        </div>

                        {m6Extra.length > 0 && (
                          <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3.5">
                            <div className="text-sm font-semibold text-slate-900">Thông tin bổ sung theo mẫu Mẫu 06</div>
                            <MarkerTemplateForm key={`m6-${dossier?.id ?? ""}-${m6Extra.map((f) => f.name).join(",")}`} fields={m6Extra}
                              initialValues={(cstdcsReport.extraValues ?? {}) as never} readOnly={isReadOnly}
                              onChange={(v) => setCstdcsReport((prev) => ({ ...prev, extraValues: v as Record<string, unknown> }))}
                              onSubmit={async () => { toast.success("Thông tin bổ sung Mẫu 06 hợp lệ."); }} submitLabel="Kiểm tra thông tin bổ sung" />
                          </div>
                        )}

                        {/* II.2 (tiếp): Sáng kiến — chỉ in vào Mẫu 6 khi có */}
                        <div className="space-y-3 border-t border-slate-200 pt-3">
                          <span className="block text-sm font-semibold text-slate-900">
                            Sáng kiến được Hội đồng sáng kiến công nhận (nếu có) — trình bày trong mục II.2
                          </span>
                          <p className="text-sm text-slate-500">
                            Lấy tự động từ hệ thống Sáng kiến: sáng kiến được Hội đồng sáng kiến Trường công nhận trong năm học
                            (kể cả đồng tác giả) — không nhập tay.
                            {isRatingExcellent ? " Đăng ký theo tiêu chí Hoàn thành xuất sắc nhiệm vụ: không bắt buộc có sáng kiến." : ""}
                          </p>
                          {(cstdcsReport.initiatives ?? []).length === 0 ? (
                            <p className="rounded-lg border border-dashed border-slate-300 bg-white p-3 text-sm text-slate-500">
                              Chưa có sáng kiến nào được công nhận trong năm học này.
                            </p>
                          ) : (
                            <ul className="space-y-1.5">
                              {cstdcsReport.initiatives.map((it, idx) => (
                                <li key={idx} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                                  <span className="font-medium text-slate-900">{it.name}</span>
                                  <span className="text-slate-500"> · {it.year} · {it.coauthor ? "Đồng tác giả" : "Tác giả"}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {/* 3 bảng lịch sử trong Mẫu 06 */}
                        <div className="space-y-4 border-t border-slate-200 pt-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm text-slate-500">Lấy từ trang Lịch sử thi đua — chỉ các dòng đã được Phòng TC-HC xác thực</span>
                            <Button asChild type="button" size="sm" variant="outline" className="h-7 text-sm">
                              <Link to="/evaluation/my-history">Cập nhật ở Lịch sử thi đua</Link>
                            </Button>
                          </div>
                          {renderCstdcsHistoryTable(
                            "II.3. Quyết định đánh giá viên chức (năm học liền trước)",
                            "Xếp loại đánh giá",
                            cstdcsReport.ratingsHistory
                          )}
                          {renderCstdcsHistoryTable(
                            "III. Các hình thức đã được khen thưởng — Danh hiệu thi đua",
                            "Danh hiệu thi đua đạt được",
                            cstdcsReport.titlesHistory
                          )}
                          {renderCstdcsHistoryTable(
                            "III. Các hình thức đã được khen thưởng — Hình thức khen thưởng",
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
                <CardTitle className="text-base font-semibold">
                  Nhận xét của Chi bộ
                </CardTitle>
                <CardDescription>
                  {dossier.partyCellReview.reviewerName || "Bí thư Chi bộ"} ·{" "}
                  {new Date(dossier.partyCellReview.reviewedAt).toLocaleString("vi-VN")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-sm">
                <div>
                  <span className="block text-sm font-semibold text-slate-500">Tư tưởng chính trị, đạo đức, lối sống</span>
                  <p className="text-slate-700">{dossier.partyCellReview.politicalMoralAssessment}</p>
                </div>
                <div>
                  <span className="block text-sm font-semibold text-slate-500">Năng lực lãnh đạo, quản lý</span>
                  <p className="text-slate-700">{dossier.partyCellReview.leadershipAssessment}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Chữ ký cá nhân xác nhận */}
          <Card id="ky-nop" className="scroll-mt-24 border border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-200 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">
                  Chữ ký cá nhân
                </CardTitle>
                {!isReadOnly && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setOpenSigModal(true)}
                    className="h-8 gap-1 border-slate-200 text-sm text-slate-700"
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
                  <div className="space-y-0.5 text-sm text-slate-700">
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
                <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
                  <span>Chưa có chữ ký. Cần ký tên trước khi nộp hồ sơ.</span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setOpenSigModal(true)}
                    className="h-8 bg-[#21409A] text-sm text-white hover:bg-[#1b347d]"
                  >
                    Ký ngay
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Document Export Buttons */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row">
            <span className="text-sm font-semibold text-slate-900">Xuất hồ sơ Word</span>
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 border-slate-200 text-sm text-slate-700">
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
                className="h-8 gap-1.5 bg-[#21409A] text-sm text-white hover:bg-[#1a337a]"
              >
                <FileDown className="h-4 w-4" />
                Xuất Mẫu {formType === "MAU_02_NGUOI_LAO_DONG" ? "02" : "01"}
              </Button>
            </div>
          </div>

          {/* Action Buttons */}
          {!isReadOnly && (
            <div id="nop" className="scroll-mt-24 flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
              <Button
                variant="outline"
                disabled={saving}
                loading={saving}
                onClick={() => void handleSaveDraft()}
                className="gap-1.5"
              >
                {!saving && <Save className="h-4 w-4" />}
                Lưu bản nháp
              </Button>
              <Button
                disabled={saving}
                loading={saving}
                onClick={handleSubmit}
                className="gap-1.5 bg-[#21409A] font-semibold text-white shadow-xs hover:bg-[#1b347d]"
              >
                {!saving && <Send className="h-4 w-4" />}
                Ký và nộp
              </Button>
            </div>
          )}
          </>)}
          </div>
          </div>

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

      {confirmDialog}
    </div>
  );
}
