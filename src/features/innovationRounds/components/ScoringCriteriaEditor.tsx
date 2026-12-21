import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ScoringCriteriaRequest } from "@/services/innovationRound.types";
import { Plus, Trash2 } from "lucide-react";

// Colour code: indigo = a criterion's maximum, blue = a level's points, emerald = passing threshold.
const MAX_INPUT = "border-indigo-300 bg-indigo-50 font-semibold text-indigo-900 focus-visible:ring-indigo-300";
const LEVEL_INPUT = "border-blue-200 bg-blue-50 font-semibold text-[#21409A] focus-visible:ring-blue-300";
const DELETE = "text-red-600 hover:bg-red-50 hover:text-red-700";

/** Thang điểm: nhập / sửa, hoặc chỉ xem ({@code readOnly}) với cùng bố cục và màu. */
export function ScoringCriteriaEditor({
  criteria,
  passingScore,
  onChange,
  onPassingScore,
  readOnly = false,
}: {
  criteria: ScoringCriteriaRequest[];
  passingScore: number;
  onChange?: (value: ScoringCriteriaRequest[]) => void;
  onPassingScore?: (value: number) => void;
  readOnly?: boolean;
}) {
  const change = (value: ScoringCriteriaRequest[]) => onChange?.(value);
  const update = (index: number, value: Partial<ScoringCriteriaRequest>) =>
    change(criteria.map((c, i) => (i === index ? { ...c, ...value } : c)));
  const total = criteria.reduce((sum, c) => sum + c.maxScore, 0);
  return (
    <div className="space-y-4">
      {/* Summary bar: total of the criteria maxima next to the passing threshold */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div
          className={cn(
            "rounded-lg border p-3",
            total === 100 ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50",
          )}
        >
          <p className="text-xs font-medium text-slate-600">Tổng điểm tối đa</p>
          <p className={cn("text-2xl font-bold tabular-nums", total === 100 ? "text-emerald-700" : "text-red-700")}>
            {total}
            <span className="text-base font-medium">/100</span>
          </p>
          {total !== 100 && <p className="text-xs text-red-700">Tổng điểm các tiêu chí phải bằng 100</p>}
        </div>
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3">
          <Label htmlFor="rules-threshold" className="text-xs font-medium text-emerald-800">
            Ngưỡng đạt (đạt khi ≥)
          </Label>
          <div className="mt-1 flex items-center gap-2">
            <Input
              id="rules-threshold"
              type="number"
              min={1}
              max={100}
              value={passingScore}
              readOnly={readOnly}
              onChange={(e) => onPassingScore?.(Number(e.target.value))}
              className="w-24 border-emerald-300 bg-white text-lg font-bold text-emerald-800 tabular-nums focus-visible:ring-emerald-300"
            />
            <span className="text-sm text-emerald-800">/ 100 điểm</span>
          </div>
        </div>
      </div>

      {criteria.map((criterion, index) => {
        const levelSum = (criterion.subCriteriaRequests ?? []).reduce((s, c) => s + c.maxScore, 0);
        const levelMax = Math.max(0, ...(criterion.subCriteriaRequests ?? []).map((c) => c.maxScore));
        return (
          <section key={index} className="space-y-3 rounded-lg border border-slate-200 p-4">
            <div className="grid items-end gap-3 sm:grid-cols-[1fr_130px_auto]">
              <div className="space-y-1">
                <Label htmlFor={`criterion-name-${index}`}>Tiêu chí {index + 1}</Label>
                <Input
                  id={`criterion-name-${index}`}
                  value={criterion.name}
                  readOnly={readOnly}
                  onChange={(e) => update(index, { name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`criterion-max-${index}`} className="text-indigo-800">
                  Điểm tối đa
                </Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    id={`criterion-max-${index}`}
                    type="number"
                    min={1}
                    max={100}
                    value={criterion.maxScore}
                    readOnly={readOnly}
                    className={MAX_INPUT}
                    onChange={(e) => update(index, { maxScore: Number(e.target.value) })}
                  />
                  <span className="text-xs text-indigo-800">điểm</span>
                </div>
              </div>
              {!readOnly && (
                <Button
                  type="button"
                  variant="ghost"
                  className={DELETE}
                  onClick={() => change(criteria.filter((_, i) => i !== index))}
                  aria-label={`Xóa tiêu chí ${index + 1}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Xóa
                </Button>
              )}
            </div>
            <Label className="flex flex-wrap items-center gap-3">
              Cách tính điểm
              <select
                aria-label={`Cách tính tiêu chí ${index + 1}`}
                value={criterion.scoringMode ?? "SUM"}
                disabled={readOnly}
                onChange={(e) => update(index, { scoringMode: e.target.value as "SUM" | "LEVEL" })}
                className="w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm sm:w-auto"
              >
                <option value="LEVEL">Chọn một mức đánh giá</option>
                <option value="SUM">Cộng điểm mục con / nhập điểm trực tiếp</option>
              </select>
            </Label>
            {(criterion.subCriteriaRequests ?? []).map((child, childIndex) => (
              <div key={childIndex} className="grid items-start gap-2 sm:grid-cols-[1fr_110px_auto]">
                <Textarea
                  aria-label={`Nội dung mức ${index + 1}.${childIndex + 1}`}
                  value={child.name}
                  rows={2}
                  readOnly={readOnly}
                  onChange={(e) =>
                    update(index, {
                      subCriteriaRequests: criterion.subCriteriaRequests!.map((s, j) =>
                        j === childIndex ? { ...s, name: e.target.value } : s,
                      ),
                    })
                  }
                />
                <div className="flex items-center gap-1.5">
                  <Input
                    aria-label={`Điểm mức ${index + 1}.${childIndex + 1}`}
                    type="number"
                    min={criterion.scoringMode === "LEVEL" ? 0 : 1}
                    max={criterion.maxScore}
                    value={child.maxScore}
                    readOnly={readOnly}
                    className={LEVEL_INPUT}
                    onChange={(e) =>
                      update(index, {
                        subCriteriaRequests: criterion.subCriteriaRequests!.map((s, j) =>
                          j === childIndex ? { ...s, maxScore: Number(e.target.value) } : s,
                        ),
                      })
                    }
                  />
                  <span className="text-xs text-[#21409A]">đ</span>
                </div>
                {!readOnly && (
                  <Button
                    type="button"
                    variant="ghost"
                    className={DELETE}
                    aria-label={`Xóa mức ${index + 1}.${childIndex + 1}`}
                    onClick={() =>
                      update(index, {
                        subCriteriaRequests: criterion.subCriteriaRequests!.filter((_, j) => j !== childIndex),
                      })
                    }
                  >
                    Xóa mức
                  </Button>
                )}
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {readOnly ? (
                <span />
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    update(index, {
                      subCriteriaRequests: [
                        ...(criterion.subCriteriaRequests ?? []),
                        { name: "", maxScore: criterion.maxScore },
                      ],
                    })
                  }
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  Thêm {criterion.scoringMode === "LEVEL" ? "mức đánh giá" : "mục con"}
                </Button>
              )}
              {(criterion.subCriteriaRequests ?? []).length > 0 && (
                <span
                  className={cn(
                    "text-xs",
                    (criterion.scoringMode === "LEVEL" ? levelMax : levelSum) > criterion.maxScore
                      ? "text-red-700"
                      : "text-slate-600",
                  )}
                >
                  {criterion.scoringMode === "LEVEL" ? `Mức cao nhất: ${levelMax}` : `Tổng mục con: ${levelSum}`} /{" "}
                  {criterion.maxScore} điểm
                </span>
              )}
            </div>
          </section>
        );
      })}
      {!readOnly && (
        <Button
          type="button"
          variant="soft"
          onClick={() =>
            change([...criteria, { name: "", maxScore: 10, scoringMode: "LEVEL", subCriteriaRequests: [] }])
          }
        >
          <Plus className="h-4 w-4" aria-hidden />
          Thêm tiêu chí
        </Button>
      )}
    </div>
  );
}
