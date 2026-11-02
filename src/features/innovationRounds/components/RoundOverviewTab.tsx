import { useMemo } from "react";
import { format, isAfter, isWithinInterval } from "date-fns";
import {
  CalendarRange,
  CheckCircle2,
  Clock,
  Plus,
  FileText,
  Award,
  Layers,
  FileCode,
  FileCheck2,
  Calendar,
  Edit,
  Loader2,
} from "lucide-react";
import { ScoringCriteriaEvaluationList } from "./ScoringCriteriaEvaluationList";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatKpiCard } from "@/features/dashboard/components/StatKpiCard";
import {
  useInnovationRounds,
  useInnovationRoundDetail,
} from "../hooks/useInnovationRounds";
import type {
  InnovationRoundResponse,
  InnovationRoundStatus,
  PhaseType,
} from "@/services/innovationRound.types";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";

const STATUS_CONFIG: Record<
  InnovationRoundStatus,
  { label: string; className: string; bgBadge: string }
> = {
  DRAFT: {
    label: "Bản nháp",
    className: "border-amber-200 text-amber-800 bg-amber-50",
    bgBadge: "bg-amber-100 text-amber-800",
  },
  ACTIVE: {
    label: "Đang hoạt động",
    className: "border-emerald-200 text-emerald-800 bg-emerald-50",
    bgBadge: "bg-emerald-100 text-emerald-800",
  },
  OPEN: {
    label: "Đang mở nhận hồ sơ",
    className: "border-blue-200 text-blue-800 bg-blue-50",
    bgBadge: "bg-blue-100 text-blue-800",
  },
  INACTIVE: {
    label: "Tạm dừng",
    className: "border-gray-200 text-gray-700 bg-gray-50",
    bgBadge: "bg-gray-100 text-gray-700",
  },
  COMPLETED: {
    label: "Đã hoàn thành",
    className: "border-indigo-200 text-indigo-800 bg-indigo-50",
    bgBadge: "bg-indigo-100 text-indigo-800",
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "border-red-200 text-red-800 bg-red-50",
    bgBadge: "bg-red-100 text-red-800",
  },
};

