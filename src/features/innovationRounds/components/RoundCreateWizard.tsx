import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card,CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
Select,
SelectContent,
SelectItem,
SelectTrigger,
SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn, getErrorMessage } from "@/lib/utils";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import type {
InnovationRoundCreationRequest,
PhaseType,
ReviewCouncilLevel,
} from "@/services/innovationRound.types";
import { format } from "date-fns";
import {
AlertCircle,
AlertTriangle,
ArrowLeft,
ArrowRight,
Check,
CheckCircle2,
FileText,
Layers,
Loader2,
RotateCcw,
Save,
Trash2,
Upload,
} from "lucide-react";
import { useEffect,useMemo,useRef,useState } from "react";
import { toast } from "sonner";
import {
useCreateInnovationRound,
useInnovationRoundDetail,
useInnovationRounds,
useUpdateInnovationRound,
} from "../hooks/useInnovationRounds";
import { RoundPhaseEditor,defaultPhaseName,type PhaseItemState } from "./RoundPhaseEditor";
import { useQuery } from "@tanstack/react-query";
import { scoringRuleApi, type ScoringRuleSet } from "../scoringRuleApi";
import { ScoringCriteriaEditor } from "./ScoringCriteriaEditor";
import { WordMiniEditor } from "./WordMiniEditor";

// ── Default Criteria Template (Exact 100 Points) ──────────────────────────────

interface SubCriterionState {
  id: string;
  code: string;
  name: string;
  maxScore: number;
}

interface CriterionState {
  id: string;
  code: string;
  name: string;
  maxScore: number;
  scoringMode?: "SUM" | "LEVEL";
  subCriteria: SubCriterionState[];
}

const LOCAL_STORAGE_DRAFT_KEY = "kltn_innovation_round_wizard_draft";

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-").map(Number);
  if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) return "";
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  date.setDate(date.getDate() + days);
  return format(date, "yyyy-MM-dd");
}

const loadDraftFromStorage = () => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_DRAFT_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error("Failed to load draft from localStorage:", err);
  }
  return null;
};

interface RoundCreateWizardProps {
  editingRoundId?: string;
  onSuccess: (savedRoundId?: string) => void;
  onCancel: () => void;
}

function phaseOrder(type: PhaseType, level?: ReviewCouncilLevel) {
  if (type === "SUBMISSION") return 0;
  if (type === "SCORING") return level === "TRUONG" ? 2 : 1;
  return 3;
}
const PHASE_NAMES: Record<PhaseType, string> = {
  SUBMISSION: "Tiếp nhận hồ sơ sáng kiến", SCORING: "Chấm điểm sáng kiến", ANNOUNCEMENT: "Công bố kết quả",
};
const createInitialPhases = (): PhaseItemState[] => (["SUBMISSION", "SCORING", "ANNOUNCEMENT"] as const).map((type, index) => ({
  id: `phase-${index + 1}`, name: defaultPhaseName(type, "KHOA"), phaseType: type, reviewCouncilLevel: "KHOA",
  startDate: "", endDate: "", description: "", isDeadline: type === "SUBMISSION", allowLateSubmission: false,
}));

