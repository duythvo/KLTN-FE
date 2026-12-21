import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { InnovationRoundResponse } from "@/services/innovationRound.types";
import { AlertCircle, Calendar, Pencil, FileSpreadsheet, Loader2 } from "lucide-react";
import { useMemo } from "react";
import { useInnovationRoundDetail } from "../hooks/useInnovationRounds";
import { ROUND_STATUS, UNKNOWN_ROUND_STATUS, formatDay, sortPhases } from "../roundDisplay";
import { RoundPhaseList } from "./RoundPhaseList";
import { ScoringCriteriaEvaluationList } from "./ScoringCriteriaEvaluationList";

interface RoundDetailModalProps {
  roundId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (round: InnovationRoundResponse) => void;
  onConfigureTemplates?: (roundId: string) => void;
}

/** Hộp chi tiết đợt: thông tin, giai đoạn, bộ tiêu chí và biểu mẫu. */
export function RoundDetailModal({ roundId, isOpen, onClose, onEdit, onConfigureTemplates }: RoundDetailModalProps) {
  const { data: detail, isLoading } = useInnovationRoundDetail(isOpen && roundId ? roundId : undefined);

  const round = detail?.innovationRound;
  const decision = detail?.innovationDecisionResponse;
  const phases = useMemo(() => sortPhases(detail?.innovationPhases), [detail?.innovationPhases]);

  const scoringCriteria = decision?.scoringCriteria || [];

  const statusCfg = (round && ROUND_STATUS[round.innovationRoundStatus]) ?? UNKNOWN_ROUND_STATUS;
  const academicYear = round?.academicYear;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0 gap-0 rounded-2xl border-slate-200/90 shadow-2xl">
        {/* Header Banner */}
        <div className="sticky top-0 z-20 bg-white border-b border-slate-200/90 px-6 py-4 flex items-center justify-between">
          <DialogHeader className="space-y-2 text-left">
            <DialogTitle className="text-lg font-semibold text-slate-900">
              {isLoading ? "Đang tải…" : round?.name || "Chi tiết đợt sáng kiến"}
            </DialogTitle>
            {round && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-600">
                <Badge variant="outline" className={`font-medium ${statusCfg.className}`}>
                  {statusCfg.label}
                </Badge>
                {academicYear && <span className="font-medium text-slate-700">Năm học {academicYear}</span>}
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="h-4 w-4 text-slate-400" aria-hidden />
                  {formatDay(round.startDate)} – {formatDay(round.endDate)}
                </span>
              </div>
            )}
          </DialogHeader>
        </div>

        {/* Modal Body */}
        <div className="space-y-4 bg-slate-50/50 p-6">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-[#21409A]" aria-label="Đang tải" />
            </div>
          ) : !round ? (
            <div className="py-12 text-center">
              <AlertCircle className="mx-auto mb-2 h-10 w-10 text-amber-500" aria-hidden />
              <p className="text-sm font-semibold text-slate-800">Không tìm thấy đợt sáng kiến</p>
            </div>
          ) : (
            <>
              {round.description && (
                <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700 shadow-2xs">
                  {round.description}
                </p>
              )}
              <RoundPhaseList phases={phases} />
              <ScoringCriteriaEvaluationList scoringCriteria={scoringCriteria} decision={decision} />
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="sticky bottom-0 z-20 bg-white border-t border-slate-200 px-6 py-3 flex items-center justify-between">
          <Button variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>

          <div className="flex items-center gap-2">
            {round && onConfigureTemplates && (
              <Button
                variant="soft"
                size="sm"
                onClick={() => {
                  onClose();
                  onConfigureTemplates(round.id);
                }}
                className="gap-1.5 text-[#21409A]"
              >
                <FileSpreadsheet className="h-4 w-4" aria-hidden />
                Biểu mẫu
              </Button>
            )}

            {round && onEdit && round.innovationRoundStatus === "DRAFT" && (
              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  onEdit(round);
                }}
                className="gap-1.5 bg-[#21409A] text-white hover:bg-[#1b347d]"
              >
                <Pencil className="h-4 w-4" aria-hidden />
                Chỉnh sửa
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
