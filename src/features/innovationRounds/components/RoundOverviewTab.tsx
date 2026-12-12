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
import { apiClient } from "@/lib/axios";
import type {
InnovationRoundResponse,
} from "@/services/innovationRound.types";
import { useQuery } from "@tanstack/react-query";
import {
Award,
Calendar,
Clock,
Edit,
FileCheck2,
FileCode,
FileText,
Loader2,
Plus,
SkipForward,
} from "lucide-react";
import { useMemo } from "react";
import { toast } from "sonner";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { getErrorMessage } from "@/lib/utils";
import { departmentScheduleApi, useDepartmentScheduleAction } from "../departmentSchedule";
import { useNavigate } from "react-router-dom";
import { DepartmentSchedulesCard } from "./DepartmentSchedulesCard";
import {
useInnovationRoundDetail,
useInnovationRounds,
} from "../hooks/useInnovationRounds";
import { ROUND_STATUS, UNKNOWN_ROUND_STATUS, formatDay, sortPhases } from "../roundDisplay";
import { RoundPhaseList } from "./RoundPhaseList";
import { RoundPhaseJumpPanel } from "@/features/testTools/RoundPhaseJumpPanel"; // TEMPORARY test tool
import { ScoringCriteriaEvaluationList } from "./ScoringCriteriaEvaluationList";
import { INNOVATION_STATUS_CONFIG } from "@/features/innovations/status";

interface StatisticsStage {
  key: string;
  count: number;
}