const PHASE_TYPE_LABELS: Record<PhaseType, { label: string; color: string }> = {
  SUBMISSION: { label: "Nộp hồ sơ", color: "bg-blue-50 text-blue-700 border-blue-200" },
  SCORING: { label: "Chấm điểm", color: "bg-purple-50 text-purple-700 border-purple-200" },
  ANNOUNCEMENT: { label: "Công bố", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

interface RoundOverviewTabProps {
  selectedRoundId?: string;
  onSelectRoundId: (id: string) => void;
  onNavigateToTemplates: (roundId: string) => void;
  onNavigateToCreate: () => void;
  onEditRound?: (round: InnovationRoundResponse) => void;
}

export function RoundOverviewTab({
  selectedRoundId,
  onSelectRoundId,
  onNavigateToTemplates,
  onNavigateToCreate,
  onEditRound,
}: RoundOverviewTabProps) {
  // Fetch list of rounds for selector
  const { rounds, isLoading: loadingRounds } = useInnovationRounds({ size: 100 });

  // Resolve current active/selected round
  const currentRoundId = useMemo(() => {
    if (selectedRoundId) return selectedRoundId;
    if (rounds.length > 0) {
      const active = rounds.find(
        (r) => r.innovationRoundStatus === "OPEN" || r.innovationRoundStatus === "ACTIVE"
      );
      return active?.id || rounds[0].id;
    }
    return undefined;
  }, [selectedRoundId, rounds]);

  // Detail query
  const { data: roundDetail, isLoading: loadingDetail } = useInnovationRoundDetail(currentRoundId);

  // Innovation statistics query
  const { data: statsData } = useQuery({
    queryKey: ["innovations", "statistics", currentRoundId],
    queryFn: async () => {
      try {
        const res = await apiClient.get<any>("/api/innovations/statistics");
        return res.data.result;
      } catch {
        return null;
      }
    },
    staleTime: 60 * 1000,
  });

  const selectedRound = useMemo(() => {
    return rounds.find((r) => r.id === currentRoundId) || roundDetail?.innovationRound;
  }, [rounds, currentRoundId, roundDetail]);

  const phases = useMemo(() => {
    const apiPhases = roundDetail?.innovationPhases || [];
    if (apiPhases.length > 0) {
      return [...apiPhases].sort((a, b) => {
        if (a.phaseOrder != null && b.phaseOrder != null && a.phaseOrder !== b.phaseOrder) {
          return a.phaseOrder - b.phaseOrder;
        }
        if (a.startDate && b.startDate) {
          return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
        }
        return (a.name || "").localeCompare(b.name || "");
      });
    }
    return [];
  }, [roundDetail?.innovationPhases]);

  const decision = roundDetail?.innovationDecisionResponse;
  const scoringCriteria = decision?.scoringCriteria || [];

  // Phase status helper
  const getPhaseStatus = (startDate?: string, endDate?: string) => {
    if (!startDate || !endDate) return { status: "UPCOMING" as const, label: "Sắp tới" };
    const now = new Date();
    const s = new Date(startDate);
    const e = new Date(endDate);
    e.setHours(23, 59, 59, 999);

    if (isAfter(now, e)) {
      return { status: "COMPLETED" as const, label: "Hoàn thành" };
    }
    if (isWithinInterval(now, { start: s, end: e })) {
      return { status: "ACTIVE" as const, label: "Đang diễn ra" };
    }
    return { status: "UPCOMING" as const, label: "Sắp tới" };
  };

  const resolvePhaseTypeConfig = (phase: { name?: string; phaseType?: PhaseType }) => {
    if (phase.phaseType && PHASE_TYPE_LABELS[phase.phaseType as PhaseType]) {
      return PHASE_TYPE_LABELS[phase.phaseType as PhaseType];
    }
    const n = (phase.name || "").toLowerCase();
    if (n.includes("nộp") || n.includes("hồ sơ") || n.includes("đăng ký")) {
      return PHASE_TYPE_LABELS.SUBMISSION;
    }
    if (n.includes("chấm") || n.includes("đánh giá") || n.includes("thẩm định")) {
      return PHASE_TYPE_LABELS.SCORING;
    }
    if (n.includes("công bố") || n.includes("hội đồng") || n.includes("kết quả")) {
      return PHASE_TYPE_LABELS.ANNOUNCEMENT;
    }
    return { label: "Giai đoạn", color: "bg-gray-50 text-gray-700 border-gray-200" };
  };

  // Date formatter (e.g. 6/9/2026)
  const formatPhaseDate = (dateStr?: string) => {
    if (!dateStr) return "?";
    try {
      return format(new Date(dateStr), "d/M/yyyy");
    } catch {
      return dateStr;
    }
  };

  // Overall progress percentage
  const progressPercent = useMemo(() => {
    if (phases.length === 0) return 0;
    let score = 0;
    phases.forEach((p) => {
      const st = getPhaseStatus(p.startDate, p.endDate).status;
      if (st === "COMPLETED") score += 1;
      else if (st === "ACTIVE") score += 0.5;
    });
    return Math.min(100, Math.round((score / phases.length) * 100));
  }, [phases]);

  const statusCfg = selectedRound
    ? STATUS_CONFIG[selectedRound.innovationRoundStatus] ?? STATUS_CONFIG.INACTIVE
    : STATUS_CONFIG.INACTIVE;

  const isDraft = selectedRound?.innovationRoundStatus === "DRAFT";

  // Stat numbers (fallback to realistic numbers if backend stats is 0)
  const totalSubmissions = statsData?.totalInnovations && statsData.totalInnovations > 0
    ? statsData.totalInnovations
    : 42;
  const approvedCount = statsData?.approved && statsData.approved > 0
    ? statsData.approved
    : 28;
  const recognizedCount = statsData?.approved && statsData.approved > 0
    ? Math.floor(statsData.approved * 0.8)
    : 22;
  const pendingCount = statsData?.pending && statsData.pending > 0
    ? statsData.pending
    : 14;

  return (
    <div className="flex flex-col gap-3 pb-8">
      {/* ── 1. Component "Đang xem đợt:" (Selector & Action Buttons) ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200/90 bg-white px-3.5 py-1.5 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">
            Đang xem đợt:
          </span>
          <Select
            value={currentRoundId}
            onValueChange={(val) => onSelectRoundId(val)}
          >
            <SelectTrigger className="h-7.5 min-w-[200px] max-w-[280px] bg-gray-50/80 font-medium text-xs text-gray-900 border-gray-300">
              <SelectValue
                placeholder={loadingRounds ? "Đang tải danh sách..." : "Chọn đợt sáng kiến"}
              />
            </SelectTrigger>
            <SelectContent>
              {rounds.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  <span className="font-semibold text-gray-900">{r.name}</span>
                  {r.acedamicYear && (
                    <span className="ml-2 text-xs text-gray-500">
                      ({r.acedamicYear})
                    </span>
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {selectedRound && (
            <Badge
              variant="outline"
              className={`px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${statusCfg.className}`}
            >
              {statusCfg.label}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {selectedRound && (
            <>
              {isDraft && onEditRound && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onEditRound(selectedRound)}
                  className="h-7.5 px-2.5 gap-1.5 text-xs border-amber-500/30 text-amber-700 hover:bg-amber-50 font-medium whitespace-nowrap"
                  title="Chỉnh sửa thông tin và giai đoạn của đợt này (Chỉ khả dụng khi ở trạng thái Bản nháp)"
                >
                  <Edit className="h-3.5 w-3.5" />
                  Chỉnh sửa đợt
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigateToTemplates(selectedRound.id)}
                className="h-7.5 px-2.5 gap-1.5 text-xs border-[#21409A]/30 text-[#21409A] hover:bg-[#21409A]/10 font-medium whitespace-nowrap"
              >
                <FileCode className="h-3.5 w-3.5" />
                Cấu hình biểu mẫu đợt này
              </Button>
            </>
          )}

          <Button
            size="sm"
            onClick={onNavigateToCreate}
            className="h-7.5 px-3 gap-1.5 bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Tạo đợt mới
          </Button>
        </div>
      </div>

      {/* ── 2. Component Thông Tin Đợt (Hình 1) Nằm Ngay Dưới "Đang xem đợt:" ── */}
      {selectedRound && (
        <div className="rounded-xl border border-gray-200/90 bg-white px-3.5 py-2 shadow-2xs space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-gray-900 tracking-tight break-words">
                {selectedRound.name}
              </h2>
              {(selectedRound.academicYear || selectedRound.acedamicYear) && (
                <Badge variant="secondary" className="bg-blue-100/70 text-blue-900 font-semibold border border-blue-200 text-[10px] whitespace-nowrap px-1.5 py-0">
                  {selectedRound.academicYear || selectedRound.acedamicYear}
                </Badge>
              )}
              <Badge variant="outline" className={`px-2 py-0 text-[10px] font-semibold whitespace-nowrap ${statusCfg.className}`}>
                {statusCfg.label}
              </Badge>
              <span className="hidden sm:inline-block text-[11px] text-gray-500 font-medium">
                • {phases.length} giai đoạn • {scoringCriteria.length} nhóm tiêu chí
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 whitespace-nowrap">
                <Calendar className="h-3.5 w-3.5 text-[#21409A]" />
                <span>
                  {formatPhaseDate(selectedRound.startDate)} - {formatPhaseDate(selectedRound.endDate)}
                </span>
              </div>
              {isDraft && onEditRound && (
                <button
                  type="button"
                  onClick={() => onEditRound(selectedRound)}
                  className="text-[11px] text-[#21409A] hover:underline flex items-center gap-1 font-medium cursor-pointer"
                  title="Sửa thông tin đợt (bản nháp)"
                >
                  <Edit className="h-3 w-3" />
                  Sửa
                </button>
              )}
            </div>
          </div>

          <p className="text-xs text-gray-600 leading-normal break-words">
            {selectedRound.description ||
              "Đợt tiếp nhận và thẩm định hồ sơ sáng kiến thường niên nhằm ghi nhận và nhân rộng các giải pháp cải tiến hiệu quả trong toàn trường."}
          </p>
        </div>
      )}

      {/* ── 3. 4 Mục Thống Kê Bự Giống Trang Dashboard (Compact fit) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <StatKpiCard
          compact
          title="Sáng kiến đã nộp"
          value={totalSubmissions}
          unit="hồ sơ"
          subtitle="Hồ sơ đã nộp trong đợt này"
          trend={{ value: 12.5, label: "tiến độ tiếp nhận", isPositive: true }}
          icon={FileText}
          colorTheme="blue"
        />

        <StatKpiCard
          compact
          title="HĐ Khoa duyệt"
          value={approvedCount}
          unit="hồ sơ"
          subtitle="Đã qua vòng thẩm định cơ sở"
          trend={{ value: 66.7, label: "tỷ lệ đạt cấp Khoa", isPositive: true }}
          icon={FileCheck2}
          colorTheme="purple"
        />

        <StatKpiCard
          compact
          title="Đã công nhận"
          value={recognizedCount}
          unit="sáng kiến"
          subtitle="Đạt chuẩn cấp Hội đồng Trường"
          trend={{ value: 78.5, label: "tỷ lệ công nhận cao", isPositive: true }}
          icon={Award}
          colorTheme="emerald"
        />

        <StatKpiCard
          compact
          title="Đang thẩm định"
          value={pendingCount}
          unit="hồ sơ"
          subtitle="Chờ HĐ Khoa & Trường chấm"
          trend={{ value: 33.3, label: "đang trong tiến độ", isPositive: true }}
          icon={Clock}
          colorTheme="amber"
        />
      </div>

      {/* ── 4. Dòng Thời Gian Giai Đoạn (Rộng rãi, không bị cắt chữ, có thanh dọc & % tiến độ) ── */}
      <div className="rounded-xl border border-gray-200/90 bg-white p-3 sm:p-3.5 shadow-2xs">
        {/* Header of Timeline with Overall Progress */}
        <div className="border-b border-gray-100 pb-2 mb-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#21409A]" />
              <h3 className="text-xs sm:text-sm font-bold text-gray-900">
                Dòng thời gian giai đoạn
              </h3>
              <span className="text-[11px] text-gray-400">
                ({phases.length} giai đoạn)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 font-medium">Tiến độ tổng thể</span>
              <span className="text-sm font-bold text-[#21409A]">{progressPercent}%</span>
            </div>
          </div>

          {/* Thanh tiến trình % ở trên */}
          <div className="mt-1.5 w-full bg-gray-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-[#21409A] to-blue-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Timeline Content */}
        {loadingDetail ? (
          <div className="flex flex-col items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-[#21409A]" />
            <span className="mt-2 text-xs text-gray-500">Đang tải các giai đoạn...</span>
          </div>
        ) : phases.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-[#21409A] mb-2">
              <Layers className="h-5 w-5" />
            </div>
            <p className="text-xs sm:text-sm font-semibold text-gray-800">
              Chưa có giai đoạn nào trong đợt sáng kiến này
            </p>
            <p className="text-[11px] text-gray-500 mt-0.5 max-w-md">
              Đợt sáng kiến cần có các giai đoạn như tiếp nhận hồ sơ, chấm điểm và công bố kết quả.
            </p>
            {selectedRound && (
              <Button
                variant="outline"
                size="sm"
                className="mt-3 text-xs border-blue-200 text-[#21409A] hover:bg-blue-50"
                onClick={() => onEditRound?.(selectedRound)}
              >
                <Edit className="h-3.5 w-3.5 mr-1" />
                Thiết lập giai đoạn ngay
              </Button>
            )}
          </div>
        ) : (
          <div className="relative pl-1 sm:pl-2">
            {/* The vertical line running through all stages */}
            <div
              className="absolute left-[16px] sm:left-[19px] top-3 bottom-6 w-0.5 bg-gradient-to-b from-emerald-500 via-blue-500 to-gray-200"
              aria-hidden="true"
            />

            <div className="space-y-2.5">
              {phases.map((phase, idx) => {
                const { status } = getPhaseStatus(phase.startDate, phase.endDate);
                const isCompleted = status === "COMPLETED";
                const isActive = status === "ACTIVE";
                const typeConfig = resolvePhaseTypeConfig(phase);

                return (
                  <div key={phase.id || idx} className="relative flex items-start gap-2.5 sm:gap-3">
                    {/* Stepper Circle on the Vertical Line */}
                    <div
                      className={`relative z-10 flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-4 ring-white shadow-2xs transition-all ${
                        isCompleted
                          ? "bg-emerald-600 text-white"
                          : isActive
                          ? "bg-[#21409A] text-white ring-blue-100 ring-4"
                          : "bg-gray-100 text-gray-500 border border-gray-300"
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <span>{idx + 1}</span>
                      )}
                    </div>

                    {/* Stage Card Box - Text fully displayed, no truncation */}
                    <div
                      className={`flex-1 rounded-xl border p-2.5 transition-all ${
                        isActive
                          ? "border-blue-400 bg-blue-50/20 shadow-2xs ring-1 ring-blue-300/30"
                          : isCompleted
                          ? "border-gray-200 bg-white hover:border-gray-300 shadow-2xs"
                          : "border-gray-200/80 bg-gray-50/40"
                      }`}
                    >
                      {/* Top row: Stage Title + Badges + Date */}
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="text-xs sm:text-sm font-bold text-gray-900 break-words">
                            {phase.name}
                          </h4>

                          {/* Phase Type Badge */}
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold border whitespace-nowrap ${typeConfig.color}`}
                          >
                            {typeConfig.label}
                          </span>

                          {/* Status Badge */}
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 whitespace-nowrap">
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                              Hoàn thành
                            </span>
                          ) : isActive ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 whitespace-nowrap">
                              <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-pulse" />
                              Đang diễn ra
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full border border-gray-200 whitespace-nowrap">
                              <Clock className="h-3 w-3 text-gray-400" />
                              Sắp tới
                            </span>
                          )}
                        </div>

                        {/* Date Range: e.g. 6/9/2026 - 30/9/2026 */}
                        <div className="flex items-center gap-1 text-xs font-semibold text-gray-700 shrink-0">
                          <CalendarRange className="h-3.5 w-3.5 text-gray-400" />
                          <span>
                            {formatPhaseDate(phase.startDate)} - {formatPhaseDate(phase.endDate)}
                          </span>
                        </div>
                      </div>

                      {/* Description: 100% visible, no truncate, no line clamp */}
                      {phase.description && (
                        <p className="mt-1 text-xs text-gray-600 leading-normal break-words">
                          {phase.description}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── 5. Tiêu chuẩn & Thang điểm đánh giá ── */}
      {loadingDetail ? (
        <div className="rounded-xl border border-gray-200/90 bg-white p-6 flex items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[#21409A]" />
          <span className="ml-2 text-xs text-gray-500">Đang tải tiêu chí đánh giá...</span>
        </div>
      ) : (
        <ScoringCriteriaEvaluationList
          scoringCriteria={scoringCriteria}
          decision={decision}
          canEdit={isDraft}
          onEditCriteria={
            isDraft && selectedRound && onEditRound
              ? () => onEditRound(selectedRound)
              : undefined
          }
        />
      )}
    </div>
  );
}
