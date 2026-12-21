import type { InnovationPhaseResponse } from "@/services/innovationRound.types";
import type { ReactNode } from "react";
import { PhaseTimeline } from "@/components/common/PhaseTimeline";
import { formatDay, phaseProgress, phaseStatus, phaseTitle, phaseTypeLabel } from "../roundDisplay";

interface RoundPhaseListProps {
  phases: InnovationPhaseResponse[];
  loading?: boolean;
  /** Shown under "Đợt này chưa có giai đoạn" (e.g. a "Thiết lập giai đoạn" button). */
  emptyAction?: ReactNode;
  /** Thao tác ở đầu khung giai đoạn. */
  actions?: ReactNode;
}

/** Các giai đoạn của đợt, vẽ bằng PhaseTimeline dùng chung. */
export function RoundPhaseList({ phases, loading, emptyAction, actions }: RoundPhaseListProps) {
  return (
    <PhaseTimeline
      progress={phaseProgress(phases)}
      loading={loading}
      emptyText="Đợt này chưa có giai đoạn"
      emptyAction={emptyAction}
      actions={actions}
      items={phases.map((phase, idx) => ({
        key: phase.id || String(idx),
        eyebrow: phaseTypeLabel(phase),
        title: phaseTitle(phase.name),
        dateText: `${formatDay(phase.startDate)} – ${formatDay(phase.endDate)}`,
        status: phaseStatus(phase.startDate, phase.endDate),
      }))}
    />
  );
}