interface RoundStatistics {
  totalInnovations?: number;
  /** Hồ sơ đã nộp (không tính bản nháp). */
  submitted?: number;
  waitingKhoa?: number;
  waitingTruong?: number;
  stages?: StatisticsStage[];
}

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
  const { rounds, isLoading: loadingRounds } = useInnovationRounds({ size: 100 });

  // Resolve current active/selected round
  const currentRoundId = useMemo(() => {
    if (selectedRoundId) return selectedRoundId;
    if (rounds.length > 0) {
      const active = rounds.find((r) => r.innovationRoundStatus === "ACTIVE");
      return active?.id || rounds[0].id;
    }
    return undefined;
  }, [selectedRoundId, rounds]);

  const { data: roundDetail, isLoading: loadingDetail } = useInnovationRoundDetail(currentRoundId);

  // Statistics of the selected round only
  const { data: statsData } = useQuery({
    queryKey: ["innovations", "statistics", currentRoundId],
    enabled: !!currentRoundId,
    queryFn: async () => {
      try {
        const res = await apiClient.get<{ result: RoundStatistics }>("/api/innovations/statistics", {
          params: { roundId: currentRoundId },
        });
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

  const phases = useMemo(() => sortPhases(roundDetail?.innovationPhases), [roundDetail?.innovationPhases]);

  const decision = roundDetail?.innovationDecisionResponse;
  const scoringCriteria = decision?.scoringCriteria || [];

  const statusCfg = (selectedRound && ROUND_STATUS[selectedRound.innovationRoundStatus]) ?? UNKNOWN_ROUND_STATUS;
  const isDraft = selectedRound?.innovationRoundStatus === "DRAFT";
  const isActive = selectedRound?.innovationRoundStatus === "ACTIVE";
  const academicYear = selectedRound?.academicYear;
  const navigate = useNavigate();
  // Mẫu 4 / Mẫu 5: danh sách sáng kiến được Trường công nhận — lấy mẫu của đợt (chưa có thì sao chép từ thư viện) rồi mở trang điền
  const announcement = useDepartmentScheduleAction(async (type: "MAU_4" | "MAU_5") =>
    (await apiClient.post<{ result: string }>(`/api/innovation-rounds/${selectedRound!.id}/announcement-templates/${type}`)).data.result);
  const openAnnouncement = (type: "MAU_4" | "MAU_5") => announcement.mutate(type, {
    onSuccess: (templateId) => navigate(`/templates-v3/${templateId}/fill`),
    onError: (e) => toast.error(getErrorMessage(e, "Không mở được mẫu danh sách công bố")),
  });
  const [confirmAdvance, advanceDialog] = useConfirmDialog();
  const advanceRound = useDepartmentScheduleAction((id: string) => departmentScheduleApi.advanceRound(id));
  const onAdvance = async () => {
    if (!selectedRound || !(await confirmAdvance({ title: "Chuyển sang giai đoạn kế tiếp?",
      description: "Giai đoạn hiện tại kết thúc hôm qua, giai đoạn kế tiếp bắt đầu hôm nay. Hội đồng của giai đoạn chấm vừa đóng được chốt theo phiếu đã có.",
      confirmText: "Chuyển" }))) return;
    advanceRound.mutate(selectedRound.id, {
      onSuccess: () => toast.success("Đã chuyển giai đoạn"),
      onError: (e) => toast.error(getErrorMessage(e, "Không chuyển được giai đoạn")),
    });
  };

  // Real numbers for this round only (never placeholder values)
  // "Đã nộp" không tính bản nháp (totalInnovations gồm cả DRAFT)
  const totalSubmissions = statsData?.submitted ?? 0;
  const waitingKhoa = statsData?.waitingKhoa ?? 0;
  const waitingTruong = statsData?.waitingTruong ?? 0;
  const recognizedCount = statsData?.stages?.find((st) => st.key === "recognized")?.count ?? 0;
  const shareOf = (n: number) => (totalSubmissions > 0 ? n / totalSubmissions : undefined);

  return (
    <div className="flex flex-col gap-4 pb-8">
      {/* ── Đợt đang xem: chọn đợt + thông tin + thao tác ── */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-2">
            <Select value={currentRoundId} onValueChange={(val) => onSelectRoundId(val)}>
              <SelectTrigger
                aria-label="Chọn đợt sáng kiến"
                className="h-auto w-fit max-w-full gap-2 border-0 bg-transparent p-0 text-left text-lg font-semibold text-slate-900 shadow-none focus:ring-0"
              >
                <SelectValue placeholder={loadingRounds ? "Đang tải…" : "Chọn đợt sáng kiến"} />
              </SelectTrigger>
              <SelectContent>
                {rounds.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedRound && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-600">
                <Badge variant="outline" className={`font-medium ${statusCfg.className}`}>
                  {statusCfg.label}
                </Badge>
                {academicYear && <span className="font-medium text-slate-700">Năm học {academicYear}</span>}
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="h-4 w-4 text-slate-400" aria-hidden />
                  {formatDay(selectedRound.startDate)} – {formatDay(selectedRound.endDate)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedRound && isDraft && onEditRound && (
              <Button variant="outline" size="sm" onClick={() => onEditRound(selectedRound)} className="gap-1.5">
                <Edit className="h-4 w-4" aria-hidden />
                Chỉnh sửa
              </Button>
            )}
            {selectedRound && (isActive || selectedRound.innovationRoundStatus === "COMPLETE") && (
              <>
                <Button variant="outline" size="sm" disabled={announcement.isPending} onClick={() => openAnnouncement("MAU_4")} className="gap-1.5"
                  title="Danh sách công bố — sáng kiến không chấm điểm">
                  <FileCheck2 className="h-4 w-4" aria-hidden />Mẫu 4
                </Button>
                <Button variant="outline" size="sm" disabled={announcement.isPending} onClick={() => openAnnouncement("MAU_5")} className="gap-1.5"
                  title="Danh sách công bố — sáng kiến có chấm điểm">
                  <FileCheck2 className="h-4 w-4" aria-hidden />Mẫu 5
                </Button>
              </>
            )}
            {selectedRound && isActive && (
              <Button variant="outline" size="sm" onClick={onAdvance} disabled={advanceRound.isPending} className="gap-1.5">
                {advanceRound.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <SkipForward className="h-4 w-4" aria-hidden />}
                Chuyển giai đoạn
              </Button>
            )}
            {selectedRound && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigateToTemplates(selectedRound.id)}
                className="gap-1.5 text-[#21409A]"
              >
                <FileCode className="h-4 w-4" aria-hidden />
                Biểu mẫu
              </Button>
            )}
            <Button size="sm" onClick={onNavigateToCreate} className="gap-1.5 bg-[#21409A] text-white hover:bg-[#1b347d]">
              <Plus className="h-4 w-4" aria-hidden />
              Tạo đợt mới
            </Button>
          </div>
        </div>
      </section>

      {/* ── Số liệu của đợt ── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatKpiCard index={0} title="Đã nộp" value={totalSubmissions} unit="hồ sơ" icon={FileText} colorTheme="blue" />
        <StatKpiCard index={1} title={INNOVATION_STATUS_CONFIG.PENDING_KHOA_REVIEW.label} value={waitingKhoa} unit="hồ sơ" icon={Clock} colorTheme="amber"
          share={shareOf(waitingKhoa)} shareLabel="tổng hồ sơ" />
        <StatKpiCard index={2} title={INNOVATION_STATUS_CONFIG.PENDING_TRUONG_REVIEW.label} value={waitingTruong} unit="hồ sơ" icon={FileCheck2} colorTheme="cyan"
          share={shareOf(waitingTruong)} shareLabel="tổng hồ sơ" />
        <StatKpiCard index={3} title={INNOVATION_STATUS_CONFIG.FINAL_APPROVED.label} value={recognizedCount} unit="sáng kiến" icon={Award} colorTheme="emerald"
          share={shareOf(recognizedCount)} shareLabel="tổng hồ sơ" />
      </div>

      {/* ── Giai đoạn ── */}
      <RoundPhaseList
        phases={phases}
        loading={loadingDetail}
        emptyAction={
          selectedRound && onEditRound ? (
            <Button variant="outline" size="sm" className="gap-1.5 text-[#21409A]" onClick={() => onEditRound(selectedRound)}>
              <Edit className="h-4 w-4" aria-hidden />
              Thiết lập giai đoạn
            </Button>
          ) : undefined
        }
      />

      {isActive && <DepartmentSchedulesCard roundId={selectedRound?.id} active />}
      {advanceDialog}

      <RoundPhaseJumpPanel roundId={selectedRound?.id} phases={phases} active={selectedRound?.innovationRoundStatus === "ACTIVE"} />

      {/* ── Tiêu chí chấm điểm ── */}
      {loadingDetail ? (
        <div className="flex justify-center rounded-xl border border-slate-200 bg-white p-6">
          <Loader2 className="h-5 w-5 animate-spin text-[#21409A]" aria-label="Đang tải" />
        </div>
      ) : (
        <ScoringCriteriaEvaluationList
          scoringCriteria={scoringCriteria}
          decision={decision}
          canEdit={isDraft}
          onEditCriteria={isDraft && selectedRound && onEditRound ? () => onEditRound(selectedRound) : undefined}
        />
      )}
    </div>
  );
}
