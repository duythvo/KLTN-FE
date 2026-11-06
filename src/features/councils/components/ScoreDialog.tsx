import { useState, useEffect } from "react";
import { Loader2, AlertTriangle, CheckCircle2, XCircle, Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useScoreInnovation } from "../hooks/useCouncils";
import type { CouncilScoreRequest } from "@/services/council.types";
import { toast } from "sonner";
import { useInnovationOperationWindow } from "@/features/innovationRounds/hooks/useInnovationOperationWindow";

interface ScoreDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  councilId: string;
  roundId?: string;
  reviewCouncilLevel: "KHOA" | "TRUONG";
  innovationId: string;
  innovationName: string;
  onSuccess?: () => void;
}

interface Criterion {
  id: string;
  name: string;
  maxScore: number;
  score: number;
}

const DEFAULT_CRITERIA: Criterion[] = [
  { id: "crit-1", name: "1. Tính mới, tính sáng tạo và khả năng ứng dụng thực tế", maxScore: 35, score: 30 },
  { id: "crit-2", name: "2. Hiệu quả kinh tế – xã hội hoặc cải tiến quản lý / giảng dạy", maxScore: 35, score: 30 },
  { id: "crit-3", name: "3. Khả năng nhân rộng và chất lượng báo cáo mô tả", maxScore: 30, score: 25 },
];

