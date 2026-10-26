import { useState, useEffect, useMemo, useRef } from "react";
import { format } from "date-fns";
import {
  CalendarRange,
  CheckCircle2,
  Sparkles,
  FileText,
  AlertCircle,
  AlertTriangle,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Save,
  RotateCcw,
  Check,
  Upload,
  Info,
  Layers,
  FileCheck2,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WordMiniEditor } from "./WordMiniEditor";
import {
  useCreateInnovationRound,
  useUpdateInnovationRound,
  useInnovationRoundDetail,
  useInnovationRounds,
} from "../hooks/useInnovationRounds";
import type {
  InnovationRoundCreationRequest,
  PhaseType,
  ReviewCouncilLevel,
} from "@/services/innovationRound.types";
import { toast } from "sonner";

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
  subCriteria: SubCriterionState[];
}

const DEFAULT_CRITERIA_LIST: CriterionState[] = [
  {
    id: "crit-1",
    code: "1",
    name: "Tính mới của sáng kiến",
    maxScore: 30,
    subCriteria: [
      {
        id: "crit-1-1",
        code: "1.1",
        name: "Hoàn toàn mới, lần đầu tiên được áp dụng tại đơn vị và có khả năng áp dụng tại một số đơn vị.",
        maxScore: 30,
      },
      {
        id: "crit-1-2",
        code: "1.2",
        name: "Hoàn toàn mới, được áp dụng lần đầu tiên tại đơn vị.",
        maxScore: 20,
      },
      {
        id: "crit-1-3",
        code: "1.3",
        name: "Có cải tiến so với giải pháp trước đây.",
        maxScore: 10,
      },
    ],
  },
  {
    id: "crit-2",
    code: "2",
    name: "Tính khả thi của sáng kiến",
    maxScore: 30,
    subCriteria: [
      {
        id: "crit-2-1",
        code: "2.1",
        name: "Phù hợp với điều kiện thực hiện nhiệm vụ của đơn vị tại thời điểm đưa ra sáng kiến và có khả năng áp dụng ngay tại một số đơn vị trong và ngoài Nhà trường.",
        maxScore: 30,
      },
      {
        id: "crit-2-2",
        code: "2.2",
        name: "Phù hợp với điều kiện thực hiện nhiệm vụ của đơn vị tại thời điểm đưa ra sáng kiến và có khả năng áp dụng ngay tại đơn vị và một số đơn vị trong Nhà trường.",
        maxScore: 20,
      },
      {
        id: "crit-2-3",
        code: "2.3",
        name: "Có khả năng áp dụng trong phạm vi đơn vị.",
        maxScore: 10,
      },
    ],
  },
  {
    id: "crit-3",
    code: "3",
    name: "Tính hiệu quả của sáng kiến",
    maxScore: 40,
    subCriteria: [
      {
        id: "crit-3-1",
        code: "3.1",
        name: "Đã áp dụng và mang lại hiệu quả tại đơn vị và có khả năng mang lại hiệu quả cho các đơn vị khác đáp ứng đủ các điều kiện áp dụng.",
        maxScore: 40,
      },
      {
        id: "crit-3-2",
        code: "3.2",
        name: "Đã áp dụng và mang lại hiệu quả tại đơn vị.",
        maxScore: 30,
      },
      {
        id: "crit-3-3",
        code: "3.3",
        name: "Đã áp dụng thử và mang lại hiệu quả tại đơn vị.",
        maxScore: 20,
      },
      {
        id: "crit-3-4",
        code: "3.4",
        name: "Có khả năng mang lại hiệu quả nếu được áp dụng tại đơn vị.",
        maxScore: 10,
      },
    ],
  },
];

// Sample past decision references
const REFERENCE_DECISIONS = [
  {
    id: "ref-1",
    decisionNumber: "142/QĐ-ĐHCN",
    title: "Quy định về hoạt động sáng kiến Trường ĐHCN TP.HCM năm học 2024-2025",
    issuedDate: "2024-09-01",
    contentGuide: `<p><strong>Điều 4. Tiêu chuẩn công nhận sáng kiến</strong></p>
<p>1. Sáng kiến được công nhận phải đáp ứng đầy đủ các điều kiện sau:</p>
<ul>
  <li><strong>Tính mới:</strong> Không trùng lặp với các giải pháp đã được công nhận trước đó; không bị trùng lặp trong phạm vi Nhà trường.</li>
  <li><strong>Tính khả thi:</strong> Đã được áp dụng hoặc áp dụng thử thành công tại đơn vị, có khả năng nhân rộng trong và ngoài trường.</li>
  <li><strong>Tính hiệu quả:</strong> Mang lại lợi ích kinh tế - xã hội, nâng cao chất lượng giảng dạy, nghiên cứu khoa học hoặc quản lý công tác.</li>
</ul>`,
  },
  {
    id: "ref-2",
    decisionNumber: "89/QĐ-ĐHCN",
    title: "Ban hành Quy chế xét duyệt giải pháp công tác & sáng kiến kỹ thuật năm 2023-2024",
    issuedDate: "2023-08-15",
    contentGuide: `<p><strong>Điều 4. Tiêu chuẩn và điều kiện công nhận</strong></p>
<p>Sáng kiến tham gia xét duyệt phải có hồ sơ mô tả rõ ràng giải pháp cũ, nhược điểm, giải pháp mới thay thế và minh chứng số liệu hiệu quả đạt được tại đơn vị.</p>`,
  },
];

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

interface PhaseItemState {
  id: string;
  name: string;
  phaseType: PhaseType;
  reviewCouncilLevel: ReviewCouncilLevel;
  startDate: string;
  endDate: string;
  description: string;
  isDeadline: boolean;
  allowLateSubmission: boolean;
}

interface RoundCreateWizardProps {
  editingRoundId?: string;
  onSuccess: (savedRoundId?: string) => void;
  onCancel: () => void;
}

