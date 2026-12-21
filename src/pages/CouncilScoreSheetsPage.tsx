import { PageSkeleton } from "@/components/common/PageSkeleton";
import { pageCrumbs } from "@/constants/navigation";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowLeft, ClipboardList, MessageSquareText, AlertTriangle } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { councilApi } from "@/features/councils/api";
import { useCouncil } from "@/features/councils/hooks/useCouncils";
import { EVALUATION_FIELDS, RATING_LABELS, memberRoleLabel, memberScoreSheets } from "@/features/councils/scoring";
import { useInnovationRoundDetail } from "@/features/innovationRounds/hooks/useInnovationRounds";
import type { CouncilCriterionScore, CouncilScoreResponse } from "@/services/council.types";
import type { ScoringCriteriaResponse } from "@/services/innovationRound.types";

/** "x / max đ" for one criterion of a score sheet; LEVEL criteria also name the chosen level. */
function criterionResult(criterion: ScoringCriteriaResponse, scored?: CouncilCriterionScore) {
  if (!scored) return { score: undefined, detail: undefined };
  if (scored.selectedLevelId) {
    const level = criterion.subCriteria?.find((l) => l.id === scored.selectedLevelId);
    return { score: level?.maxScore, detail: level?.name };
  }
  if (scored.subCriteriaScores) {
    const parts = scored.subCriteriaScores.map((s) => ({
      sub: criterion.subCriteria?.find((c) => c.id === s.id),
      score: s.score,
    }));
    return { score: parts.reduce((sum, p) => sum + p.score, 0), parts };
  }
  return { score: scored.score, detail: undefined };
}

/** Phiếu chấm đầy đủ của mọi thành viên hội đồng cho một sáng kiến: điểm từng tiêu chí và phần đánh giá. */
export default function CouncilScoreSheetsPage() {
  const { id = "", innovationId = "" } = useParams<{ id: string; innovationId: string }>();
  const navigate = useNavigate();
  const { data: council, isLoading } = useCouncil(id);
  const { data: round } = useInnovationRoundDetail(council?.roundId);
  const decision = round?.innovationDecisionResponse;
  const passingScore = decision?.passingScore ?? 80;
  const criteria = [...(decision?.scoringCriteria ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const scores = useQuery({
    queryKey: ["council-innovation-scores", id, innovationId],
    queryFn: async () =>
      ((await councilApi.getInnovationScores(id, innovationId)).data?.result ?? []) as CouncilScoreResponse[],
    enabled: !!id && !!innovationId,
  });

  if (isLoading || scores.isLoading) {
    return <PageSkeleton />;
  }
  if (!council || scores.isError) {
    return (
      <div role="alert" className="mx-auto max-w-3xl py-16 text-center text-sm text-red-700">
        Không tải được phiếu chấm. Hãy thử lại.
      </div>
    );
  }

  const sheets = memberScoreSheets(council.members ?? [], scores.data ?? []);
  const innovationName = scores.data?.find((s) => s.innovationName)?.innovationName ?? "Sáng kiến";
  const scored = sheets.filter((s) => s.score);

  return (
    <div className="mx-auto max-w-5xl xl:max-w-none space-y-6 pb-16">
      <PageHeader
        breadcrumbs={pageCrumbs(
          council.reviewCouncilLevel === "TRUONG" ? "universityCouncils" : "facultyCouncils",
          { label: council.name, href: `/councils/${id}` },
          { label: "Phiếu chấm" },
        )}
        title={innovationName}
        badge={
          <Badge variant="outline" className="text-xs">
            {scored.length}/{sheets.length} phiếu · Chuẩn ≥ {passingScore}đ
          </Badge>
        }
        actions={
          <Button variant="outline" onClick={() => navigate(`/councils/${id}`)}>
            <ArrowLeft className="h-4 w-4" />
            Về hội đồng
          </Button>
        }
      />

      {sheets.map(({ member, score, content }) => {
        const passed = score && score.actualScore >= passingScore;
        return (
          <Card key={member.id} id={`member-${member.id}`} className="border border-slate-200 shadow-xs">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                icon={ClipboardList}
                title={
                  <span>
                    {member.fullName}{" "}
                    <span className="font-normal text-slate-500">· {memberRoleLabel(member.role)}</span>
                  </span>
                }
                actions={
                  score ? (
                    <>
                      <span className="text-lg font-bold text-[#21409A]">{score.actualScore}đ</span>
                      <Badge
                        className={
                          passed
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-red-200 bg-red-50 text-red-700"
                        }
                      >
                        {passed ? "Thông qua" : "Không thông qua"}
                      </Badge>
                      {content.rating && (
                        <Badge className={RATING_LABELS[content.rating].className}>
                          {RATING_LABELS[content.rating].label}
                        </Badge>
                      )}
                      {score.createdAt && (
                        <span className="text-sm text-slate-500">
                          {format(new Date(score.createdAt), "dd/MM/yyyy HH:mm")}
                        </span>
                      )}
                    </>
                  ) : (
                    <Badge variant="outline" className="text-slate-500">
                      Chưa chấm
                    </Badge>
                  )
                }
              />
              {score && (
                <>
                  {criteria.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-50 text-left text-slate-700">
                          <tr>
                            <th className="px-3 py-2 font-semibold">Tiêu chí</th>
                            <th className="w-28 px-3 py-2 text-right font-semibold">Điểm</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {criteria.map((c) => {
                            const scoredCriterion = content.criteriaScores?.find((s) => s.id === c.id);
                            const r = criterionResult(c, scoredCriterion);
                            return (
                              <tr key={c.id} className="align-top">
                                <td className="px-3 py-2">
                                  <div className="font-medium text-slate-900">{c.name}</div>
                                  {r.detail && <div className="text-slate-600">Mức: {r.detail}</div>}
                                  {"parts" in r &&
                                    r.parts?.map((p, i) => (
                                      <div key={i} className="text-slate-600">
                                        {p.sub?.name ?? "Tiêu chí con"}: {p.score}đ
                                      </div>
                                    ))}
                                  {scoredCriterion?.note && (
                                    <p className="mt-1 whitespace-pre-wrap text-slate-600">{scoredCriterion.note}</p>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-right font-semibold text-[#21409A]">
                                  {r.score ?? "—"} / {c.maxScore}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div className="space-y-3">
                    <h4 className="flex items-center gap-2 text-sm font-semibold text-primary">
                      <MessageSquareText className="h-4 w-4 text-[#21409A]" aria-hidden />
                      Nhận xét, đánh giá
                    </h4>
                    {EVALUATION_FIELDS.some((f) => content[f.key]) ? (
                      EVALUATION_FIELDS.map(
                        (f) =>
                          content[f.key] && (
                            <div key={f.key}>
                              <div className="text-sm font-medium text-slate-700">{f.label}</div>
                              <p className="whitespace-pre-wrap break-words text-sm text-slate-800">{content[f.key]}</p>
                            </div>
                          ),
                      )
                    ) : (
                      <p className="whitespace-pre-wrap break-words text-sm text-slate-800">{content.comment || "—"}</p>
                    )}
                  </div>
                  {content.hasViolation && (
                    <div
                      role="note"
                      className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
                      <span className="whitespace-pre-wrap break-words">
                        <b>Vi phạm:</b> {content.violation || "Có"}
                      </span>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