export function RoundCreateWizard({ editingRoundId, onSuccess, onCancel }: RoundCreateWizardProps) {
  const isEditMode = !!editingRoundId;
  const [confirmAction, confirmDialog] = useConfirmDialog();
  const initialDraft = useMemo(() => (!isEditMode ? loadDraftFromStorage() : null), [isEditMode]);

  // Query detail if in edit mode
  const { data: editDetail, isLoading: isLoadingDetail } = useInnovationRoundDetail(editingRoundId);

  const [currentStep, setCurrentStep] = useState<number>(() => initialDraft?.currentStep || 1);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(
    () => initialDraft?.timestamp ? format(new Date(initialDraft.timestamp), "HH:mm") : null
  );

  // Fetch all existing rounds to support smart round selection (Đợt 1 vs Đợt 2)
  const { rounds: existingRounds } = useInnovationRounds({ size: 100 });

  // ── Step 1 Form States ──
  const [roundNumber, setRoundNumber] = useState<string>(() => initialDraft?.roundNumber || "Đợt 1");
  const [academicYear, setAcademicYear] = useState<string>(() => initialDraft?.academicYear || "");
  const [customName, setCustomName] = useState<string>(() => initialDraft?.customName || "");
  const [startDate, setStartDate] = useState<string>(() => initialDraft?.startDate || "");
  const [endDate, setEndDate] = useState<string>(() => initialDraft?.endDate || "");
  const [description, setDescription] = useState<string>(() => initialDraft?.description || "");

  // ── Step 2 Form States ──
  const [selectedRefDecision, setSelectedRefDecision] = useState<string>(
    () => initialDraft?.selectedRefDecision || ""
  );
  const [decisionNumber, setDecisionNumber] = useState<string>(
    () => initialDraft?.decisionNumber || ""
  );
  const [decisionTitle, setDecisionTitle] = useState<string>(
    () => initialDraft?.decisionTitle || ""
  );
  const [issuedDate, setIssuedDate] = useState<string>(() => initialDraft?.issuedDate || "");
  const [decisionFile, setDecisionFile] = useState<File | null>(null);
  const [contentGuide, setContentGuide] = useState<string>(
    () => initialDraft?.contentGuide || ""
  );
  const [criteriaList, setCriteriaList] = useState<CriterionState[]>(
    () => initialDraft?.criteriaList || []
  );

  const [passingScore, setPassingScore] = useState<number>(initialDraft?.passingScore ?? 80);
  const library = useQuery({ queryKey: ["scoring-rule-sets", false], queryFn: async () => (await scoringRuleApi.list()).data.result });
  const loadedDefault = useRef(false);
  const applyRule = (rule: ScoringRuleSet) => {
    setSelectedRefDecision(rule.id); setDecisionNumber(rule.decisionNumber); setDecisionTitle(rule.title);
    setIssuedDate(rule.issuedDate?.slice(0,10) ?? ""); setContentGuide(rule.contentGuide ?? ""); setPassingScore(rule.passingScore);
    setCriteriaList(rule.scoringCriteria.map((c,i) => ({...c,code:String(i+1),subCriteria:(c.subCriteria ?? []).map((child,j) => ({...child,code:`${i+1}.${j+1}`}))})));
  };
  useEffect(() => {
    if (isEditMode || initialDraft?.selectedRefDecision || loadedDefault.current || !library.data) return;
    const rule = library.data.find(r => r.defaultRule);
    if (rule) { loadedDefault.current = true; applyRule(rule); }
  }, [library.data, isEditMode, initialDraft]);

  // Every round starts with all three required phase types.
  const [phases, setPhases] = useState<PhaseItemState[]>(
    () =>
      initialDraft?.phases || createInitialPhases()
  );
  const [selectedPhaseIndex, setSelectedPhaseIndex] = useState<number>(0);

  // ── Mutations ──
  const { mutate: createRound, isPending: isCreating } = useCreateInnovationRound();
  const { mutate: updateRound, isPending: isUpdating } = useUpdateInnovationRound();
  const isSubmitting = isCreating || isUpdating;

  // ── Prefill from existing round in Edit Mode ──
  const populatedRoundIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isEditMode || !editDetail || populatedRoundIdRef.current === editingRoundId) return;
    populatedRoundIdRef.current = editingRoundId || null;

    const round = editDetail.innovationRound;
    if (round) {
      if (round.name) {
        setCustomName(round.name);
        if (round.name.includes("Đợt 1")) setRoundNumber("Đợt 1");
        else if (round.name.includes("Đợt 2")) setRoundNumber("Đợt 2");
        else if (round.name.includes("Đợt 3")) setRoundNumber("Đợt 3");
      }
      if (round.academicYear || round.acedamicYear) {
        setAcademicYear(round.academicYear || round.acedamicYear || "");
      }
      if (round.startDate) {
        setStartDate(format(new Date(round.startDate), "yyyy-MM-dd"));
      }
      if (round.endDate) {
        setEndDate(format(new Date(round.endDate), "yyyy-MM-dd"));
      }
      if (round.description) {
        setDescription(round.description);
      }
    }

    const decision = editDetail.innovationDecisionResponse;
    if (decision) {
      if (decision.decisionNumber) setDecisionNumber(decision.decisionNumber);
      if (decision.title) setDecisionTitle(decision.title);
      if (decision.issuedDate) {
        setIssuedDate(format(new Date(decision.issuedDate), "yyyy-MM-dd"));
      }
      setPassingScore(decision.passingScore ?? 80);
      setSelectedRefDecision(decision.sourceDecisionId ?? "");
      if (decision.contentGuide) setContentGuide(decision.contentGuide);
      if (decision.scoringCriteria && decision.scoringCriteria.length > 0) {
        setCriteriaList(
          decision.scoringCriteria.map((c, i) => ({
            id: c.id || `crit-${i + 1}`,
            code: String(i + 1),
            name: c.name,
            maxScore: c.maxScore,
            scoringMode: c.scoringMode ?? "SUM",
            subCriteria: [...(c.subCriteria || [])]
              .sort((a, b) => (b.maxScore ?? 0) - (a.maxScore ?? 0))
              .map((sc, scIdx) => ({
                id: sc.id || `crit-${i + 1}-${scIdx + 1}`,
                code: `${i + 1}.${scIdx + 1}`,
                name: sc.name,
                maxScore: sc.maxScore,
              })),
          }))
        );
      }
    }

    const phasesFromApi = editDetail.innovationPhases;
    if (phasesFromApi && phasesFromApi.length > 0) {
      const sorted = [...phasesFromApi].sort(
        (a, b) => (a.phaseOrder ?? 0) - (b.phaseOrder ?? 0)
      );
      setPhases(
        sorted.map((p, idx) => ({
          id: p.id || `phase-${idx + 1}`,
          name: p.name,
          phaseType: (p.phaseType as PhaseType) || "SUBMISSION",
          reviewCouncilLevel: (p.reviewCouncilLevel as ReviewCouncilLevel) || "KHOA",
          startDate: p.startDate ? format(new Date(p.startDate), "yyyy-MM-dd") : "",
          endDate: p.endDate ? format(new Date(p.endDate), "yyyy-MM-dd") : "",
          description: p.description || "",
          isDeadline: p.deadline !== undefined ? !!p.deadline : !!p.isDeadline,
          allowLateSubmission: !!p.allowLateSubmission,
        }))
      );
    }
    toast.success(COMMON_UI_MESSAGES.roundLoadedForEdit);
  }, [isEditMode, editDetail, editingRoundId]);

  // ── Generate 4 Academic Years: current + 3 future years ──
  const academicYearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const options: string[] = [];
    for (let i = 0; i <= 3; i++) {
      const start = currentYear + i;
      const end = start + 1;
      options.push(`${start}-${end}`);
    }
    return options;
  }, []);

  // Set default academic year on mount if not set
  useEffect(() => {
    if (!academicYear && academicYearOptions.length > 0) {
      setAcademicYear(academicYearOptions[0]);
    }
  }, [academicYear, academicYearOptions]);

  // ── Smart Round Selection: If "Đợt 1" exists in the chosen academic year, auto-switch to "Đợt 2" ──
  useEffect(() => {
    if (isEditMode || !academicYear || existingRounds.length === 0) return;
    const sameYearRounds = existingRounds.filter(
      (r) =>
        (r.acedamicYear === academicYear || r.academicYear === academicYear) &&
        r.name
    );

    const hasRound1 = sameYearRounds.some(
      (r) => r.name.toLowerCase().includes("đợt 1") || r.name.toLowerCase().includes("dot 1")
    );

    if (hasRound1 && roundNumber === "Đợt 1") {
      setRoundNumber("Đợt 2");
      toast.info(`Năm học ${academicYear} đã có Đợt 1, tự động chọn Đợt 2`);
    }
  }, [isEditMode, academicYear, existingRounds]);

  // Sync auto round name
  const effectiveName = customName || `${roundNumber} - Năm học ${academicYear}`;

  // ── Auto-save to LocalStorage without clobbering on mount (Disabled in Edit Mode) ──
  const isMounted = useRef(false);

  useEffect(() => {
    if (isEditMode) return;
    if (!isMounted.current) {
      isMounted.current = true;
      if (initialDraft) {
        toast.info(COMMON_UI_MESSAGES.roundDraftRestored);
      }
      return;
    }

    const draftPayload = {
      roundNumber,
      academicYear,
      customName,
      startDate,
      endDate,
      description,
      selectedRefDecision,
      decisionNumber,
      decisionTitle,
      issuedDate,
      contentGuide,
      criteriaList,
      passingScore,
      phases,
      currentStep,
      timestamp: Date.now(),
    };

    try {
      localStorage.setItem(LOCAL_STORAGE_DRAFT_KEY, JSON.stringify(draftPayload));
      setLastSavedTime(format(new Date(), "HH:mm"));
    } catch (e) {
      console.error("Local storage error:", e);
    }
  }, [
    roundNumber,
    academicYear,
    customName,
    startDate,
    endDate,
    description,
    selectedRefDecision,
    decisionNumber,
    decisionTitle,
    issuedDate,
    contentGuide,
    criteriaList,
    passingScore,
    phases,
    currentStep,
  ]);

  const handleClearDraft = async () => {
    if (
      await confirmAction({
        title: COMMON_UI_MESSAGES.clearDraftConfirmTitle,
        description: COMMON_UI_MESSAGES.clearDraftConfirmDescription,
      })
    ) {
      localStorage.removeItem(LOCAL_STORAGE_DRAFT_KEY);
      setCustomName("");
      setStartDate("");
      setEndDate("");
      setDescription("");
      const rule = library.data?.find(r => r.defaultRule);
      if (rule) applyRule(rule);
      setPhases(createInitialPhases());
      setSelectedPhaseIndex(0);
      setCurrentStep(1);
      toast.info(COMMON_UI_MESSAGES.roundDraftCleared);
    }
  };

  // ── Score Calculation ──
  const totalScore = useMemo(() => {
    return criteriaList.reduce((acc, c) => acc + (Number(c.maxScore) || 0), 0);
  }, [criteriaList]);



  // ── Validation Rules for Each Step ──
  const step1Errors = useMemo(() => {
    const errors: string[] = [];
    if (!customName.trim() && !roundNumber) errors.push("Tên đợt sáng kiến");
    if (!academicYear) errors.push("Năm học");
    if (!startDate) errors.push("Ngày bắt đầu đợt");
    if (!endDate) errors.push("Ngày kết thúc đợt");
    if (startDate && endDate && endDate < addDays(startDate, 2)) {
      errors.push("Đợt cần ít nhất 3 ngày để bố trí đủ các giai đoạn không chồng ngày");
    }
    return errors;
  }, [customName, roundNumber, academicYear, startDate, endDate]);

  const isStep1Valid = step1Errors.length === 0;

  const subCriteriaValidationErrors = useMemo(() => {
    const errors: {
      critIdx: number;
      critName: string;
      message: string;
    }[] = [];

    criteriaList.forEach((crit, cIdx) => {
      const critMax = Number(crit.maxScore) || 0;

      if (crit.scoringMode !== "LEVEL" && crit.subCriteria.reduce((sum, sub) => sum + Number(sub.maxScore), 0) > critMax) {
        errors.push({ critIdx: cIdx, critName: crit.name,
          message: `Tổng điểm tối đa mục con vượt ${critMax} điểm của tiêu chí ${cIdx + 1}.` });
      }
      if (crit.scoringMode === "LEVEL" && (!crit.subCriteria.length || Math.max(...crit.subCriteria.map(s => s.maxScore)) !== critMax))
        errors.push({critIdx:cIdx,critName:crit.name,message:`Tiêu chí ${cIdx+1} phải có mức cao nhất bằng ${critMax} điểm.`});
      crit.subCriteria.forEach((sub, sIdx) => {
        const subScore = Number(sub.maxScore) || 0;
        if (!sub.name.trim() || !Number.isInteger(sub.maxScore) || subScore < (crit.scoringMode === "LEVEL" ? 0 : 1) || subScore > critMax) {
          errors.push({
            critIdx: cIdx,
            critName: crit.name || `Tiêu chí ${cIdx + 1}`,
            message: `Mục con ${cIdx + 1}.${sIdx + 1} cần có tên và điểm nguyên từ 1 đến ${critMax}.`,
          });
        }
      });
    });

    return errors;
  }, [criteriaList]);

  const step2Errors = useMemo(() => {
    const errors: string[] = [];
    if (!Number.isInteger(passingScore) || passingScore < 1 || passingScore > 100) errors.push("Ngưỡng đạt phải từ 1 đến 100");
    if (!decisionNumber.trim()) errors.push("Số quyết định pháp lý");
    if (!decisionTitle.trim()) errors.push("Trích yếu quyết định");
    if (!issuedDate) errors.push("Ngày ban hành quyết định");
    if (totalScore !== 100) {
      errors.push(`Tổng điểm tiêu chí phải đạt đúng 100 điểm (hiện tại: ${totalScore}/100đ)`);
    }
    if (criteriaList.length === 0) {
      errors.push("Cần ít nhất 1 tiêu chí đánh giá");
    }
    const emptyCrit = criteriaList.find((c) => !c.name.trim() || !Number.isInteger(c.maxScore) || c.maxScore <= 0 || c.maxScore > 100);
    if (emptyCrit) {
      errors.push("Tiêu chí cần có tên và điểm tối đa nguyên từ 1 đến 100");
    }

    // Add sub-criteria errors
    subCriteriaValidationErrors.forEach((err) => {
      errors.push(err.message);
    });

    return errors;
  }, [decisionNumber, decisionTitle, issuedDate, totalScore, criteriaList, subCriteriaValidationErrors, passingScore]);

  const isStep2Valid = step2Errors.length === 0;

  const step3Errors = useMemo(() => {
    const errors: string[] = [];
    if (phases.length === 0) {
      errors.push("Đợt sáng kiến phải có đủ nộp hồ sơ, chấm điểm và công bố");
      return errors;
    }
    for (const type of ["SUBMISSION", "SCORING", "ANNOUNCEMENT"] as const) {
      if (!phases.some(p => p.phaseType === type)) errors.push(`Thiếu giai đoạn bắt buộc: ${PHASE_NAMES[type]}`);
    }
    if (phases.filter(p => p.isDeadline).length > 1) errors.push("Chỉ được đặt một hạn chót ràng buộc");
    const rStart = startDate ? new Date(startDate) : null;
    const rEnd = endDate ? new Date(endDate) : null;

    for (let i = 0; i < phases.length; i++) {
      const p = phases[i];
      const prefix = `GĐ ${i + 1} ("${p.name || "Chưa đặt tên"}")`;
      if (!p.phaseType) errors.push(`${prefix}: Chưa chọn loại giai đoạn`);
      if (p.phaseType === "SCORING" && !p.reviewCouncilLevel) errors.push(`${prefix}: Chưa chọn cấp hội đồng`);
      if ((p.isDeadline || p.allowLateSubmission) && p.phaseType !== "SUBMISSION") errors.push(`${prefix}: Deadline và nộp quá hạn chỉ áp dụng cho nộp hồ sơ`);
      if (p.isDeadline && p.allowLateSubmission) errors.push(`${prefix}: Hạn chót ràng buộc không cho phép nộp quá hạn`);
      if (!p.name.trim()) errors.push(`${prefix}: Chưa nhập tên giai đoạn`);
      if (i > 0 && phaseOrder(p.phaseType, p.reviewCouncilLevel) < phaseOrder(phases[i - 1].phaseType, phases[i - 1].reviewCouncilLevel)) {
        errors.push(`${prefix}: Thứ tự phải là nộp hồ sơ, chấm điểm, sau đó công bố`);
      }
      if (!p.startDate) errors.push(`${prefix}: Chưa chọn ngày bắt đầu`);
      if (!p.endDate) errors.push(`${prefix}: Chưa chọn ngày kết thúc`);
      if (p.startDate && p.endDate) {
        if (p.endDate < p.startDate) {
          errors.push(`${prefix}: Ngày kết thúc trước ngày bắt đầu`);
        }
        if (rStart && new Date(p.startDate) < rStart) {
          errors.push(`${prefix}: Ngày bắt đầu trước ngày mở đợt (${format(rStart, "dd/MM/yyyy")})`);
        }
        if (rEnd && new Date(p.endDate) > rEnd) {
          errors.push(`${prefix}: Ngày kết thúc vượt quá ngày đóng đợt (${format(rEnd, "dd/MM/yyyy")})`);
        }
      }
      if (i > 0 && p.startDate && phases[i - 1].endDate) {
        if (p.startDate <= phases[i - 1].endDate) {
          errors.push(`${prefix}: Ngày bắt đầu phải sau ngày kết thúc của GĐ ${i}`);
        }
      }
    }
    return errors;
  }, [phases, startDate, endDate]);

  const isStep3Valid = step3Errors.length === 0;

  const isCurrentStepValid =
    currentStep === 1
      ? isStep1Valid
      : currentStep === 2
      ? isStep2Valid
      : currentStep === 3
      ? isStep3Valid
      : true;

  const handleAddPhase = () => {
    const defaultType: PhaseType = (["SUBMISSION", "SCORING", "ANNOUNCEMENT"] as const)
      .find(type => !phases.some(p => p.phaseType === type)) || "SCORING";
    const newLevel: ReviewCouncilLevel =
      phases.some(p => p.phaseType === "SCORING" && p.reviewCouncilLevel === "KHOA") ? "TRUONG" : "KHOA";
    const nextIndex = phases.findIndex(p => phaseOrder(p.phaseType, p.reviewCouncilLevel) > phaseOrder(defaultType, newLevel));
    const insertAt = nextIndex < 0 ? phases.length : nextIndex;
    const previousEnd = phases[insertAt - 1]?.endDate;
    const nextStart = phases[insertAt]?.startDate;
    const newStart = previousEnd ? addDays(previousEnd, 1) : startDate;
    const upperBound = nextStart ? addDays(nextStart, -1) : endDate;
    if (newStart && upperBound && newStart > upperBound) {
      toast.error(COMMON_UI_MESSAGES.phaseNoFreeDay);
      return;
    }
    const newPhase: PhaseItemState = {
        id: `phase-${Date.now()}`,
        name: defaultPhaseName(defaultType, newLevel),
        phaseType: defaultType,
        reviewCouncilLevel: newLevel,
        startDate: newStart,
        endDate: upperBound,
        description: "",
        isDeadline: false,
        allowLateSubmission: false,
    };
    setPhases([...phases.slice(0, insertAt), newPhase, ...phases.slice(insertAt)]);
    setSelectedPhaseIndex(insertAt);
  };

  // ── Step Navigation Handlers ──
  const handleNextStep = () => {
    if (currentStep === 1) {
      if (!isStep1Valid) {
        toast.error(`Chưa đủ điều kiện chuyển bước: ${step1Errors.join(", ")}`);
        return;
      }
    }

    if (currentStep === 2) {
      if (!isStep2Valid) {
        toast.error(`Chưa đủ điều kiện chuyển bước: ${step2Errors.join(", ")}`);
        return;
      }
    }

    if (currentStep === 3) {
      if (!isStep3Valid) {
        toast.error(
          `Chưa đủ điều kiện chuyển bước: ${step3Errors[0] || "Vui lòng kiểm tra lại thời gian giai đoạn"}`
        );
        return;
      }
    }

    setCurrentStep((prev) => Math.min(prev + 1, 4));
  };

  const handlePrevStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  // ── Handle Reference Decision Selection ──
  const handleSelectReference = (refId: string) => {
    setSelectedRefDecision(refId);
    const found = library.data?.find(d => d.id === refId);
    if (found) applyRule(found);
  };

  // Activation is a separate action in the rounds table.
  const handleSubmitRound = () => {
    const errors = [...step1Errors, ...step2Errors, ...step3Errors];
    if (errors.length > 0) {
      toast.error(errors[0]);
      setCurrentStep(!isStep1Valid ? 1 : !isStep2Valid ? 2 : 3);
      return;
    }
    const payload: InnovationRoundCreationRequest = {
      name: effectiveName,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      description: description || undefined,
      academicYear: academicYear || undefined,
      acedamicYear: academicYear || undefined,
      innovationRoundStatus: "DRAFT",
      innovationDecisionRequest: decisionNumber
        ? {
            decisionNumber,
            title: decisionTitle,
            issuedDate: issuedDate || undefined,
            contentGuide,
            passingScore,
            sourceDecisionId: selectedRefDecision || undefined,
            scoringCriteriaRequests: criteriaList.map((c) => ({
              name: c.name,
              maxScore: c.maxScore,
              scoringMode: c.scoringMode ?? "SUM",
              subCriteriaRequests: c.subCriteria.map((sc) => ({
                name: sc.name,
                maxScore: sc.maxScore,
              })),
            })),
          }
        : undefined,
      innovationPhaseRequests: phases.map((p, idx) => ({
        name: p.name,
        phaseTypeEnum: p.phaseType,
        reviewCouncilLevel: p.phaseType === "SCORING" ? p.reviewCouncilLevel : undefined,
        startDate: p.startDate || undefined,
        endDate: p.endDate || undefined,
        description: p.description,
        phaseOrer: idx + 1,
        isDeadline: p.isDeadline,
        allowLateSubmission: p.allowLateSubmission,
      })),
    };

    if (isEditMode && editingRoundId) {
      if (
        editDetail?.innovationRound?.innovationRoundStatus &&
        editDetail.innovationRound.innovationRoundStatus !== "DRAFT"
      ) {
        toast.error(COMMON_UI_MESSAGES.roundEditLocked);
        return;
      }
      updateRound(
        { id: editingRoundId, body: payload },
        {
          onSuccess: (res) => {
            toast.success(res.data.result?.innovationRound?.innovationRoundStatus === "ACTIVE"
              ? COMMON_UI_MESSAGES.roundSavedAndActivated
              : COMMON_UI_MESSAGES.roundSaved);
            onSuccess(editingRoundId);
          },
          onError: (err: any) => {
            toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.roundUpdateFailed));
          },
        }
      );
      return;
    }

    createRound(payload, {
      onSuccess: (res) => {
        localStorage.removeItem(LOCAL_STORAGE_DRAFT_KEY);
        toast.success(res.data.result?.innovationRound?.innovationRoundStatus === "ACTIVE"
          ? COMMON_UI_MESSAGES.roundCreatedAndActivated
          : COMMON_UI_MESSAGES.roundCreated);
        onSuccess(res.data.result?.innovationRound?.id);
      },
      onError: (err: any) => {
        toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.roundCreateFailed));
      },
    });
  };

  if (isEditMode && isLoadingDetail) {
    return (
      <div className="flex flex-col items-center justify-center p-16 bg-white rounded-xl border border-slate-200">
        <Loader2 className="h-8 w-8 text-[#21409A] animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-700">Đang tải dữ liệu đợt sáng kiến để chỉnh sửa...</p>
      </div>
    );
  }

  // Chặn chỉnh sửa nếu đợt không ở trạng thái DRAFT
  if (
    isEditMode &&
    editDetail?.innovationRound &&
    editDetail.innovationRound.innovationRoundStatus !== "DRAFT"
  ) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-6 text-amber-900 shadow-sm max-w-2xl mx-auto my-12">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-200 text-amber-800">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-base text-slate-900">Không thể chỉnh sửa đợt sáng kiến này</h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              Đợt sáng kiến <strong>&quot;{editDetail.innovationRound.name}&quot;</strong> hiện đang ở trạng thái{" "}
              <Badge variant="outline" className="font-bold text-blue-800 bg-blue-50 border-blue-200 ml-1">
                {editDetail.innovationRound.innovationRoundStatus === "ACTIVE"
                  ? "Đang hoạt động"
                  : editDetail.innovationRound.innovationRoundStatus === "COMPLETE"
                  ? "Hoàn thành"
                  : editDetail.innovationRound.innovationRoundStatus === "DISABLED"
                  ? "Đã huỷ"
                  : editDetail.innovationRound.innovationRoundStatus}
              </Badge>
              .
            </p>
            <p className="text-sm text-amber-900">Chỉ đợt ở trạng thái Nháp mới được chỉnh sửa.</p>
            <div className="pt-3">
              <Button
                type="button"
                onClick={onCancel}
                className="bg-[#21409A] hover:bg-[#21409A]/90 text-white text-xs h-8 px-4"
              >
                <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                Quay lại
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6 text-sm [&_label]:text-sm [&_input]:text-sm [&_textarea]:text-sm [&_button]:text-sm">
      {/* ── 1. Top: Stepper Navigation Bar with Tick Xanh, Subtitle & Quick Actions ── */}
      <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-2xs">
        {/* Top header row: Title, Subtitle, Step progress + Draft tools + Next Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 mb-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold text-slate-900">
                {isEditMode ? `Chỉnh Sửa Đợt: ${effectiveName}` : "Tạo Đợt Sáng Kiến Mới"}
              </h3>
              <span className="text-[13px] font-medium text-[#21409A]">
                {isEditMode && <span className="text-amber-700 font-bold mr-1">[Chỉnh sửa]</span>}
                Bước {currentStep}/4: {
                  currentStep === 1
                    ? "Thông tin cơ bản"
                    : currentStep === 2
                    ? "Quyết định & Tiêu chí"
                    : currentStep === 3
                    ? "Giai đoạn & Thời gian"
                    : "Xem lại & Hoàn tất"
                }
              </span>
            </div>
          </div>

          {/* Quick Actions (Draft + Next) */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCancel}
              className="h-9 px-3 text-sm text-slate-700 hover:text-slate-900 gap-1 border border-slate-200"
              title={isEditMode ? "Hủy chỉnh sửa và quay lại" : "Quay lại danh sách"}
            >
              <ArrowLeft className="h-3 w-3" />
              {isEditMode ? "Hủy chỉnh sửa" : "Quay lại"}
            </Button>

            {!isEditMode && lastSavedTime && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[13px] text-emerald-800">
                <Check className="h-3 w-3 text-emerald-600" />
                Đã lưu nháp lúc {lastSavedTime}
              </span>
            )}

            {!isEditMode && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearDraft}
                className="h-9 px-3 text-sm text-slate-600 hover:text-red-600 gap-1"
                title="Xóa dữ liệu nháp đã lưu trên máy"
              >
                <RotateCcw className="h-3 w-3" />
                Làm lại
              </Button>
            )}

            {currentStep < 4 && <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSubmitRound}
              disabled={isSubmitting}
              className="h-9 px-3 border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 gap-1"
            >
              <Save className="h-3 w-3" />
              {isEditMode ? "Lưu bản nháp" : "Lưu nháp"}
            </Button>}

            {/* Quick Next Button on top bar */}
            {currentStep < 4 ? (
              <Button
                type="button"
                size="sm"
                onClick={handleNextStep}
                disabled={!isCurrentStepValid}
                className="h-9 px-3 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-semibold text-sm gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Tiếp theo
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={handleSubmitRound}
                disabled={isSubmitting}
                className="h-9 px-3 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-semibold text-sm gap-1"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : isEditMode ? (
                  <Save className="h-3 w-3" />
                ) : (
                  <Check className="h-3 w-3" />
                )}
                {isEditMode ? "Lưu thay đổi" : "Tạo đợt"}
              </Button>
            )}
          </div>
        </div>

        {/* Stepper with Connector Line Segments strictly BETWEEN circles (never overlapping numbers) */}
        <div className="relative pt-1 pb-1">
          {/* Connector Line Segments between nodes */}
          {[1, 2, 3].map((segIndex) => {
            const isCompleted = currentStep > segIndex;
            return (
              <div
                key={segIndex}
                className="absolute top-4 sm:top-4.5 -translate-y-1/2 h-0.5 pointer-events-none transition-colors duration-300"
                style={{
                  left: `calc(${(segIndex - 0.5) * 25}% + 20px)`,
                  width: `calc(25% - 40px)`,
                }}
              >
                <div
                  className={`w-full h-full transition-colors duration-300 ${
                    isCompleted ? "bg-[#21409A]" : "bg-slate-200"
                  }`}
                />
              </div>
            );
          })}

          {/* Step Nodes */}
          <div className="grid grid-cols-4 relative z-10">
            {[
              { step: 1, label: "Thông tin cơ bản" },
              { step: 2, label: "Quyết định & Tiêu chí" },
              { step: 3, label: "Giai đoạn & Thời gian" },
              { step: 4, label: "Xem lại & Hoàn tất" },
            ].map((s) => {
              const isActive = currentStep === s.step;
              const isDone = currentStep > s.step;
              const canClick =
                s.step === 1 ||
                (s.step === 2 && isStep1Valid) ||
                (s.step === 3 && isStep1Valid && isStep2Valid) ||
                (s.step === 4 && isStep1Valid && isStep2Valid && isStep3Valid);

              return (
                <button
                  key={s.step}
                  type="button"
                  disabled={!canClick && !isActive}
                  onClick={() => {
                    if (canClick) setCurrentStep(s.step);
                  }}
                  className={`group flex flex-col items-center text-center transition-all ${
                    canClick || isActive ? "cursor-pointer" : "cursor-not-allowed"
                  }`}
                >
                  <div
                    className={cn(
                      "relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all duration-200 shadow-xs",
                      isDone && "bg-emerald-600 text-white shadow-emerald-200 ring-4 ring-emerald-50 hover:bg-emerald-700",
                      isActive && "bg-[#21409A] text-white ring-4 ring-blue-100 shadow-blue-200 scale-105",
                      !isDone && !isActive && "bg-white text-slate-500 border-2 border-slate-300 ring-4 ring-white"
                    )}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4.5 w-4.5 text-white" />
                    ) : (
                      <span className={isActive ? "text-white font-bold" : "text-slate-500 font-bold"}>
                        {s.step}
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-col items-center px-0.5">
                    <span
                      className={`text-sm font-medium leading-snug transition-colors ${
                        isActive
                          ? "text-[#21409A]"
                          : isDone
                          ? "text-emerald-700"
                          : "text-slate-600"
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── STEP 1: THÔNG TIN CƠ BẢN (Bố cục input đều & cân xứng 2 cột, gộp nút điều hướng vào Card) ── */}
      {currentStep === 1 && (
        <Card className="border-slate-200/90 shadow-2xs bg-white">
          <CardContent className="space-y-2 p-4 sm:p-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
              <Layers className="h-4 w-4 text-[#21409A]" />
              <h3 className="text-sm font-bold text-slate-900">
                Bước 1: Thiết lập thông tin cơ bản đợt sáng kiến
              </h3>
            </div>

            {/* Symmetrical Balanced Grid Layout */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {/* Cột trái: Đợt sáng kiến (50%) */}
              <div className="space-y-1.5">
                <Label htmlFor="round-number" className="text-sm font-semibold text-slate-800">
                  Đợt sáng kiến <span className="text-red-500">*</span>
                </Label>
                <Select value={roundNumber} onValueChange={setRoundNumber}>
                  <SelectTrigger id="round-number" className="h-9 text-sm bg-white">
                    <SelectValue placeholder="Chọn đợt" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Đợt 1">Đợt 1</SelectItem>
                    <SelectItem value="Đợt 2">Đợt 2</SelectItem>
                    <SelectItem value="Đợt 3">Đợt 3</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Cột phải: Năm học (50%) */}
              <div className="space-y-1.5">
                <Label htmlFor="round-academic-year" className="text-sm font-semibold text-slate-800">
                  Năm học <span className="text-red-500">*</span>
                </Label>
                <Select value={academicYear} onValueChange={setAcademicYear}>
                  <SelectTrigger id="round-academic-year" className="h-9 text-sm bg-white">
                    <SelectValue placeholder="Chọn năm học" />
                  </SelectTrigger>
                  <SelectContent>
                    {academicYearOptions.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        Năm học {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Tên hiển thị đợt sáng kiến (Chiếm toàn bộ 2 cột) */}
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="round-name" className="text-sm font-semibold text-slate-800">
                  Tên hiển thị đợt sáng kiến <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="round-name"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={`${roundNumber} - Năm học ${academicYear}`}
                  className="h-9 text-xs bg-white font-medium"
                />
              </div>

              {/* Cột trái: Ngày bắt đầu đợt (50%) */}
              <div className="space-y-1.5">
                <Label htmlFor="round-start" className="text-sm font-semibold text-slate-800">
                  Ngày bắt đầu đợt <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="round-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStartDate(val);
                    if (val && phases.length > 0 && !phases[0].startDate) {
                      const updated = [...phases];
                      updated[0].startDate = val;
                      setPhases(updated);
                    }
                    if (val && endDate && endDate <= val) {
                      setEndDate(addDays(val, 30));
                    }
                  }}
                  className="h-9 text-xs bg-white"
                />
              </div>

              {/* Cột phải: Ngày kết thúc đợt (50%) */}
              <div className="space-y-1.5">
                <Label htmlFor="round-end" className="text-sm font-semibold text-slate-800">
                  Ngày kết thúc đợt <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="round-end"
                  type="date"
                  min={startDate ? addDays(startDate, 2) : undefined}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 text-xs bg-white"
                />
              </div>

              {/* Mô tả & Hướng dẫn đợt sáng kiến (Chiếm toàn bộ 2 cột) */}
              <div className="space-y-1.5 md:col-span-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="round-description" className="text-sm font-semibold text-slate-800">
                    Mô tả & Hướng dẫn đợt sáng kiến
                  </Label>
                </div>
                <Textarea
                  id="round-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Nhập thông tin mục tiêu, yêu cầu triển khai, đối tượng tham gia đăng ký đợt sáng kiến..."
                  className="bg-white text-xs resize-none"
                />
              </div>
            </div>

            {/* ── Nút điều hướng gộp trực tiếp vào bên trong Card ── */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 mt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onCancel}
                className="h-8 text-xs text-slate-500 hover:text-slate-700"
              >
                Hủy bỏ
              </Button>

              <div className="flex items-center gap-3">
                {!isStep1Valid && (startDate || endDate || customName) && (
                  <span className="text-[11px] text-amber-600 font-medium flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    {step1Errors[0]}
                  </span>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={handleNextStep}
                  disabled={!isStep1Valid}
                  className="h-8 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-semibold text-xs gap-1.5 shadow-2xs px-4 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Tiếp theo
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* ── STEP 2: QUYẾT ĐỊNH & TIÊU CHÍ (100 ĐIỂM) ──────────────────────────── */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {currentStep === 2 && (
        <div className="space-y-3">
          {/* Section A: Quyết định ban hành */}
          <Card className="border-slate-200/90 shadow-2xs bg-white">
            <CardContent className="space-y-3 p-3.5 sm:p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-[#21409A]" />
                  <h3 className="text-base font-bold text-slate-900">
                    A. Thông tin quyết định ban hành & tham chiếu
                  </h3>
                </div>

                {/* Tham chiếu từ đợt trước */}
                <div className="w-full sm:w-80">
                  <Select
                    value={selectedRefDecision}
                    onValueChange={handleSelectReference}
                  >
                    <SelectTrigger className="h-9 bg-blue-50/50 text-xs border-blue-200 text-[#21409A] font-medium">
                      <SelectValue placeholder="Chọn quyết định mẫu để tham chiếu..." />
                    </SelectTrigger>
                    <SelectContent>
                      {(library.data ?? []).map((ref) => (
                        <SelectItem key={ref.id} value={ref.id}>
                          {ref.decisionNumber} - {ref.title.slice(0, 32)}...
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-800">
                    Số quyết định <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    value={decisionNumber}
                    onChange={(e) => setDecisionNumber(e.target.value)}
                    placeholder="VD: 142/QĐ-ĐHCN"
                    className="bg-white"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-semibold text-slate-800">
                    Tên quyết định <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    value={decisionTitle}
                    onChange={(e) => setDecisionTitle(e.target.value)}
                    placeholder="VD: Quyết định ban hành Quy chế về hoạt động sáng kiến..."
                    className="bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-800">
                    Ngày ban hành
                  </Label>
                  <Input
                    type="date"
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className="bg-white"
                  />
                </div>

                {/* File PDF Quyết định */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-800">
                    File PDF Quyết định đính kèm
                  </Label>
                  <div className="flex items-center gap-3">
                    <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors">
                      <Upload className="h-4 w-4 text-[#21409A]" />
                      <span className="truncate">
                        {decisionFile ? decisionFile.name : "Tải lên file PDF quyết định"}
                      </span>
                      <input
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0]) setDecisionFile(e.target.files[0]);
                        }}
                      />
                    </label>
                    {decisionFile && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-400 hover:text-red-600"
                        onClick={() => setDecisionFile(null)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* B. Nội dung hướng dẫn (Điều 4) - Rich Text Word Mini Editor */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Nội dung hướng dẫn tiêu chuẩn công nhận (Điều 4)
                  </Label>
                </div>
                <WordMiniEditor
                  value={contentGuide}
                  onChange={setContentGuide}
                  placeholder="Soạn thảo nội dung quy định, điều 4 tiêu chuẩn công nhận..."
                  onSuggest={() => {
                    setContentGuide(library.data?.find(r => r.id === selectedRefDecision)?.contentGuide ?? contentGuide);
                    toast.success(COMMON_UI_MESSAGES.roundGuideTemplateLoaded);
                  }}
                  suggestLabel="Gợi ý từ quyết định trước"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white"><CardContent className="space-y-4 p-4 sm:p-6">
            <h3 className="font-semibold text-[#21409A]">Thang điểm của đợt</h3>
            <p className="text-sm text-slate-600">Mỗi đợt lưu một bản sao riêng. Điều chỉnh ở đây chỉ áp dụng cho đợt này.</p>
            {library.isError && <p role="alert" className="text-red-700">Không tải được thư viện bộ điểm. <button type="button" onClick={() => library.refetch()}>Thử lại</button></p>}
            <ScoringCriteriaEditor passingScore={passingScore} onPassingScore={setPassingScore}
              criteria={criteriaList.map(c => ({name:c.name,maxScore:c.maxScore,scoringMode:c.scoringMode ?? "SUM",subCriteriaRequests:c.subCriteria.map(child => ({name:child.name,maxScore:child.maxScore}))}))}
              onChange={criteria => setCriteriaList(criteria.map((c,i) => ({id:`crit-${i}`,code:String(i+1),name:c.name,maxScore:c.maxScore,scoringMode:c.scoringMode,subCriteria:(c.subCriteriaRequests ?? []).map((child,j) => ({...child,id:`sub-${i}-${j}`,code:`${i+1}.${j+1}`}))})))} />
              {/* ── Nút điều hướng gộp trực tiếp vào bên trong Card ── */}
              <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 mt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePrevStep}
                  className="h-8 gap-1.5 text-xs font-medium"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Quay lại bước 1
                </Button>

                <div className="flex items-center gap-3">
                  {!isStep2Valid && (
                    <span className="text-[11px] text-amber-600 font-medium flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      {step2Errors[0]}
                    </span>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleNextStep}
                    disabled={!isStep2Valid}
                    className="h-8 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-semibold text-xs gap-1.5 shadow-2xs px-4 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Tiếp theo
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* ── STEP 3: GIAI ĐOẠN & THỜI GIAN (2 CỘT) ──────────────────────────────── */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {currentStep === 3 && (
        <Card className="border-slate-200/90 shadow-2xs bg-white">
          <CardContent className="space-y-3 p-3.5 sm:p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="h-5 w-5 text-[#21409A]" />
                  Bước 3: Thiết lập các giai đoạn & dòng thời gian
                </h3>
                <p className="mt-1 text-sm text-slate-700">
                  Thời gian giai đoạn phải nằm trong khung thời gian của đợt sáng kiến (
                  {startDate ? format(new Date(startDate), "dd/MM/yyyy") : "?"} đến{" "}
                  {endDate ? format(new Date(endDate), "dd/MM/yyyy") : "?"}).
                </p>
              </div>

            </div>

            <RoundPhaseEditor
              phases={phases}
              selectedIndex={selectedPhaseIndex}
              startDate={startDate}
              endDate={endDate}
              errors={step3Errors}
              onSelect={setSelectedPhaseIndex}
              onChange={setPhases}
              onAdd={handleAddPhase}
            />

            {/* ── Nút điều hướng gộp trực tiếp vào bên trong Card ── */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 mt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrevStep}
                className="h-8 gap-1.5 text-xs font-medium"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quay lại bước 2
              </Button>

              <div className="flex items-center gap-3">
                {!isStep3Valid && (
                  <span className="text-[11px] text-amber-600 font-medium flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    {step3Errors[0]}
                  </span>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={handleNextStep}
                  disabled={!isStep3Valid}
                  className="h-8 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-semibold text-xs gap-1.5 shadow-2xs px-4 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Tiếp theo
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* ── STEP 4: XEM LẠI & XUẤT BẢN ─────────────────────────────────────────── */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {currentStep === 4 && (
        <Card className="border-slate-200/90 shadow-2xs bg-white">
          <CardContent className="space-y-3 p-3.5 sm:p-4">
            <div className="flex items-center gap-2 border-b pb-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Bước 4: Xem lại & Xác nhận thông tin đợt sáng kiến
                </h3>
              </div>
            </div>

            {/* General Info Card */}
            <div className="rounded-xl border border-blue-100 bg-blue-50/30 p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                    Thông tin chung
                  </span>
                  <h4 className="text-lg font-bold text-slate-900 mt-0.5">
                    {effectiveName}
                  </h4>
                </div>
                <Badge className="bg-[#21409A] text-white">
                  Năm học: {academicYear}
                </Badge>
              </div>

              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 text-slate-700">
                <div>
                  Thời gian triển khai:{" "}
                  <strong>
                    {startDate ? format(new Date(startDate), "dd/MM/yyyy") : "?"} —{" "}
                    {endDate ? format(new Date(endDate), "dd/MM/yyyy") : "?"}
                  </strong>
                </div>
                {description && (
                  <div className="col-span-full text-slate-600 italic">
                    "{description}"
                  </div>
                )}
              </div>
            </div>

            {/* Decision & Criteria Card */}
            <div className="rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Quyết định ban hành & Thang điểm
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  Tổng điểm: {totalScore} / 100 điểm
                </span>
              </div>

              <div className="text-xs text-slate-700 space-y-1">
                <p>
                  Số quyết định: <strong>{decisionNumber}</strong>
                  {decisionTitle && ` — ${decisionTitle}`}
                </p>
                {issuedDate && (
                  <p>
                    Ngày ban hành:{" "}
                    <strong>{format(new Date(issuedDate), "dd/MM/yyyy")}</strong>
                  </p>
                )}
              </div>

              {/* Criteria Summary List */}
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-semibold text-slate-500 uppercase">
                  Bảng tiêu chí thẩm định:
                </p>
                <div className="space-y-1.5">
                  {criteriaList.map((crit, idx) => (
                    <div
                      key={crit.id}
                      className="flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100"
                    >
                      <span className="font-semibold text-slate-800">
                        {idx + 1}. {crit.name}
                      </span>
                      <span className="font-bold text-[#21409A]">
                        {crit.maxScore} điểm ({crit.subCriteria.length} mức)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Timeline Stages Summary */}
            <div className="rounded-xl border border-slate-200 p-5 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Các giai đoạn triển khai ({phases.length})
              </span>

              <div className="divide-y divide-slate-100">
                {phases.map((p, idx) => (
                  <div
                    key={p.id || idx}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between py-2.5 gap-1 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-[#21409A]">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-slate-800">{p.name}</span>
                    </div>

                    <div className="flex items-center gap-3 text-slate-500">
                      <span>
                        {p.startDate ? format(new Date(p.startDate), "dd/MM") : "?"} —{" "}
                        {p.endDate ? format(new Date(p.endDate), "dd/MM/yyyy") : "?"}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {p.phaseType}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Nút điều hướng gộp trực tiếp vào bên trong Card ── */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 mt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrevStep}
                className="h-8 gap-1.5 text-xs font-medium"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quay lại bước 3
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSubmitRound}
                  disabled={isSubmitting}
                  className="h-9 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-semibold text-sm gap-1.5 px-4"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isEditMode ? (
                    <Save className="h-3.5 w-3.5" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  {isEditMode ? "Lưu thay đổi" : "Tạo đợt"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      {confirmDialog}
    </div>
  );
}