export function ScoreDialog({
  open,
  onOpenChange,
  councilId,
  roundId,
  reviewCouncilLevel,
  innovationId,
  innovationName,
  onSuccess,
}: ScoreDialogProps) {
  const { mutate: score, isPending } = useScoreInnovation(councilId, innovationId);
  const { data: operationWindow, refetch: refreshWindow } = useInnovationOperationWindow(roundId);
  const scoringAllowed = reviewCouncilLevel === "KHOA" ? operationWindow?.khoaScoringAllowed : operationWindow?.truongScoringAllowed;

  const [criteria, setCriteria] = useState<Criterion[]>(DEFAULT_CRITERIA);
  const [decision, setDecision] = useState<"THONG_QUA" | "KHONG_THONG_QUA">("THONG_QUA");
  const [comment, setComment] = useState("");
  const [hasViolation, setHasViolation] = useState(false);
  const [violationDetail, setViolationDetail] = useState("");

  // Calculate total score dynamically from criteria
  const totalScore = criteria.reduce((sum, c) => sum + (Number(c.score) || 0), 0);

  // Automatically adjust decision if score is >= 80
  useEffect(() => {
    if (totalScore >= 80 && !hasViolation) {
      setDecision("THONG_QUA");
    } else {
      setDecision("KHONG_THONG_QUA");
    }
  }, [totalScore, hasViolation]);

  const handleCriterionScoreChange = (id: string, value: number, max: number) => {
    const safeVal = Math.min(Math.max(0, value), max);
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, score: safeVal } : c))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const refreshed = await refreshWindow();
    const current = refreshed.data;
    if (refreshed.isError || !(reviewCouncilLevel === "KHOA" ? current?.khoaScoringAllowed : current?.truongScoringAllowed)) {
      toast.error("Hiện không trong giai đoạn chấm điểm của cấp hội đồng.");
      return;
    }

    if (totalScore < 0 || totalScore > 100) {
      toast.error("Tổng điểm phải nằm trong khoảng từ 0 đến 100");
      return;
    }

    if (hasViolation && !violationDetail.trim()) {
      toast.error("Vui lòng ghi rõ nội dung vi phạm");
      return;
    }

    const payloadContent = {
      decision,
      comment: comment.trim(),
      hasViolation,
      violation: hasViolation ? violationDetail.trim() : null,
      criteriaScores: criteria,
      evaluatedAt: new Date().toISOString(),
    };

    const body: CouncilScoreRequest = {
      actualScore: totalScore,
      scoreLevel: totalScore >= 80 && decision === "THONG_QUA" ? "DAT" : "KHONG_DAT",
      content: payloadContent as any,
    };

    score(body, {
      onSuccess: () => {
        toast.success(`Đã lưu phiếu chấm điểm thành công: ${totalScore} điểm (${decision === "THONG_QUA" ? "Thông qua" : "Không thông qua"})`);
        onOpenChange(false);
        onSuccess?.();
      },
      onError: (err: any) => {
        toast.error(err.response?.data?.message || "Chấm điểm thất bại");
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#21409A]" />
            <DialogTitle className="text-lg font-bold text-slate-900">
              Phiếu Chấm điểm & Thẩm định Sáng kiến
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-500 line-clamp-2 mt-1">
            Đề tài: <span className="font-semibold text-slate-800">{innovationName}</span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          {!scoringAllowed && <p role="status" className="rounded-md border border-slate-200 p-3 text-sm text-slate-700">
            Hiện không trong giai đoạn chấm điểm của cấp hội đồng. Giai đoạn công bố đã khóa thay đổi phiếu chấm.
          </p>}
          <fieldset disabled={!scoringAllowed || isPending} className="min-w-0 space-y-5">
          {/* ── Tiêu chí chấm điểm của đợt ── */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Tiêu chí chấm điểm theo thang điểm đợt
              </span>
              <span className="text-xs text-slate-500">Thang điểm 100</span>
            </div>

            <div className="space-y-3">
              {criteria.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-white p-3 border border-slate-200 shadow-2xs"
                >
                  <div className="flex-1 pr-2">
                    <p className="text-sm font-medium text-slate-800">{c.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5">Điểm tối đa: {c.maxScore} điểm</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Input
                      type="number"
                      min={0}
                      max={c.maxScore}
                      value={c.score}
                      onChange={(e) =>
                        handleCriterionScoreChange(c.id, Number(e.target.value), c.maxScore)
                      }
                      className="w-20 text-center font-bold text-slate-900"
                    />
                    <span className="text-xs text-slate-500">/ {c.maxScore}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Total score box */}
            <div className="flex items-center justify-between rounded-lg bg-blue-50/80 p-3.5 border border-blue-200">
              <div>
                <span className="text-sm font-semibold text-[#21409A]">Tổng điểm thẩm định:</span>
                <p className="text-xs text-slate-500">Chuẩn thông qua: từ 80 điểm trở lên</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-extrabold text-[#21409A]">{totalScore}</span>
                <span className="text-xs font-medium text-slate-500">/ 100 điểm</span>
              </div>
            </div>
          </div>

          {/* ── Quyết định thông qua ── */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-slate-800">
              Quyết định của thành viên hội đồng <span className="text-red-500">*</span>
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDecision("THONG_QUA")}
                className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium transition-all ${
                  decision === "THONG_QUA"
                    ? "border-emerald-600 bg-emerald-50/80 text-emerald-800 font-bold ring-2 ring-emerald-600/20"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Thông qua (Đạt yêu cầu)
              </button>
              <button
                type="button"
                onClick={() => setDecision("KHONG_THONG_QUA")}
                className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium transition-all ${
                  decision === "KHONG_THONG_QUA"
                    ? "border-red-500 bg-red-50/80 text-red-700 font-bold ring-2 ring-red-500/20"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <XCircle className="h-4 w-4 text-red-500" />
                Không thông qua
              </button>
            </div>
            {totalScore >= 80 && decision === "KHONG_THONG_QUA" && (
              <p className="text-xs text-amber-600 flex items-center gap-1 mt-1">
                <AlertTriangle className="h-3 w-3 shrink-0" />
                Lưu ý: Sáng kiến đạt {totalScore} điểm (&ge; 80đ) nhưng bạn đang chọn Không thông qua. Vui lòng ghi rõ lý do vào phần nhận xét.
              </p>
            )}
          </div>

          {/* ── Nhận xét đánh giá ── */}
          <div className="space-y-1.5">
            <Label htmlFor="council-comment" className="text-sm font-medium text-slate-800">
              Nhận xét & Đánh giá chuyên môn
            </Label>
            <Textarea
              id="council-comment"
              rows={3}
              placeholder="Nhận xét ưu điểm, hạn chế, tính thực tiễn và đóng góp của sáng kiến..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="resize-none text-sm"
            />
          </div>

          {/* ── Ghi nhận vi phạm (nếu có) ── */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="has-violation" className="text-sm font-medium text-slate-900 cursor-pointer">
                  Có vi phạm quy chế sáng kiến / NCKH không?
                </Label>
                <p className="text-xs text-slate-500">
                  Ví dụ: Trùng lặp nội dung, thiếu tài liệu minh chứng, vi phạm đạo đức nghiên cứu...
                </p>
              </div>
              <Switch
                id="has-violation"
                checked={hasViolation}
                onCheckedChange={setHasViolation}
              />
            </div>

            {hasViolation && (
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <Label htmlFor="violation-detail" className="text-xs font-semibold text-red-600">
                  Chi tiết nội dung vi phạm <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="violation-detail"
                  rows={2}
                  placeholder="Mô tả cụ thể hành vi hoặc điều khoản vi phạm..."
                  value={violationDetail}
                  onChange={(e) => setViolationDetail(e.target.value)}
                  className="border-red-300 focus-visible:ring-red-400 text-sm"
                />
              </div>
            )}
          </div>

          </fieldset>
          {/* ── Action Buttons ── */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isPending || !scoringAllowed}
              className="bg-[#21409A] hover:bg-[#21409A]/90 text-white min-w-[140px]"
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Lưu phiếu chấm điểm
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
