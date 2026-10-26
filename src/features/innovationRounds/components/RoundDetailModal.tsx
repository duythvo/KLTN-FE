import { useMemo } from "react";
import { format, isAfter, isWithinInterval } from "date-fns";
import {
  Calendar,
  Layers,
  FileSpreadsheet,
  Edit,
  Clock,
  AlertCircle,
  Loader2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useInnovationRoundDetail } from "../hooks/useInnovationRounds";
import { ScoringCriteriaEvaluationList } from "./ScoringCriteriaEvaluationList";
import type {
  InnovationRoundResponse,
  InnovationRoundStatus,
  PhaseType,
} from "@/services/innovationRound.types";

interface RoundDetailModalProps {
  roundId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (round: InnovationRoundResponse) => void;
  onConfigureTemplates?: (roundId: string) => void;
}

const STATUS_CONFIG: Record<
  InnovationRoundStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: "Bản nháp",
    className: "border-amber-200 text-amber-800 bg-amber-50",
  },
  ACTIVE: {
    label: "Đang hoạt động",
    className: "border-emerald-200 text-emerald-800 bg-emerald-50",
  },
  OPEN: {
    label: "Đang mở nhận hồ sơ",
    className: "border-blue-200 text-blue-800 bg-blue-50",
  },
  INACTIVE: {
    label: "Tạm dừng",
    className: "border-gray-200 text-gray-700 bg-gray-50",
  },
  COMPLETED: {
    label: "Đã hoàn thành",
    className: "border-indigo-200 text-indigo-800 bg-indigo-50",
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "border-red-200 text-red-800 bg-red-50",
  },
};

