import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { councilApi } from "../api";
import { councilKeys } from "../hooks/useCouncils";
import {
  CRITERION_NOTE_MAX,
  EVALUATION_FIELDS,
  EVALUATION_MAX,
  RATING_LABELS,
  readScoreContent,
  scoreRating,
  type EvaluationKey,
} from "../scoring";
import type { CouncilCriterionScore, CouncilScoreRequest, CouncilScoringContext } from "@/services/council.types";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

interface ScoreDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  councilId: string;
  roundId?: string;
  reviewCouncilLevel: "KHOA" | "TRUONG";
  innovationId: string;
  innovationName: string;
  onSuccess?: () => void;
  /** Có khi chủ tịch yêu cầu chấm lại phiếu này. */
  rescoreReason?: string | null;
}

/** Hộp thoại chấm điểm một sáng kiến theo bộ tiêu chí của đợt, kèm phần đánh giá bắt buộc. */
export function ScoreDialog(props: ScoreDialogProps) {
  const context = useQuery({
    queryKey: [...councilKeys.all, "scoring-context", props.councilId, props.innovationId],
    queryFn: async () => (await councilApi.getScoringContext(props.councilId, props.innovationId)).data.result,
    enabled: props.open && !!props.innovationId,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  // Mỗi lần mở: ghi lại mốc dữ liệu đang có trong cache, chờ bản mới hơn rồi dựng form một lần.
  // Các lần tải lại sau đó (làm mới cache sau khi lưu phiếu khác…) không dựng lại form → không mất điểm/nhận xét đang nhập.
  const [wasOpen, setWasOpen] = useState(false);
  const [openedFrom, setOpenedFrom] = useState(0);
  if (props.open !== wasOpen) {
    setWasOpen(props.open);
    if (props.open) setOpenedFrom(context.dataUpdatedAt);
  }
  const waiting = !context.data || (context.isFetching && context.dataUpdatedAt <= openedFrom);

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{context.data?.ownScore ? "Phiếu chấm đã lưu" : "Chấm điểm"}</DialogTitle>
          <DialogDescription className="text-sm text-slate-700">{props.innovationName}</DialogDescription>
        </DialogHeader>
        {/* lý do chấm lại đã nằm trong khối "Được yêu cầu chấm lại" bên dưới khi phiếu có trạng thái đó */}
        {props.rescoreReason && context.data?.ownScore?.deviationStatus !== "RESCORE_REQUESTED" && (
          <div
            role="note"
            className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
          >
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <span className="font-semibold">Được yêu cầu chấm lại:</span> {props.rescoreReason}
            </span>
          </div>
        )}
        {/* chỉ chặn khi chưa có dữ liệu: tải lại ngầm (quay lại tab, làm mới cache) không được thay form đang nhập */}
        {waiting && !context.isError ? (
          <p role="status">Đang tải phiếu chấm…</p>
        ) : context.isError ? (
          <div role="alert" className="space-y-3">
            <p>Không thể tải phiếu chấm.</p>
            <Button variant="outline" onClick={() => context.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : props.open && context.data && !waiting ? (
          <>
            {context.data.ownScore?.deviationStatus === "RESCORE_REQUESTED" && (
              <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-semibold">Được yêu cầu chấm lại</p>
                <p className="mt-1">
                  Phiếu của bạn lệch {Math.abs(context.data.ownScore.deviationValue ?? 0).toFixed(1)} điểm so với trung
                  vị phiếu của hội đồng.
                  {context.data.ownScore.deviationReason ? (
                    <>
                      {" "}
                      Lý do: <span className="italic">{context.data.ownScore.deviationReason}</span>
                    </>
                  ) : null}
                </p>
                <p className="mt-1 text-xs">
                  Xem lại và lưu phiếu; nếu vẫn giữ điểm, người quản lý hội đồng sẽ quyết định chấp nhận.
                </p>
              </div>
            )}
            {/* key theo bài, không theo dataUpdatedAt: tải lại ngầm mà dựng lại form thì mất điểm + nhận xét đang nhập */}
            <ScoreForm key={`${props.innovationId}:${openedFrom}`} {...props} context={context.data} />
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ScoreForm({
  context,
  councilId,
  innovationId,
  onOpenChange,
  onSuccess,
}: ScoreDialogProps & { context: CouncilScoringContext }) {
  const cache = useQueryClient();
  const saved = readScoreContent(context.ownScore?.content);
  const [scores, setScores] = useState<Record<string, string>>(() => {
    const values: Record<string, string> = {};
    for (const criterion of saved.criteriaScores ?? []) {
      if (criterion.score !== undefined) values[criterion.id] = String(criterion.score);
      for (const child of criterion.subCriteriaScores ?? []) values[child.id] = String(child.score);
    }
    return values;
  });
  const [levels, setLevels] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (saved.criteriaScores ?? []).filter((c) => c.selectedLevelId).map((c) => [c.id, c.selectedLevelId!]),
    ),
  );
  const threshold = context.passingScore ?? 80;
  const [evaluation, setEvaluation] = useState<Record<EvaluationKey, string>>({
    strengths: saved.strengths ?? "",
    weaknesses: saved.weaknesses ?? "",
    recommendations: saved.recommendations ?? "",
  });
  const [notes, setNotes] = useState<Record<string, string>>(() =>
    Object.fromEntries((saved.criteriaScores ?? []).filter((c) => c.note).map((c) => [c.id, c.note!])),
  );
  const evaluated = EVALUATION_FIELDS.every((f) => evaluation[f.key].trim() !== "");
  const [hasViolation, setHasViolation] = useState(saved.hasViolation ?? false);
  const [violation, setViolation] = useState(saved.violation ?? "");
  const leaves = context.criteria
    .filter((c) => c.scoringMode !== "LEVEL")
    .flatMap((c) => (c.subCriteria.length ? c.subCriteria : [c]));
  const complete =
    context.criteria.length > 0 &&
    context.criteria
      .filter((c) => c.scoringMode === "LEVEL")
      .every((c) => c.subCriteria.some((l) => l.id === levels[c.id])) &&
    leaves.every(
      (c) =>
        scores[c.id]?.trim() !== "" &&
        scores[c.id] !== undefined &&
        Number.isInteger(Number(scores[c.id])) &&
        Number(scores[c.id]) >= 0 &&
        Number(scores[c.id]) <= c.maxScore,
    );
  const total =
    leaves.reduce((sum, c) => sum + (Number(scores[c.id]) || 0), 0) +
    context.criteria
      .filter((c) => c.scoringMode === "LEVEL")
      .reduce((sum, c) => sum + (c.subCriteria.find((l) => l.id === levels[c.id])?.maxScore ?? 0), 0);
  const rating = RATING_LABELS[scoreRating(total, threshold)];
  const noteInput = (criterionId: string) => (
    <Input
      aria-label="Nhận xét tiêu chí"
      placeholder="Nhận xét tiêu chí (không bắt buộc)"
      maxLength={CRITERION_NOTE_MAX}
      value={notes[criterionId] ?? ""}
      onChange={(event) => setNotes((previous) => ({ ...previous, [criterionId]: event.target.value }))}
      className="mt-2 h-8 text-sm"
    />
  );
  const save = useMutation({
    mutationFn: (body: CouncilScoreRequest) =>
      context.ownScore?.id
        ? councilApi.updateScore(councilId, innovationId, context.ownScore.id, body)
        : councilApi.scoreInnovation(councilId, innovationId, body),
    onSuccess: () => {
      onOpenChange(false);
      cache.invalidateQueries({ queryKey: councilKeys.all });
      cache.invalidateQueries({ queryKey: ["council-member-innovations"] });
      cache.invalidateQueries({ queryKey: ["dashboard"] });
      cache.invalidateQueries({ queryKey: ["innovation-reviews"] });
      cache.invalidateQueries({ queryKey: ["council-innovation-scores", councilId, innovationId] });
      toast.success(COMMON_UI_MESSAGES.scoreSheetSaved);
      onSuccess?.();
    },
    onError: (error) => toast.error(getErrorMessage(error, COMMON_UI_MESSAGES.scoreSheetSaveFailed)),
  });

  const scoreInput = (criterion: { id: string; name: string; maxScore: number }) => (
    <div key={criterion.id} className="flex items-center justify-between gap-4 py-2">
      <Label htmlFor={`score-${criterion.id}`} className="min-w-0 text-sm leading-relaxed">
        {criterion.name}
      </Label>
      <div className="flex shrink-0 items-center gap-2">
        <Input
          id={`score-${criterion.id}`}
          type="number"
          min={0}
          max={criterion.maxScore}
          step={1}
          required
          value={scores[criterion.id] ?? ""}
          onChange={(event) => setScores((previous) => ({ ...previous, [criterion.id]: event.target.value }))}
          className="w-20 text-center"
        />
        <span className="w-10 text-sm text-slate-600">/ {criterion.maxScore}</span>
      </div>
    </div>
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!context.canScore || !complete || !evaluated || save.isPending) return;
        const withNote = (entry: CouncilCriterionScore): CouncilCriterionScore =>
          notes[entry.id]?.trim() ? { ...entry, note: notes[entry.id].trim() } : entry;
        const criteriaScores: CouncilCriterionScore[] = context.criteria.map((c) =>
          withNote(
            c.scoringMode === "LEVEL"
              ? { id: c.id, selectedLevelId: levels[c.id] }
              : c.subCriteria.length
                ? {
                    id: c.id,
                    subCriteriaScores: c.subCriteria.map((sub) => ({ id: sub.id, score: Number(scores[sub.id]) })),
                  }
                : { id: c.id, score: Number(scores[c.id]) },
          ),
        );
        save.mutate({
          actualScore: total,
          scoreLevel: total >= threshold ? "DAT" : "KHONG_DAT",
          content: {
            ...saved,
            criteriaScores,
            strengths: evaluation.strengths.trim(),
            weaknesses: evaluation.weaknesses.trim(),
            recommendations: evaluation.recommendations.trim(),
            hasViolation,
            violation: hasViolation ? violation.trim() : null,
            decision: total >= threshold ? "THONG_QUA" : "KHONG_THONG_QUA",
            evaluatedAt: new Date().toISOString(),
          },
        });
      }}
    >
      {!context.canScore && (
        <p role="status" className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm">
          {context.blockedReason}
        </p>
      )}
      {context.canScore && context.warning && (
        <p role="status" className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {context.warning}
        </p>
      )}
      {context.ownScore && !saved.criteriaScores && (
        <p role="status" className="text-sm text-slate-700">
          Phiếu cũ: {context.ownScore.actualScore}/100 điểm. Nhập lại điểm theo tiêu chí để cập nhật.
        </p>
      )}
      <fieldset disabled={!context.canScore || save.isPending} className="min-w-0 space-y-4">
        {context.criteria.map((c) =>
          c.scoringMode === "LEVEL" ? (
            <fieldset key={c.id} className="space-y-2 rounded-md border border-slate-200 p-3">
              <legend className="px-1 font-semibold text-[#21409A]">
                {c.name} ({c.maxScore} điểm)
              </legend>
              {c.subCriteria.map((level) => (
                <label
                  key={level.id}
                  className="flex cursor-pointer items-start gap-3 rounded-md border border-slate-200 p-3 transition-colors has-[:checked]:border-[#21409A] has-[:checked]:bg-blue-50"
                >
                  <input
                    type="radio"
                    name={`criterion-${c.id}`}
                    value={level.id}
                    checked={levels[c.id] === level.id}
                    onChange={() => setLevels((previous) => ({ ...previous, [c.id]: level.id }))}
                    className="mt-1 accent-[#21409A]"
                  />
                  <span className="min-w-0 flex-1 text-sm leading-relaxed">{level.name}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{level.maxScore} đ</span>
                </label>
              ))}
              {noteInput(c.id)}
            </fieldset>
          ) : c.subCriteria.length ? (
            <section key={c.id} className="rounded-md border border-slate-200 p-3">
              <h3 className="font-semibold text-[#21409A]">
                {c.name} <span className="whitespace-nowrap">({c.maxScore} điểm)</span>
              </h3>
              {c.subCriteria.reduce((sum, sub) => sum + sub.maxScore, 0) < c.maxScore && (
                <p className="mt-1 text-sm text-slate-600">
                  Các mục con cho phép đạt tối đa {c.subCriteria.reduce((sum, sub) => sum + sub.maxScore, 0)} điểm.
                </p>
              )}
              {c.subCriteria.map(scoreInput)}
              {noteInput(c.id)}
            </section>
          ) : (
            <div key={c.id} className="rounded-md border border-slate-200 px-3 pb-3">
              {scoreInput(c)}
              {noteInput(c.id)}
            </div>
          ),
        )}
        <div className="flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-3 font-semibold">
          <span>Tổng điểm: {total}/100</span>
          <span className="flex items-center gap-2">
            <span className={total >= threshold ? "text-emerald-700" : "text-slate-600"}>
              {total >= threshold ? `Đạt ngưỡng ${threshold} điểm` : `Chưa đạt ${threshold} điểm`}
            </span>
            {complete && (
              <span className={`rounded-md border px-2 py-0.5 text-xs font-medium ${rating.className}`}>
                Xếp loại: {rating.label}
              </span>
            )}
          </span>
        </div>
        <section className="space-y-3 rounded-md border border-slate-200 p-3" aria-labelledby="evaluation-title">
          <h3 id="evaluation-title" className="text-sm font-semibold text-primary">
            Nhận xét, đánh giá
          </h3>
          {saved.comment && !saved.strengths && <p className="text-xs text-slate-500">Nhận xét cũ: {saved.comment}</p>}
          {EVALUATION_FIELDS.map((field) => (
            <div key={field.key} className="space-y-1.5">
              <Label htmlFor={`evaluation-${field.key}`}>{field.label} *</Label>
              <Textarea
                id={`evaluation-${field.key}`}
                rows={2}
                required
                maxLength={EVALUATION_MAX}
                placeholder={field.placeholder}
                value={evaluation[field.key]}
                onChange={(event) => setEvaluation((previous) => ({ ...previous, [field.key]: event.target.value }))}
              />
            </div>
          ))}
        </section>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="has-violation">Có vi phạm quy chế</Label>
          <Switch id="has-violation" checked={hasViolation} onCheckedChange={setHasViolation} />
        </div>
        {hasViolation && (
          <div className="space-y-2">
            <Label htmlFor="violation-detail">Nội dung vi phạm</Label>
            <Textarea
              id="violation-detail"
              required
              rows={2}
              maxLength={10000}
              value={violation}
              onChange={(event) => setViolation(event.target.value)}
            />
          </div>
        )}
      </fieldset>
      <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Đóng
        </Button>
        <Button
          type="submit"
          disabled={
            !context.canScore || !complete || !evaluated || save.isPending || (hasViolation && !violation.trim())
          }
        >
          {save.isPending ? "Đang lưu…" : context.ownScore ? "Lưu thay đổi" : "Lưu phiếu"}
        </Button>
      </div>
    </form>
  );
}
