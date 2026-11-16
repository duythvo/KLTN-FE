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
    <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 sm:p-4 shadow-2xs space-y-3">
      {/* ── Tiêu đề & Tổng điểm ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-[#21409A]" />
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            Tiêu chuẩn & Thang điểm đánh giá
          </h3>
          <span className="text-[11px] text-slate-400">
            ({sortedCriteria.length} nhóm tiêu chí)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {totalMaxScore > 0 && (
            <Badge
              variant="outline"
              className="border-emerald-200 bg-emerald-50 text-emerald-800 font-bold text-xs"
            >
              Tổng thang điểm: {totalMaxScore} điểm · Ngưỡng đạt: {decision?.passingScore ?? 80}
            </Badge>
          )}

          {canEdit && onEditCriteria && (
            <button
              type="button"
              onClick={onEditCriteria}
              className="text-[11px] text-[#21409A] hover:underline flex items-center gap-1 font-medium cursor-pointer"
            >
              Sửa tiêu chí
            </button>
          )}
        </div>
      </div>

      {/* ── Thông tin Quyết định pháp lý đính kèm ── */}
      {decision && (
        <div className="rounded-lg bg-blue-50/50 p-3 border border-blue-100 text-xs space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="h-3.5 w-3.5 text-[#21409A]" />
            <span className="font-bold text-slate-800">Căn cứ quyết định:</span>
            <span className="font-bold text-[#21409A]">
              {decision.decisionNumber || "Quy định hoạt động sáng kiến"}
            </span>
            {decision.issuedDate && (
              <span className="text-slate-500 text-[11px]">
                (Ban hành ngày {formatDate(decision.issuedDate.toString())})
              </span>
            )}
          </div>
          {decision.title && (
            <p className="text-slate-600 text-[11px] font-medium leading-relaxed">
              {decision.title}
            </p>
          )}
        </div>
      )}

      {/* ── Danh sách tiêu chí (Điểm từ cao tới thấp) ── */}
      {sortedCriteria.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 px-4 text-center">
          <Scale className="h-8 w-8 text-slate-400 mb-1.5" />
          <p className="text-xs font-semibold text-slate-700">
            Chưa có tiêu chí đánh giá cho đợt này
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Dữ liệu tiêu chí đánh giá sẽ được áp dụng cho Hội đồng thẩm định và chấm điểm sáng kiến.
          </p>
        </div>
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
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#21409A] font-bold text-[11px] mt-0.5">
                      {cIdx + 1}
                    </span>
                    <h4 className="font-bold text-xs text-slate-900 leading-tight">
                      {criterion.name}
                    </h4>
                  </div>
                  <Badge
                    variant="secondary"
                    className="bg-indigo-50 text-indigo-800 font-bold text-[11px] border border-indigo-200 shrink-0"
                  >
                    Tối đa {criterion.maxScore}đ
                  </Badge>
                </div>

                <p className="mb-2 text-sm text-slate-600">{criterion.scoringMode === "LEVEL" ? "Chọn một mức đánh giá":"Cộng điểm các mục con / nhập điểm trực tiếp"}</p>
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
                          className={`flex items-start justify-between gap-2 text-[11px] p-2 rounded border transition-colors ${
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
                            className={`font-bold shrink-0 text-[11px] px-1.5 py-0.5 rounded whitespace-nowrap ${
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
    </div>
  );
}