const PHASE_TYPE_LABELS: Record<PhaseType, { label: string; color: string }> = {
  SUBMISSION: { label: "Nộp hồ sơ", color: "bg-blue-50 text-blue-700 border-blue-200" },
  SCORING: { label: "Chấm điểm", color: "bg-purple-50 text-purple-700 border-purple-200" },
  ANNOUNCEMENT: { label: "Công bố", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

export function RoundDetailModal({
  roundId,
  isOpen,
  onClose,
  onEdit,
  onConfigureTemplates,
}: RoundDetailModalProps) {
  const { data: detail, isLoading } = useInnovationRoundDetail(
    isOpen && roundId ? roundId : undefined
  );

  const round = detail?.innovationRound;
  const decision = detail?.innovationDecisionResponse;
  const phases = useMemo(() => {
    const list = detail?.innovationPhases || [];
    return [...list].sort((a, b) => {
      if (a.phaseOrder != null && b.phaseOrder != null && a.phaseOrder !== b.phaseOrder) {
        return a.phaseOrder - b.phaseOrder;
      }
      if (a.startDate && b.startDate) {
        return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
      }
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [detail?.innovationPhases]);

  const scoringCriteria = decision?.scoringCriteria || [];

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "Chưa cập nhật";
    try {
      return format(new Date(dateStr), "dd/MM/yyyy");
    } catch {
      return dateStr;
    }
  };

  const getPhaseStatus = (startDate?: string, endDate?: string) => {
    if (!startDate || !endDate) return { status: "UPCOMING" as const, label: "Sắp tới", color: "text-gray-500 bg-gray-100" };
    const now = new Date();
    const s = new Date(startDate);
    const e = new Date(endDate);
    e.setHours(23, 59, 59, 999);

    if (isAfter(now, e)) {
      return { status: "COMPLETED" as const, label: "Đã hoàn thành", color: "text-emerald-700 bg-emerald-50 border-emerald-200" };
    }
    if (isWithinInterval(now, { start: s, end: e })) {
      return { status: "ACTIVE" as const, label: "Đang diễn ra", color: "text-blue-700 bg-blue-50 border-blue-200" };
    }
    return { status: "UPCOMING" as const, label: "Sắp diễn ra", color: "text-amber-700 bg-amber-50 border-amber-200" };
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

  const statusCfg = round
    ? STATUS_CONFIG[round.innovationRoundStatus] || STATUS_CONFIG.INACTIVE
    : STATUS_CONFIG.INACTIVE;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0 gap-0 rounded-2xl border-gray-200/90 shadow-2xl">
        {/* Header Banner */}
        <div className="sticky top-0 z-20 bg-white border-b border-gray-200/90 px-6 py-4 flex items-center justify-between">
          <DialogHeader className="space-y-1 text-left">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={`text-xs font-semibold px-2 py-0.5 ${statusCfg.className}`}>
                {statusCfg.label}
              </Badge>
              {(round?.academicYear || round?.acedamicYear) && (
                <Badge variant="secondary" className="bg-blue-50 text-[#21409A] font-semibold border border-blue-200 text-xs">
                  Năm học: {round?.academicYear || round?.acedamicYear}
                </Badge>
              )}
            </div>
            <DialogTitle className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight">
              {isLoading ? "Đang tải thông tin đợt sáng kiến..." : round?.name || "Chi tiết đợt sáng kiến"}
            </DialogTitle>
          </DialogHeader>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 bg-gray-50/50">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-[#21409A]" />
              <p className="mt-3 text-xs text-gray-500 font-medium">Đang tải đầy đủ thông tin đợt sáng kiến...</p>
            </div>
          ) : !round ? (
            <div className="text-center py-12">
              <AlertCircle className="h-10 w-10 text-amber-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-gray-800">Không tìm thấy thông tin đợt sáng kiến</p>
            </div>
          ) : (
            <>
              {/* 1. THÔNG TIN CHUNG & THỜI GIAN */}
              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-gray-100 pb-2">
                  <Calendar className="h-4 w-4 text-[#21409A]" />
                  <h3 className="text-sm font-bold text-gray-900">Thời gian & Mô tả đợt</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-lg bg-gray-50 p-2.5 border border-gray-100">
                    <span className="text-gray-500 block font-medium">Ngày bắt đầu</span>
                    <span className="font-semibold text-gray-900 mt-0.5 block">
                      {formatDate(round.startDate)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-2.5 border border-gray-100">
                    <span className="text-gray-500 block font-medium">Ngày kết thúc</span>
                    <span className="font-semibold text-gray-900 mt-0.5 block">
                      {formatDate(round.endDate)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-2.5 border border-gray-100">
                    <span className="text-gray-500 block font-medium">Quy mô thiết lập</span>
                    <span className="font-semibold text-[#21409A] mt-0.5 block">
                      {phases.length} giai đoạn • {scoringCriteria.length} nhóm tiêu chí
                    </span>
                  </div>
                </div>

                {round.description && (
                  <div className="mt-2 text-xs text-gray-600 bg-blue-50/40 rounded-lg p-3 border border-blue-100/60 leading-relaxed">
                    <span className="font-semibold text-gray-700 block mb-0.5">Mục đích / Mô tả đợt:</span>
                    {round.description}
                  </div>
                )}
              </div>

              {/* 2. DÒNG THỜI GIAN CÁC GIAI ĐOẠN */}
              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-[#21409A]" />
                    <h3 className="text-sm font-bold text-gray-900">
                      Các giai đoạn thực hiện ({phases.length} giai đoạn)
                    </h3>
                  </div>
                </div>

                {phases.length === 0 ? (
                  <p className="text-xs text-gray-500 py-3 text-center italic">
                    Chưa có giai đoạn nào được cấu hình cho đợt này.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {phases.map((phase, idx) => {
                      const phaseSt = getPhaseStatus(phase.startDate, phase.endDate);
                      const typeCfg = resolvePhaseTypeConfig(phase);

                      return (
                        <div
                          key={phase.id || idx}
                          className="rounded-lg border border-gray-200/90 bg-white p-3 hover:border-blue-200 transition-colors"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[#21409A] text-[11px] font-bold">
                                {idx + 1}
                              </span>
                              <span className="font-bold text-xs text-gray-900">
                                {phase.name}
                              </span>
                              <Badge variant="outline" className={`text-[10px] py-0 px-1.5 font-medium ${typeCfg.color}`}>
                                {typeCfg.label}
                              </Badge>
                            </div>

                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className={`text-[10px] py-0 px-1.5 font-semibold ${phaseSt.color}`}>
                                {phaseSt.label}
                              </Badge>
                              {phase.reviewCouncilLevel && (
                                <Badge variant="outline" className="text-[10px] py-0 px-1.5 bg-gray-50 text-gray-600 border-gray-200">
                                  Hội đồng: {phase.reviewCouncilLevel}
                                </Badge>
                              )}
                            </div>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-gray-600">
                            <div className="flex items-center gap-1 font-medium">
                              <Clock className="h-3.5 w-3.5 text-gray-400" />
                              <span>{formatDate(phase.startDate)} — {formatDate(phase.endDate)}</span>
                            </div>

                            {phase.isDeadline && (
                              <span className="inline-flex items-center gap-1 text-red-600 font-medium">
                                <AlertCircle className="h-3 w-3" /> Hạn chót nghiêm ngặt
                              </span>
                            )}

                            {phase.allowLateSubmission && (
                              <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                                Cho phép nộp bổ sung trễ
                              </span>
                            )}
                          </div>

                          {phase.description && (
                            <p className="mt-1.5 text-[11px] text-gray-500 italic bg-gray-50 p-2 rounded">
                              {phase.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. TIÊU CHUẨN & THANG ĐIỂM ĐÁNH GIÁ */}
              <ScoringCriteriaEvaluationList
                scoringCriteria={scoringCriteria}
                decision={decision}
              />
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="sticky bottom-0 z-20 bg-white border-t border-gray-200 px-6 py-3 flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs text-gray-700"
          >
            Đóng
          </Button>

          <div className="flex items-center gap-2">
            {round && onConfigureTemplates && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onConfigureTemplates(round.id);
                }}
                className="text-xs border-[#21409A]/30 text-[#21409A] hover:bg-[#21409A]/10 font-medium"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 mr-1" />
                Cấu hình biểu mẫu
              </Button>
            )}

            {round && onEdit && round.innovationRoundStatus === "DRAFT" && (
              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  onEdit(round);
                }}
                className="text-xs bg-[#21409A] hover:bg-[#21409A]/90 text-white font-medium"
                title="Chỉnh sửa thông tin đợt sáng kiến (Bản nháp)"
              >
                <Edit className="h-3.5 w-3.5 mr-1" />
                Chỉnh sửa đợt
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