export function RoundCreateWizard({ editingRoundId, onSuccess, onCancel }: RoundCreateWizardProps) {
  const isEditMode = !!editingRoundId;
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
    () => initialDraft?.decisionNumber || "142/QĐ-ĐHCN"
  );
  const [decisionTitle, setDecisionTitle] = useState<string>(
    () => initialDraft?.decisionTitle || "Ban hành Quy định về hoạt động sáng kiến Trường ĐHCN TP.HCM"
  );
  const [issuedDate, setIssuedDate] = useState<string>(() => initialDraft?.issuedDate || "");
  const [decisionFile, setDecisionFile] = useState<File | null>(null);
  const [contentGuide, setContentGuide] = useState<string>(
    () => initialDraft?.contentGuide || REFERENCE_DECISIONS[0].contentGuide
  );
  const [criteriaList, setCriteriaList] = useState<CriterionState[]>(
    () => initialDraft?.criteriaList || DEFAULT_CRITERIA_LIST
  );

  // ── Step 3 Form States: Mặc định chỉ có 1 giai đoạn, người dùng tùy chọn thêm ──
  const [phases, setPhases] = useState<PhaseItemState[]>(
    () =>
      initialDraft?.phases || [
        {
          id: "phase-1",
          name: "Giai đoạn 1: Nộp hồ sơ và đăng ký sáng kiến",
          phaseType: "SUBMISSION",
          reviewCouncilLevel: "KHOA",
          startDate: "",
          endDate: "",
          description:
            "Tác giả hoàn thiện thuyết minh mô tả giải pháp, đính kèm minh chứng và nộp trực tuyến.",
          isDeadline: true,
          allowLateSubmission: false,
        },
      ]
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
      if (decision.contentGuide) setContentGuide(decision.contentGuide);
      if (decision.scoringCriteria && decision.scoringCriteria.length > 0) {
        setCriteriaList(
          decision.scoringCriteria.map((c, i) => ({
            id: c.id || `crit-${i + 1}`,
            code: String(i + 1),
            name: c.name,
            maxScore: c.maxScore,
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
          isDeadline: p.deadline !== undefined ? !!p.deadline : !!(p as any).isDeadline,
          allowLateSubmission: !!p.allowLateSubmission,
        }))
      );
    }
    toast.success(`Đã tải dữ liệu của đợt "${round?.name || ""}" để chỉnh sửa.`);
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
      toast.info(`Phát hiện năm học ${academicYear} đã có Đợt 1, hệ thống tự động chọn "Đợt 2".`);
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
        toast.info("Đã khôi phục dữ liệu bản nháp từ bộ nhớ trình duyệt.");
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
    phases,
    currentStep,
  ]);

  const handleClearDraft = () => {
    if (confirm("Bạn có chắc muốn xóa toàn bộ bản nháp và nhập lại từ đầu?")) {
      localStorage.removeItem(LOCAL_STORAGE_DRAFT_KEY);
      setCustomName("");
      setStartDate("");
      setEndDate("");
      setDescription("");
      setDecisionNumber("142/QĐ-ĐHCN");
      setDecisionTitle("Ban hành Quy định về hoạt động sáng kiến Trường ĐHCN TP.HCM");
      setIssuedDate("");
      setContentGuide(REFERENCE_DECISIONS[0].contentGuide);
      setCriteriaList(DEFAULT_CRITERIA_LIST);
      setPhases([
        {
          id: "phase-1",
          name: "Giai đoạn 1: Nộp hồ sơ và đăng ký sáng kiến",
          phaseType: "SUBMISSION",
          reviewCouncilLevel: "KHOA",
          startDate: "",
          endDate: "",
          description:
            "Tác giả hoàn thiện thuyết minh mô tả giải pháp, đính kèm minh chứng và nộp trực tuyến.",
          isDeadline: true,
          allowLateSubmission: false,
        },
      ]);
      setSelectedPhaseIndex(0);
      setCurrentStep(1);
      toast.info("Đã xóa dữ liệu nháp");
    }
  };

  // ── Score Calculation ──
  const totalScore = useMemo(() => {
    return criteriaList.reduce((acc, c) => acc + (Number(c.maxScore) || 0), 0);
  }, [criteriaList]);

  const isScoreValid = totalScore === 100;

  // ── Validation Rules for Each Step ──
  const step1Errors = useMemo(() => {
    const errors: string[] = [];
    if (!customName.trim() && !roundNumber) errors.push("Tên đợt sáng kiến");
    if (!academicYear) errors.push("Năm học");
    if (!startDate) errors.push("Ngày bắt đầu đợt");
    if (!endDate) errors.push("Ngày kết thúc đợt");
    if (startDate && endDate && new Date(endDate) <= new Date(startDate)) {
      errors.push("Ngày kết thúc đợt phải diễn ra sau ngày bắt đầu");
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

      // Each sub-criterion level must not exceed parent criterion maxScore
      crit.subCriteria.forEach((sub, sIdx) => {
        const subScore = Number(sub.maxScore) || 0;
        if (subScore > critMax) {
          errors.push({
            critIdx: cIdx,
            critName: crit.name || `Tiêu chí ${cIdx + 1}`,
            message: `Tiêu chí ${cIdx + 1} ("${crit.name || "Chưa đặt tên"}"): Mức con ${cIdx + 1}.${sIdx + 1} (${subScore}đ) vượt quá điểm tối đa (${critMax}đ)`,
          });
        }
      });
    });

    return errors;
  }, [criteriaList]);

  const step2Errors = useMemo(() => {
    const errors: string[] = [];
    if (!decisionNumber.trim()) errors.push("Số quyết định pháp lý");
    if (!decisionTitle.trim()) errors.push("Trích yếu quyết định");
    if (!issuedDate) errors.push("Ngày ban hành quyết định");
    if (totalScore !== 100) {
      errors.push(`Tổng điểm tiêu chí phải đạt đúng 100 điểm (hiện tại: ${totalScore}/100đ)`);
    }
    if (criteriaList.length === 0) {
      errors.push("Cần ít nhất 1 tiêu chí đánh giá");
    }
    const emptyCrit = criteriaList.find((c) => !c.name.trim() || c.maxScore <= 0);
    if (emptyCrit) {
      errors.push("Tất cả tiêu chí đánh giá phải có tên và điểm tối đa > 0");
    }

    // Add sub-criteria errors
    subCriteriaValidationErrors.forEach((err) => {
      errors.push(err.message);
    });

    return errors;
  }, [decisionNumber, decisionTitle, issuedDate, totalScore, criteriaList, subCriteriaValidationErrors]);

  const isStep2Valid = step2Errors.length === 0;

  const step3Errors = useMemo(() => {
    const errors: string[] = [];
    if (phases.length === 0) {
      errors.push("Đợt sáng kiến cần có ít nhất 1 giai đoạn");
      return errors;
    }
    const rStart = startDate ? new Date(startDate) : null;
    const rEnd = endDate ? new Date(endDate) : null;

    for (let i = 0; i < phases.length; i++) {
      const p = phases[i];
      const prefix = `GĐ ${i + 1} ("${p.name || "Chưa đặt tên"}")`;
      if (!p.name.trim()) errors.push(`${prefix}: Chưa nhập tên giai đoạn`);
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
        if (p.startDate < phases[i - 1].endDate) {
          errors.push(`${prefix}: Ngày bắt đầu trước ngày kết thúc của GĐ ${i}`);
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

  // ── Smart Phase Date Propagation Handlers ──
  const handlePhaseStartDateChange = (val: string) => {
    const updated = [...phases];
    let currEnd = updated[selectedPhaseIndex].endDate;
    if (currEnd && currEnd < val) {
      currEnd = val;
    }
    updated[selectedPhaseIndex] = {
      ...updated[selectedPhaseIndex],
      startDate: val,
      endDate: currEnd,
    };
    setPhases(updated);
  };

  const handlePhaseEndDateChange = (val: string) => {
    const updated = [...phases];
    updated[selectedPhaseIndex] = {
      ...updated[selectedPhaseIndex],
      endDate: val,
    };

    // Smart date propagation: Giai đoạn kế tiếp tự động bắt đầu từ ngày hôm sau!
    if (val && selectedPhaseIndex + 1 < updated.length) {
      const nextStart = addDays(val, 1);
      const nextPhase = updated[selectedPhaseIndex + 1];
      let nextEnd = nextPhase.endDate;

      if (!nextEnd || nextEnd < nextStart) {
        nextEnd = addDays(nextStart, 14);
        if (endDate && nextEnd > endDate) {
          nextEnd = endDate;
        }
      }

      updated[selectedPhaseIndex + 1] = {
        ...nextPhase,
        startDate: nextStart,
        endDate: nextEnd,
      };
      toast.info(
        `Đã tự động đặt ngày bắt đầu Giai đoạn ${selectedPhaseIndex + 2} là ${format(
          new Date(nextStart),
          "dd/MM/yyyy"
        )}.`
      );
    }

    setPhases(updated);
  };

  const handleAddPhase = () => {
    const newIndex = phases.length + 1;
    const lastPhase = phases[phases.length - 1];
    let newStart = startDate || "";
    let newEnd = endDate || "";

    if (lastPhase?.endDate) {
      newStart = addDays(lastPhase.endDate, 1);
      if (endDate && newStart > endDate) {
        newStart = endDate;
      }
      newEnd = addDays(newStart, 14);
      if (endDate && newEnd > endDate) {
        newEnd = endDate;
      }
    }

    const defaultType: PhaseType =
      newIndex === 2 ? "SCORING" : newIndex === 3 ? "ANNOUNCEMENT" : "SUBMISSION";
    const defaultNames: Record<number, string> = {
      2: "Giai đoạn 2: Chấm điểm & Thẩm định sáng kiến",
      3: "Giai đoạn 3: Họp hội đồng & Công bố quyết định",
    };

    setPhases([
      ...phases,
      {
        id: `phase-${Date.now()}`,
        name: defaultNames[newIndex] || `Giai đoạn ${newIndex}: Tên giai đoạn mới`,
        phaseType: defaultType,
        reviewCouncilLevel: newIndex === 2 ? "KHOA" : newIndex === 3 ? "TRUONG" : "KHOA",
        startDate: newStart,
        endDate: newEnd,
        description: "",
        isDeadline: false,
        allowLateSubmission: false,
      },
    ]);
    setSelectedPhaseIndex(phases.length);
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
    const found = REFERENCE_DECISIONS.find((d) => d.id === refId);
    if (found) {
      setDecisionNumber(found.decisionNumber);
      setDecisionTitle(found.title);
      setIssuedDate(found.issuedDate);
      setContentGuide(found.contentGuide);
      setCriteriaList(DEFAULT_CRITERIA_LIST);
      toast.success(`Đã tự động điền thông tin từ quyết định ${found.decisionNumber}`);
    }
  };

  // ── Submit Round (Either Draft or Open) ──
  const handleSubmitRound = (status: "DRAFT" | "OPEN") => {
    const payload: InnovationRoundCreationRequest = {
      name: effectiveName,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      description: description || undefined,
      academicYear: academicYear || undefined,
      acedamicYear: academicYear || undefined,
      innovationRoundStatus: status,
      innovationDecisionRequest: decisionNumber
        ? {
            decisionNumber,
            title: decisionTitle,
            issuedDate: issuedDate || undefined,
            contentGuide,
            scoringCriteriaRequests: criteriaList.map((c) => ({
              name: c.name,
              maxScore: c.maxScore,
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
        reviewCouncilLevel: p.reviewCouncilLevel,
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
        toast.error("Đợt sáng kiến đã kích hoạt/mở, không thể chỉnh sửa!");
        return;
      }
      updateRound(
        { id: editingRoundId, body: payload },
        {
          onSuccess: () => {
            toast.success(
              status === "DRAFT"
                ? "Đã lưu thay đổi đợt sáng kiến (Trạng thái bản nháp)"
                : "Cập nhật đợt sáng kiến thành công!"
            );
            onSuccess(editingRoundId);
          },
          onError: (err: any) => {
            toast.error(
              err.response?.data?.message || "Cập nhật đợt sáng kiến thất bại. Vui lòng kiểm tra lại."
            );
          },
        }
      );
      return;
    }

    createRound(payload, {
      onSuccess: (res) => {
        localStorage.removeItem(LOCAL_STORAGE_DRAFT_KEY);
        toast.success(
          status === "DRAFT"
            ? "Đã lưu đợt sáng kiến thành bản nháp"
            : "Tạo và xuất bản đợt sáng kiến thành công!"
        );
        onSuccess(res.data.result?.innovationRound?.id);
      },
      onError: (err: any) => {
        toast.error(
          err.response?.data?.message || "Tạo đợt sáng kiến thất bại. Vui lòng kiểm tra lại."
        );
      },
    });
  };

  if (isEditMode && isLoadingDetail) {
    return (
      <div className="flex flex-col items-center justify-center p-16 bg-white rounded-xl border border-gray-200">
        <Loader2 className="h-8 w-8 text-[#21409A] animate-spin mb-3" />
        <p className="text-sm font-semibold text-gray-700">Đang tải dữ liệu đợt sáng kiến để chỉnh sửa...</p>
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
            <h3 className="font-bold text-base text-gray-900">Không thể chỉnh sửa đợt sáng kiến này</h3>
            <p className="text-sm text-gray-700 leading-relaxed">
              Đợt sáng kiến <strong>&quot;{editDetail.innovationRound.name}&quot;</strong> hiện đang ở trạng thái{" "}
              <Badge variant="outline" className="font-bold text-blue-800 bg-blue-50 border-blue-200 ml-1">
                {editDetail.innovationRound.innovationRoundStatus === "OPEN"
                  ? "Đang mở"
                  : editDetail.innovationRound.innovationRoundStatus === "ACTIVE"
                  ? "Đang hoạt động"
                  : editDetail.innovationRound.innovationRoundStatus === "COMPLETED"
                  ? "Đã hoàn thành"
                  : editDetail.innovationRound.innovationRoundStatus}
              </Badge>
              .
            </p>
            <p className="text-xs text-amber-800 bg-amber-100/80 p-3 rounded-lg border border-amber-200/80 leading-relaxed">
              Theo quy định, một khi đợt sáng kiến đã được kích hoạt mở, toàn bộ thông tin về đợt, quyết định pháp lý, tiêu chuẩn đánh giá và các giai đoạn triển khai sẽ được khóa để đảm bảo tính minh bạch. Chỉ các đợt ở trạng thái <strong>Bản nháp (DRAFT)</strong> mới được phép chỉnh sửa.
            </p>
            <div className="pt-3">
              <Button
                type="button"
                onClick={onCancel}
                className="bg-[#21409A] hover:bg-[#21409A]/90 text-white text-xs h-8 px-4"
              >
                <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                Quay lại danh sách đợt sáng kiến
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5 pb-6">
      {/* ── 1. Top: Stepper Navigation Bar with Tick Xanh, Subtitle & Quick Actions ── */}
      <div className="rounded-xl border border-gray-200/90 bg-white px-3.5 py-2.5 shadow-2xs">
        {/* Top header row: Title, Subtitle, Step progress + Draft tools + Next Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2 mb-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-gray-900">
                {isEditMode ? `Chỉnh Sửa Đợt: ${effectiveName}` : "Tạo Đợt Sáng Kiến Mới"}
              </h3>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#21409A] border border-blue-100">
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
            <p className="text-[11px] text-gray-500 mt-0.5">
              {isEditMode
                ? "Cập nhật thông tin đợt, quyết định pháp lý, tiêu chuẩn đánh giá và các giai đoạn thực tế"
                : "Thiết lập thông tin đợt, quyết định pháp lý, thang điểm 100 và các giai đoạn"}
            </p>
          </div>

          {/* Quick Actions (Draft + Next) */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCancel}
              className="h-7 px-2 text-xs text-gray-600 hover:text-gray-900 gap-1 border border-gray-200"
              title={isEditMode ? "Hủy chỉnh sửa và quay lại" : "Quay lại danh sách"}
            >
              <ArrowLeft className="h-3 w-3" />
              {isEditMode ? "Hủy chỉnh sửa" : "Quay lại"}
            </Button>

            {!isEditMode && lastSavedTime && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-medium border border-emerald-200">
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
                className="h-7 px-2 text-xs text-gray-500 hover:text-red-600 gap-1"
                title="Xóa dữ liệu nháp đã lưu trên máy"
              >
                <RotateCcw className="h-3 w-3" />
                Làm lại
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSubmitRound("DRAFT")}
              disabled={isSubmitting}
              className="h-7 px-2.5 border-amber-300 bg-amber-50/70 text-xs font-semibold text-amber-800 hover:bg-amber-100 gap-1"
            >
              <Save className="h-3 w-3" />
              {isEditMode ? "Lưu bản nháp" : "Lưu nháp"}
            </Button>

            {/* Quick Next Button on top bar */}
            {currentStep < 4 ? (
              <Button
                type="button"
                size="sm"
                onClick={handleNextStep}
                disabled={!isCurrentStepValid}
                className="h-7 px-3 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-semibold text-xs gap-1 shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Tiếp theo
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => handleSubmitRound("OPEN")}
                disabled={isSubmitting}
                className="h-7 px-3 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-bold text-xs gap-1 shadow-2xs"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : isEditMode ? (
                  <Save className="h-3 w-3" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                {isEditMode ? "Lưu thay đổi" : "Xuất bản đợt"}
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
                    isCompleted ? "bg-[#21409A]" : "bg-gray-200"
                  }`}
                />
              </div>
            );
          })}

          {/* Step Nodes */}
          <div className="grid grid-cols-4 relative z-10">
            {[
              { step: 1, label: "Thông tin cơ bản", desc: "Tên đợt, năm học & thời gian" },
              { step: 2, label: "Quyết định & Tiêu chí", desc: "Thang điểm 100 & Điều 4" },
              { step: 3, label: "Giai đoạn & Thời gian", desc: "Dòng thời gian các giai đoạn" },
              { step: 4, label: "Xem lại & Hoàn tất", desc: "Kiểm tra & xuất bản đợt" },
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
                      !isDone && !isActive && "bg-white text-gray-500 border-2 border-gray-300 ring-4 ring-white"
                    )}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4.5 w-4.5 text-white" />
                    ) : (
                      <span className={isActive ? "text-white font-bold" : "text-gray-500 font-bold"}>
                        {s.step}
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-col items-center px-0.5">
                    <span
                      className={`text-xs font-bold leading-tight transition-colors ${
                        isActive
                          ? "text-[#21409A]"
                          : isDone
                          ? "text-emerald-700"
                          : "text-gray-400"
                      }`}
                    >
                      {s.label}
                    </span>
                    <span
                      className={`hidden md:inline-block text-[10px] mt-0.5 leading-tight ${
                        isActive ? "text-gray-500" : "text-gray-400"
                      }`}
                    >
                      {s.desc}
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
        <Card className="border-gray-200/90 shadow-2xs bg-white">
          <CardContent className="space-y-2 p-4 sm:p-5">
            <div className="flex items-center gap-2 border-b border-gray-100 pb-2.5">
              <Sparkles className="h-4 w-4 text-[#21409A]" />
              <h3 className="text-sm font-bold text-gray-900">
                Bước 1: Thiết lập thông tin cơ bản đợt sáng kiến
              </h3>
              <span className="text-xs text-gray-400">• Điền thông tin thời gian & định danh đợt</span>
            </div>

            {/* Symmetrical Balanced Grid Layout */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {/* Cột trái: Đợt sáng kiến (50%) */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-800">
                  Đợt sáng kiến <span className="text-red-500">*</span>
                </Label>
                <Select value={roundNumber} onValueChange={setRoundNumber}>
                  <SelectTrigger className="h-9 text-xs bg-white">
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
                <Label className="text-xs font-semibold text-gray-800">
                  Năm học <span className="text-red-500">*</span>
                </Label>
                <Select value={academicYear} onValueChange={setAcademicYear}>
                  <SelectTrigger className="h-9 text-xs bg-white">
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
                <Label className="text-xs font-semibold text-gray-800">
                  Tên hiển thị đợt sáng kiến <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={`${roundNumber} - Năm học ${academicYear}`}
                  className="h-9 text-xs bg-white font-medium"
                />
              </div>

              {/* Cột trái: Ngày bắt đầu đợt (50%) */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-800">
                  Ngày bắt đầu đợt <span className="text-red-500">*</span>
                </Label>
                <Input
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
                <Label className="text-xs font-semibold text-gray-800">
                  Ngày kết thúc đợt <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="date"
                  min={startDate ? addDays(startDate, 1) : undefined}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 text-xs bg-white"
                />
              </div>

              {/* Mô tả & Hướng dẫn đợt sáng kiến (Chiếm toàn bộ 2 cột) */}
              <div className="space-y-1.5 md:col-span-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-gray-800">
                    Mô tả & Hướng dẫn đợt sáng kiến
                  </Label>
                  <span className="text-[11px] text-gray-400">Mục tiêu, điều kiện & đối tượng tham gia</span>
                </div>
                <Textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Nhập thông tin mục tiêu, yêu cầu triển khai, đối tượng tham gia đăng ký đợt sáng kiến..."
                  className="bg-white text-xs resize-none"
                />
              </div>
            </div>

            {/* ── Nút điều hướng gộp trực tiếp vào bên trong Card ── */}
            <div className="flex items-center justify-between border-t border-gray-100 pt-3.5 mt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onCancel}
                className="h-8 text-xs text-gray-500 hover:text-gray-700"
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
          <Card className="border-gray-200/90 shadow-2xs bg-white">
            <CardContent className="space-y-3 p-3.5 sm:p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-[#21409A]" />
                  <h3 className="text-base font-bold text-gray-900">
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
                      {REFERENCE_DECISIONS.map((ref) => (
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
                  <Label className="text-xs font-semibold text-gray-800">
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
                  <Label className="text-xs font-semibold text-gray-800">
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
                  <Label className="text-xs font-semibold text-gray-800">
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
                  <Label className="text-xs font-semibold text-gray-800">
                    File PDF Quyết định đính kèm
                  </Label>
                  <div className="flex items-center gap-3">
                    <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50/60 px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors">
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
                        className="h-8 w-8 text-gray-400 hover:text-red-600"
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
                  <Label className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                    Nội dung hướng dẫn tiêu chuẩn công nhận (Điều 4)
                  </Label>
                </div>
                <WordMiniEditor
                  value={contentGuide}
                  onChange={setContentGuide}
                  placeholder="Soạn thảo nội dung quy định, điều 4 tiêu chuẩn công nhận..."
                  onSuggest={() => {
                    setContentGuide(REFERENCE_DECISIONS[0].contentGuide);
                    toast.success("Đã nạp nội dung mẫu Điều 4 từ quyết định trước");
                  }}
                  suggestLabel="Gợi ý từ quyết định trước"
                />
              </div>
            </CardContent>
          </Card>

          {/* Section B: Thang điểm đánh giá sáng kiến (100 điểm) */}
          <Card className="border-gray-200/90 shadow-2xs bg-white">
            <CardContent className="space-y-3 p-3.5 sm:p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
                <div>
                  <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                    <FileCheck2 className="h-5 w-5 text-purple-600" />
                    B. Thang điểm đánh giá sáng kiến (Chuẩn 100 điểm)
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Bao gồm 2 cấp độ tiêu chí. Điều chỉnh điểm số các tiêu chí sao cho tổng điểm đạt đúng 100 điểm.
                  </p>
                </div>

                {/* Score Counter Pill */}
                <div
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 border font-bold text-sm ${
                    isScoreValid
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : "border-red-300 bg-red-50 text-red-700 animate-bounce"
                  }`}
                >
                  {isScoreValid ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-red-600" />
                  )}
                  <span>Tổng điểm: {totalScore} / 100 điểm</span>
                  {isScoreValid && <span className="text-xs font-normal">(Hợp lệ)</span>}
                </div>
              </div>

              {/* Realtime Score Progress Bar */}
              <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
                <div
                  className={`h-2.5 rounded-full transition-all duration-300 ${
                    isScoreValid
                      ? "bg-emerald-600"
                      : totalScore > 100
                      ? "bg-red-600"
                      : "bg-amber-500"
                  }`}
                  style={{ width: `${Math.min(totalScore, 100)}%` }}
                />
              </div>

              {!isScoreValid && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 flex items-start gap-2">
                  <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Tổng điểm hiện tại đang là <strong>{totalScore} điểm</strong>. Hãy điều chỉnh tăng hoặc giảm điểm ở các tiêu chí chính để đạt chuẩn 100 điểm trước khi sang bước tiếp theo.
                  </span>
                </div>
              )}

              {subCriteriaValidationErrors.length > 0 && (
                <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2.5 shadow-2xs">
                  <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5 animate-pulse" />
                  <div className="space-y-1">
                    <p className="font-bold text-red-900">
                      Cảnh báo giới hạn điểm thang đo ({subCriteriaValidationErrors.length} lỗi):
                    </p>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px] text-red-700 font-medium">
                      {subCriteriaValidationErrors.map((err, idx) => (
                        <li key={idx}>{err.message}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Criteria Hierarchical Table */}
              <div className="space-y-4">
                {criteriaList.map((crit, cIdx) => {
                  const critMax = Number(crit.maxScore) || 0;
                  const singleExceededSubs = crit.subCriteria.filter(
                    (s) => Number(s.maxScore) > critMax
                  );
                  const hasCriterionError = singleExceededSubs.length > 0;

                  return (
                    <div
                      key={crit.id}
                      className={cn(
                        "rounded-xl p-4 shadow-xs space-y-3 transition-all",
                        hasCriterionError
                          ? "border-2 border-red-400 bg-red-50/15 ring-2 ring-red-200"
                          : "border border-gray-200 bg-white"
                      )}
                    >
                      {/* Parent Criterion Header */}
                      <div
                        className={cn(
                          "flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between p-3 rounded-lg border transition-colors",
                          hasCriterionError
                            ? "bg-red-50/90 border-red-300 shadow-2xs"
                            : "bg-gray-50/80 border-gray-100"
                        )}
                      >
                        <div className="flex flex-1 items-center gap-2">
                          <span
                            className={cn(
                              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white transition-colors",
                              hasCriterionError ? "bg-red-600 shadow-xs" : "bg-[#21409A]"
                            )}
                          >
                            {cIdx + 1}
                          </span>
                          <Input
                            value={crit.name}
                            onChange={(e) => {
                              const updated = [...criteriaList];
                              updated[cIdx].name = e.target.value;
                              setCriteriaList(updated);
                            }}
                            className={cn(
                              "font-bold text-gray-900 bg-white h-9",
                              hasCriterionError ? "border-red-300 focus-visible:ring-red-400" : ""
                            )}
                          />
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Label
                            className={cn(
                              "text-xs font-semibold",
                              hasCriterionError ? "text-red-700 font-bold" : "text-gray-600"
                            )}
                          >
                            Điểm tối đa:
                          </Label>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            value={crit.maxScore}
                            onChange={(e) => {
                              const updated = [...criteriaList];
                              updated[cIdx].maxScore = Number(e.target.value) || 0;
                              setCriteriaList(updated);
                            }}
                            className={cn(
                              "w-20 font-bold text-right bg-white h-9",
                              hasCriterionError
                                ? "text-red-600 border-red-400 ring-1 ring-red-400 focus-visible:ring-red-500"
                                : "text-[#21409A] border-gray-200"
                            )}
                          />
                          <span
                            className={cn(
                              "text-xs font-bold",
                              hasCriterionError ? "text-red-700" : "text-gray-600"
                            )}
                          >
                            điểm
                          </span>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              const updated = criteriaList.filter((_, idx) => idx !== cIdx);
                              setCriteriaList(updated);
                            }}
                            className="h-8 w-8 text-gray-400 hover:text-red-600"
                            title="Xóa tiêu chí chính"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      {/* Parent Error Notification Bar */}
                      {hasCriterionError && (
                        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-100/90 border border-red-300 text-red-900 text-xs font-semibold shadow-2xs animate-in fade-in">
                          <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
                          <span>
                            ⚠️ Lỗi giới hạn: Mức đánh giá con (
                            {singleExceededSubs
                              .map((s) => `${s.code ? `${s.code}: ` : ""}${s.maxScore}đ`)
                              .join(", ")}
                            ) vượt quá điểm tối đa của tiêu chí chính ({critMax}đ)!
                          </span>
                        </div>
                      )}

                      {/* Sub-criteria Table */}
                      <div className="pl-2 sm:pl-6 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap pb-1 border-b border-gray-100/80">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                            Các mức độ đánh giá:
                          </p>

                          {/* Status Pill */}
                          <div
                            className={cn(
                              "text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1.5 border transition-colors",
                              hasCriterionError
                                ? "bg-red-100 text-red-800 border-red-300 font-bold"
                                : "bg-blue-50 text-blue-700 border-blue-200"
                            )}
                          >
                            {hasCriterionError ? (
                              <>
                                <AlertCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                                <span>Có mức con vượt quá {critMax}đ</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                <span>Mỗi mức ≤ {critMax}đ (Chọn 1 mức khi chấm)</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="divide-y divide-gray-100 rounded-lg border border-gray-100">
                          {crit.subCriteria.map((sub, sIdx) => {
                            const isSubScoreOverMax = Number(sub.maxScore) > critMax;
                            return (
                              <div
                                key={sub.id}
                                className={cn(
                                  "flex items-center gap-3 p-2.5 transition-colors",
                                  isSubScoreOverMax
                                    ? "bg-red-50/70 border-l-4 border-l-red-500"
                                    : "hover:bg-gray-50/50"
                                )}
                              >
                                <span
                                  className={cn(
                                    "text-xs font-mono font-bold w-8 shrink-0",
                                    isSubScoreOverMax ? "text-red-700 font-black" : "text-gray-500"
                                  )}
                                >
                                  {cIdx + 1}.{sIdx + 1}
                                </span>
                                <Input
                                  value={sub.name}
                                  onChange={(e) => {
                                    const updated = [...criteriaList];
                                    updated[cIdx].subCriteria[sIdx].name = e.target.value;
                                    setCriteriaList(updated);
                                  }}
                                  className={cn(
                                    "text-xs bg-white h-8 flex-1",
                                    isSubScoreOverMax ? "border-red-300 focus-visible:ring-red-400" : ""
                                  )}
                                />
                                <div className="flex flex-col items-end shrink-0">
                                  <div className="flex items-center gap-1.5">
                                    <Input
                                      type="number"
                                      min={0}
                                      max={crit.maxScore}
                                      value={sub.maxScore}
                                      onChange={(e) => {
                                        const updated = [...criteriaList];
                                        updated[cIdx].subCriteria[sIdx].maxScore =
                                          Number(e.target.value) || 0;
                                        setCriteriaList(updated);
                                      }}
                                      className={cn(
                                        "w-16 text-xs text-right font-medium bg-white h-8 transition-colors",
                                        isSubScoreOverMax
                                          ? "border-red-500 text-red-600 bg-red-50 ring-2 ring-red-400 focus-visible:ring-red-500 font-bold"
                                          : "border-gray-200"
                                      )}
                                    />
                                    <span
                                      className={cn(
                                        "text-xs font-semibold",
                                        isSubScoreOverMax ? "text-red-600" : "text-gray-500"
                                      )}
                                    >
                                      đ
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const updated = [...criteriaList];
                                        updated[cIdx].subCriteria = updated[
                                          cIdx
                                        ].subCriteria.filter((_, idx) => idx !== sIdx);
                                        setCriteriaList(updated);
                                      }}
                                      className="p-1 text-gray-400 hover:text-red-500"
                                      title="Xóa mức tiêu chí này"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                  {isSubScoreOverMax && (
                                    <span className="text-[10px] text-red-600 font-bold mt-0.5">
                                      ⚠️ Tối đa {critMax}đ
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const updated = [...criteriaList];
                            const newSubIndex = updated[cIdx].subCriteria.length + 1;
                            updated[cIdx].subCriteria.push({
                              id: `sub-${Date.now()}-${newSubIndex}`,
                              code: `${cIdx + 1}.${newSubIndex}`,
                              name: "Mức đánh giá mới...",
                              maxScore: Math.min(10, critMax),
                            });
                            setCriteriaList(updated);
                          }}
                          className="h-7 text-xs text-[#21409A] hover:bg-[#21409A]/10 font-medium gap-1"
                        >
                          <Plus className="h-3 w-3" />
                          Thêm mức độ đánh giá con
                        </Button>
                      </div>
                    </div>
                  );
                })}

                {/* Add Parent Criterion */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const newIndex = criteriaList.length + 1;
                    setCriteriaList([
                      ...criteriaList,
                      {
                        id: `crit-${Date.now()}`,
                        code: `${newIndex}`,
                        name: `Tiêu chí ${newIndex}`,
                        maxScore: 20,
                        subCriteria: [
                          {
                            id: `sub-${Date.now()}-1`,
                            code: `${newIndex}.1`,
                            name: "Mức độ 1",
                            maxScore: 20,
                          },
                        ],
                      },
                    ]);
                  }}
                  className="w-full border-dashed border-gray-300 py-4 text-xs font-semibold text-[#21409A] hover:bg-blue-50/50 gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Thêm tiêu chí đánh giá chính mới
                </Button>
              </div>

              {/* ── Nút điều hướng gộp trực tiếp vào bên trong Card ── */}
              <div className="flex items-center justify-between border-t border-gray-100 pt-3.5 mt-4">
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
        <Card className="border-gray-200/90 shadow-2xs bg-white">
          <CardContent className="space-y-3 p-3.5 sm:p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <Layers className="h-5 w-5 text-[#21409A]" />
                  Bước 3: Thiết lập các giai đoạn & dòng thời gian
                </h3>
                <p className="mt-1 text-xs text-gray-500">
                  Thời gian giai đoạn phải nằm trong khung thời gian của đợt sáng kiến (
                  {startDate ? format(new Date(startDate), "dd/MM/yyyy") : "?"} —{" "}
                  {endDate ? format(new Date(endDate), "dd/MM/yyyy") : "?"}).
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddPhase}
                className="gap-1.5 border-[#21409A]/30 text-[#21409A] font-medium"
              >
                <Plus className="h-4 w-4" />
                Thêm giai đoạn
              </Button>
            </div>

            {/* 2-Column Split: Left = Phase Stack Cards, Right = Config Form */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Column: Vertical cards stack (5 cols) */}
              <div className="space-y-3 lg:col-span-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Danh sách giai đoạn ({phases.length})
                </p>

                <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                  {phases.map((p, idx) => {
                    const isSelected = selectedPhaseIndex === idx;

                    return (
                      <div
                        key={p.id || idx}
                        onClick={() => setSelectedPhaseIndex(idx)}
                        className={`group relative flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-4 transition-all duration-200 ${
                          isSelected
                            ? "border-[#21409A] bg-blue-50/50 shadow-xs ring-1 ring-[#21409A]"
                            : "border-gray-200 bg-white hover:border-gray-300"
                        }`}
                      >
                        <div className="flex items-start gap-2.5 flex-1 min-w-0">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              isSelected
                                ? "bg-[#21409A] text-white"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <h4
                              className={`text-sm font-bold truncate ${
                                isSelected ? "text-[#21409A]" : "text-gray-900"
                              }`}
                            >
                              {p.name}
                            </h4>
                            <div className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                              <CalendarRange className="h-3 w-3 shrink-0 text-gray-400" />
                              <span className="truncate">
                                {p.startDate
                                  ? format(new Date(p.startDate), "dd/MM")
                                  : "?"}{" "}
                                -{" "}
                                {p.endDate
                                  ? format(new Date(p.endDate), "dd/MM/yyyy")
                                  : "?"}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Delete phase button (allow if > 1 phase) */}
                        {phases.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const updated = phases.filter((_, i) => i !== idx);
                              setPhases(updated);
                              setSelectedPhaseIndex(Math.max(0, idx - 1));
                            }}
                            className="text-gray-300 hover:text-red-600 p-1 transition-colors"
                            title="Xóa giai đoạn"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Edit Current Selected Phase (7 cols) */}
              <div className="lg:col-span-7 rounded-xl border border-gray-200 bg-gray-50/50 p-5 space-y-4">
                {phases[selectedPhaseIndex] && (
                  <>
                    <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#21409A]">
                        Chi tiết giai đoạn {selectedPhaseIndex + 1}
                      </span>
                      <Badge variant="outline" className="bg-white">
                        {phases[selectedPhaseIndex].phaseType}
                      </Badge>
                    </div>

                    {/* Tên giai đoạn */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-gray-800">
                        Tên giai đoạn <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        value={phases[selectedPhaseIndex].name}
                        onChange={(e) => {
                          const updated = [...phases];
                          updated[selectedPhaseIndex].name = e.target.value;
                          setPhases(updated);
                        }}
                        className="bg-white"
                      />
                    </div>

                    {/* Loại giai đoạn & Cấp hội đồng */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold text-gray-800">
                          Loại giai đoạn <span className="text-red-500">*</span>
                        </Label>
                        <Select
                          value={phases[selectedPhaseIndex].phaseType}
                          onValueChange={(val: PhaseType) => {
                            const updated = [...phases];
                            updated[selectedPhaseIndex].phaseType = val;
                            setPhases(updated);
                          }}
                        >
                          <SelectTrigger className="bg-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="SUBMISSION">Nộp hồ sơ sáng kiến</SelectItem>
                            <SelectItem value="SCORING">Chấm điểm & Thẩm định</SelectItem>
                            <SelectItem value="ANNOUNCEMENT">Công bố kết quả</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold text-gray-800">
                          Cấp hội đồng
                        </Label>
                        <Select
                          value={phases[selectedPhaseIndex].reviewCouncilLevel}
                          onValueChange={(val: ReviewCouncilLevel) => {
                            const updated = [...phases];
                            updated[selectedPhaseIndex].reviewCouncilLevel = val;
                            setPhases(updated);
                          }}
                        >
                          <SelectTrigger className="bg-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="KHOA">Cấp Khoa/Đơn vị</SelectItem>
                            <SelectItem value="TRUONG">Cấp Trường</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Ngày bắt đầu - kết thúc giai đoạn */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-gray-800">
                            Ngày bắt đầu giai đoạn <span className="text-red-500">*</span>
                          </Label>
                          {selectedPhaseIndex > 0 && phases[selectedPhaseIndex - 1]?.endDate && (
                            <span className="text-[10px] text-blue-600 font-semibold bg-blue-50 px-1.5 py-0.5 rounded">
                              Tự động sau GĐ {selectedPhaseIndex}
                            </span>
                          )}
                        </div>
                        <Input
                          type="date"
                          value={phases[selectedPhaseIndex].startDate}
                          min={
                            selectedPhaseIndex > 0 && phases[selectedPhaseIndex - 1]?.endDate
                              ? addDays(phases[selectedPhaseIndex - 1].endDate, 1)
                              : startDate || undefined
                          }
                          max={endDate || undefined}
                          onChange={(e) => handlePhaseStartDateChange(e.target.value)}
                          className="bg-white"
                        />
                        {selectedPhaseIndex > 0 && phases[selectedPhaseIndex - 1]?.endDate && (
                          <p className="text-[10px] text-gray-500">
                            Tiếp nối từ ngày {format(new Date(phases[selectedPhaseIndex - 1].endDate), "dd/MM/yyyy")}.
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-gray-800">
                            Ngày kết thúc giai đoạn <span className="text-red-500">*</span>
                          </Label>
                          <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded">
                            Tự động nối GĐ sau
                          </span>
                        </div>
                        <Input
                          type="date"
                          value={phases[selectedPhaseIndex].endDate}
                          min={phases[selectedPhaseIndex].startDate || startDate || undefined}
                          max={endDate || undefined}
                          onChange={(e) => handlePhaseEndDateChange(e.target.value)}
                          className="bg-white"
                        />
                        <p className="text-[10px] text-gray-500">
                          Khi chọn xong, giai đoạn kế tiếp sẽ tự động bắt đầu từ ngày hôm sau.
                        </p>
                      </div>
                    </div>

                    {/* Mô tả giai đoạn */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-gray-800">
                        Mô tả chi tiết nhiệm vụ
                      </Label>
                      <Textarea
                        rows={3}
                        value={phases[selectedPhaseIndex].description}
                        onChange={(e) => {
                          const updated = [...phases];
                          updated[selectedPhaseIndex].description = e.target.value;
                          setPhases(updated);
                        }}
                        placeholder="Nhiệm vụ, tài liệu cần nộp hoặc quy định cụ thể của giai đoạn..."
                        className="bg-white text-xs"
                      />
                    </div>

                    {/* Checkboxes: Deadline cho Khoa & Allow Late Submission */}
                    <div className="space-y-2 pt-2 border-t border-gray-200">
                      <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={phases[selectedPhaseIndex].isDeadline}
                          onChange={(e) => {
                            const updated = [...phases];
                            updated[selectedPhaseIndex].isDeadline = e.target.checked;
                            setPhases(updated);
                          }}
                          className="h-4 w-4 rounded border-gray-300 text-[#21409A] focus:ring-[#21409A]"
                        />
                        <span>Đặt làm hạn chót (Deadline) nộp hồ sơ cho các khoa/viện</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={phases[selectedPhaseIndex].allowLateSubmission}
                          onChange={(e) => {
                            const updated = [...phases];
                            updated[selectedPhaseIndex].allowLateSubmission =
                              e.target.checked;
                            setPhases(updated);
                          }}
                          className="h-4 w-4 rounded border-gray-300 text-[#21409A] focus:ring-[#21409A]"
                        />
                        <span>Cho phép giảng viên nộp hồ sơ quá hạn (Late submission)</span>
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* ── Nút điều hướng gộp trực tiếp vào bên trong Card ── */}
            <div className="flex items-center justify-between border-t border-gray-100 pt-3.5 mt-4">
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
        <Card className="border-gray-200/90 shadow-2xs bg-white">
          <CardContent className="space-y-3 p-3.5 sm:p-4">
            <div className="flex items-center gap-2 border-b pb-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Bước 4: Xem lại & Xác nhận thông tin đợt sáng kiến
                </h3>
                <p className="text-xs text-gray-500">
                  Kiểm tra toàn bộ nội dung đã cấu hình trước khi xuất bản hoặc lưu nháp.
                </p>
              </div>
            </div>

            {/* General Info Card */}
            <div className="rounded-xl border border-blue-100 bg-blue-50/30 p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                    Thông tin chung
                  </span>
                  <h4 className="text-lg font-bold text-gray-900 mt-0.5">
                    {effectiveName}
                  </h4>
                </div>
                <Badge className="bg-[#21409A] text-white">
                  Năm học: {academicYear}
                </Badge>
              </div>

              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 text-gray-700">
                <div>
                  Thời gian triển khai:{" "}
                  <strong>
                    {startDate ? format(new Date(startDate), "dd/MM/yyyy") : "?"} —{" "}
                    {endDate ? format(new Date(endDate), "dd/MM/yyyy") : "?"}
                  </strong>
                </div>
                {description && (
                  <div className="col-span-full text-gray-600 italic">
                    "{description}"
                  </div>
                )}
              </div>
            </div>

            {/* Decision & Criteria Card */}
            <div className="rounded-xl border border-gray-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-600">
                  Quyết định ban hành & Thang điểm
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  Tổng điểm: {totalScore} / 100 điểm
                </span>
              </div>

              <div className="text-xs text-gray-700 space-y-1">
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
                <p className="text-[11px] font-semibold text-gray-500 uppercase">
                  Bảng tiêu chí thẩm định:
                </p>
                <div className="space-y-1.5">
                  {criteriaList.map((crit, idx) => (
                    <div
                      key={crit.id}
                      className="flex items-center justify-between text-xs bg-gray-50 p-2.5 rounded-lg border border-gray-100"
                    >
                      <span className="font-semibold text-gray-800">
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
            <div className="rounded-xl border border-gray-200 p-5 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-600">
                Các giai đoạn triển khai ({phases.length})
              </span>

              <div className="divide-y divide-gray-100">
                {phases.map((p, idx) => (
                  <div
                    key={p.id || idx}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between py-2.5 gap-1 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-[#21409A]">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-gray-800">{p.name}</span>
                    </div>

                    <div className="flex items-center gap-3 text-gray-500">
                      <span>
                        {p.startDate ? format(new Date(p.startDate), "dd/MM") : "?"} —{" "}
                        {p.endDate ? format(new Date(p.endDate), "dd/MM/yyyy") : "?"}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {p.phaseType}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Nút điều hướng gộp trực tiếp vào bên trong Card ── */}
            <div className="flex items-center justify-between border-t border-gray-100 pt-3.5 mt-4">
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
                  variant="outline"
                  size="sm"
                  onClick={() => handleSubmitRound("DRAFT")}
                  disabled={isSubmitting}
                  className="h-8 gap-1.5 text-xs text-gray-700 font-medium"
                >
                  <Save className="h-3.5 w-3.5" />
                  {isEditMode ? "Lưu bản nháp" : "Lưu bản nháp"}
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleSubmitRound("OPEN")}
                  disabled={isSubmitting}
                  className="h-8 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-bold text-xs gap-1.5 shadow-md shadow-[#21409A]/20 px-4"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isEditMode ? (
                    <Save className="h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {isEditMode ? "Lưu thay đổi đợt sáng kiến" : "Tạo & Xuất bản đợt sáng kiến"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
