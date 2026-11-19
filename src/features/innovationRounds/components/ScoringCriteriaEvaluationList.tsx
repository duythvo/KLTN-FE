import { Badge } from "@/components/ui/badge";
import type {
InnovationDecisionResponse,
ScoringCriteriaResponse,
} from "@/services/innovationRound.types";
import { format } from "date-fns";
import {
FileText,
Scale,
} from "lucide-react";
import { useMemo } from "react";

interface ScoringCriteriaEvaluationListProps {
  scoringCriteria?: ScoringCriteriaResponse[];
  decision?: InnovationDecisionResponse;
  /** Mode: "view" (chỉ xem thông tin) hoặc "scoring" (cho thành viên hội đồng chấm điểm) */
  mode?: "view" | "scoring";
  /** Khi ở mode "scoring": Map lưu điểm đã chọn { [criterionId]: selectedSubCriteriaId } */
  selectedSubCriteriaIds?: Record<string, string>;
  /** Callback khi thành viên hội đồng chọn mức điểm */
  onSelectScore?: (
    criterionId: string,
    subCriterionId: string,
    score: number
  ) => void;
  /** Cho phép chỉnh sửa tiêu chuẩn (chỉ khi đợt ở trạng thái DRAFT) */
  onEditCriteria?: () => void;
  canEdit?: boolean;
}

export function ScoringCriteriaEvaluationList({
  scoringCriteria = [],
  decision,
  mode = "view",
  selectedSubCriteriaIds = {},
  onSelectScore,
  onEditCriteria,
  canEdit = false,
}: ScoringCriteriaEvaluationListProps) {
  // Sắp xếp các tiêu chí cha theo thứ tự và các tiêu chí con từ ĐIỂM CAO XUỐNG ĐIỂM THẤP
  const sortedCriteria = useMemo(() => {
    return scoringCriteria.map((c) => {
      const subs = [...(c.subCriteria || [])].sort((a, b) => {
        const scoreDiff = (b.maxScore ?? 0) - (a.maxScore ?? 0);
        if (scoreDiff !== 0) return scoreDiff;
        return (a.name || "").localeCompare(b.name || "");
      });
      return {
        ...c,
        subCriteria: subs,
      };
    });
  }, [scoringCriteria]);

  const totalMaxScore = useMemo(() => {
    return sortedCriteria.reduce((sum, c) => sum + (c.maxScore || 0), 0);
  }, [sortedCriteria]);

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return null;
    try {
      return format(new Date(dateStr), "dd/MM/yyyy");
    } catch {
      return dateStr;
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-4">
      {/* ── Tiêu đề, căn cứ & tổng điểm ── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Scale className="h-4 w-4 text-[#21409A]" aria-hidden />
            Tiêu chí chấm điểm
          </h3>
          {decision && (
            <p className="flex items-center gap-1.5 text-sm text-slate-600" title={decision.title}>
              <FileText className="h-4 w-4 text-slate-400" aria-hidden />
              Căn cứ <span className="font-medium text-[#21409A]">{decision.decisionNumber || "Quy định sáng kiến"}</span>
              {decision.issuedDate && <span className="tabular-nums">· {formatDate(decision.issuedDate.toString())}</span>}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {totalMaxScore > 0 && (
            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-sm font-medium text-emerald-800 tabular-nums">
              {totalMaxScore} điểm · Đạt ≥ {decision?.passingScore ?? 80}
            </Badge>
          )}
          {canEdit && onEditCriteria && (
            <button
              type="button"
              onClick={onEditCriteria}
              className="cursor-pointer text-sm font-medium text-[#21409A] hover:underline"
            >
              Sửa tiêu chí
            </button>
          )}
        </div>
      </div>

      {/* ── Danh sách tiêu chí (Điểm từ cao tới thấp) ── */}
      {sortedCriteria.length === 0 ? (
        <p className="py-6 text-center text-sm font-medium text-slate-600">Đợt này chưa có tiêu chí chấm điểm</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {sortedCriteria.map((criterion, cIdx) => (
            <div
              key={criterion.id || cIdx}
              className="rounded-lg border border-slate-200/90 bg-white p-3 flex flex-col justify-between hover:border-blue-200 transition-colors shadow-2xs"
            >
              <div>
                {/* Header Tiêu chí cha */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2 mb-2">
                  <div className="flex items-start gap-1.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#21409A] font-bold text-xs mt-0.5">
                      {cIdx + 1}
                    </span>
                    <h4 className="text-sm font-semibold leading-snug text-slate-900">
                      {criterion.name}
                    </h4>
                  </div>
                  <Badge
                    variant="secondary"
                    className="bg-indigo-50 text-indigo-800 font-bold text-xs border border-indigo-200 shrink-0"
                  >
                    Tối đa {criterion.maxScore}đ
                  </Badge>
                </div>

                {criterion.scoringMode === "LEVEL" && (
                  <span className="mb-2 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600">Chọn 1 mức</span>
                )}
                {/* Danh sách các mức thang điểm (Điểm cao -> Điểm thấp) */}
                {criterion.subCriteria && criterion.subCriteria.length > 0 && (
                  <div className="space-y-1.5 mt-2">
                    {criterion.subCriteria.map((sub, sIdx) => {
                      const isSelected =
                        mode === "scoring" &&
                        selectedSubCriteriaIds[criterion.id] === sub.id;

                      return (
                        <div
                          key={sub.id || sIdx}
                          onClick={() => {
                            if (mode === "scoring" && onSelectScore) {
                              onSelectScore(
                                criterion.id,
                                sub.id,
                                sub.maxScore || 0
                              );
                            }
                          }}
                          className={`flex items-start justify-between gap-2 text-xs p-2 rounded border transition-colors ${
                            mode === "scoring"
                              ? isSelected
                                ? "bg-blue-50 border-blue-400 text-blue-900 cursor-pointer shadow-xs"
                                : "bg-slate-50/70 border-slate-100 text-slate-700 hover:bg-blue-50/40 cursor-pointer"
                              : "bg-slate-50/70 border-slate-100 text-slate-700"
                          }`}
                        >
                          <div className="flex items-start gap-1.5">
                            {mode === "scoring" ? (
                              <input
                                type="radio"
                                name={`criteria_${criterion.id}`}
                                checked={isSelected}
                                onChange={() =>
                                  onSelectScore?.(
                                    criterion.id,
                                    sub.id,
                                    sub.maxScore || 0
                                  )
                                }
                                className="mt-0.5 text-[#21409A] focus:ring-[#21409A]"
                              />
                            ) : (
                              <span className="text-slate-400">•</span>
                            )}
                            <span className="leading-snug">{sub.name}</span>
                          </div>

                          <span
                            className={`font-bold shrink-0 text-xs px-1.5 py-0.5 rounded whitespace-nowrap ${
                              isSelected
                                ? "bg-[#21409A] text-white"
                                : "bg-blue-100/70 text-[#21409A]"
                            }`}
                          >
                            {sub.maxScore} đ
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
