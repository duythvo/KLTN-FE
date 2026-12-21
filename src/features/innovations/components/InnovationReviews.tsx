import { useInnovationReviews, type ReviewGroup } from "../hooks/useInnovationReviews";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScoreDialog } from "@/features/councils/components/ScoreDialog";
import { SchoolVoteDialog } from "@/features/councils/components/SchoolVoteDialog";
import { EVALUATION_FIELDS, RATING_LABELS, readScoreContent } from "@/features/councils/scoring";
import { Pagination } from "@/components/common/Pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const roles: Record<string, string> = {
  CHU_TICH: "Chủ tịch",
  PHO_CHU_TICH: "Phó chủ tịch",
  THU_KY: "Thư ký",
  UY_VIEN: "Ủy viên",
  THANH_VIEN: "Thành viên",
};
/** Kết quả xét duyệt của sáng kiến theo từng hội đồng (phiếu, điểm, biểu quyết). */
export function InnovationReviews({
  id,
  name,
  roundId,
  isScore = true,
}: {
  id: string;
  name: string;
  roundId?: string;
  isScore?: boolean;
}) {
  const query = useInnovationReviews(id);
  const [active, setActive] = useState<ReviewGroup | null>(null);
  if (!isScore)
    return (
      <p className="rounded-lg border bg-white p-4 text-slate-600">
        Sáng kiến chỉ theo dõi, không chấm điểm hoặc biểu quyết.
      </p>
    );
  if (query.isPending) return <p role="status">Đang tải phiếu đánh giá…</p>;
  if (query.isError)
    return (
      <div role="alert">
        Không tải được phiếu đánh giá.{" "}
        <Button variant="outline" onClick={() => query.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  return (
    <div className="space-y-5">
      {!query.data?.length && (
        <p className="rounded-lg border bg-white p-5 text-slate-600">Sáng kiến chưa được phân công vào hội đồng.</p>
      )}
      {query.data?.map((group) => (
        <section key={group.councilId} className="rounded-lg border border-slate-200 bg-white">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b p-4">
            <div className="space-y-1">
              <h3 className="font-semibold text-[#21409A]">{group.councilName}</h3>
              <p className="text-sm text-slate-600">
                {group.submittedCount}/{group.eligibleCount} thành viên đã {group.voting ? "bỏ phiếu" : "chấm điểm"} ·{" "}
                {group.provisional ? "Kết quả tạm tính" : "Hội đồng đã đóng"}
              </p>
              {group.voting ? (
                <p className="text-sm">
                  {group.yes} đồng ý · {group.no} không đồng ý · Cần {Math.ceil(group.eligibleCount / 2)} phiếu đồng ý
                  (≥ 50%)
                </p>
              ) : (
                <p className="text-sm">
                  Trung bình: <strong>{group.averageScore?.toFixed(1) ?? "Chưa có điểm"}</strong> · Ngưỡng đạt:{" "}
                  {group.passingScore}/100
                </p>
              )}
            </div>
            {(group.canScore || group.canVote) && (
              <Button onClick={() => setActive(group)}>
                {group.voting ? "Biểu quyết" : "Chấm / sửa điểm của tôi"}
              </Button>
            )}
          </div>
          <ReviewTable group={group} />
        </section>
      ))}
      {active &&
        (active.voting ? (
          <SchoolVoteDialog
            councilId={active.councilId}
            innovationId={id}
            name={name}
            onClose={() => setActive(null)}
          />
        ) : (
          <ScoreDialog
            open
            councilId={active.councilId}
            innovationId={id}
            innovationName={name}
            roundId={roundId}
            reviewCouncilLevel={active.level === "TRUONG" ? "TRUONG" : "KHOA"}
            onOpenChange={(open) => {
              if (!open) setActive(null);
            }}
          />
        ))}
    </div>
  );
}

/** Phiếu của từng thành viên một hội đồng: dạng bảng, mặc định 5 người một trang để trang không quá dài. */
function ReviewTable({ group }: { group: ReviewGroup }) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5);
  const totalPages = Math.max(1, Math.ceil(group.members.length / pageSize));
  const current = Math.min(page, totalPages - 1);
  const rows = group.members.slice(current * pageSize, current * pageSize + pageSize);
  const school = !!group.voting;
  return (
    <div className="space-y-3 p-4">
      <div className="overflow-x-auto rounded-md border border-slate-200">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-12 text-center">STT</TableHead>
              <TableHead className="min-w-[160px]">Thành viên</TableHead>
              <TableHead className="min-w-[140px]">{school ? "Biểu quyết" : "Điểm / xếp loại"}</TableHead>
              <TableHead className="min-w-[280px]">{school ? "Lý do" : "Nhận xét"}</TableHead>
              <TableHead className="min-w-[130px]">Gửi lúc</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((member, index) => {
              const sheet = readScoreContent(member.content as never);
              const rating = sheet.rating ? RATING_LABELS[sheet.rating] : null;
              return (
                <TableRow key={member.memberId} className="align-top">
                  <TableCell className="text-center text-slate-500">{current * pageSize + index + 1}</TableCell>
                  <TableCell>
                    <p className="font-medium">{member.name}</p>
                    <p className="text-xs text-slate-500">{roles[member.role] ?? member.role}</p>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-block rounded-md px-2 py-1 text-xs ${!member.eligible ? "bg-slate-100 text-slate-600" : !member.submitted ? "bg-amber-50 text-amber-800" : school && member.approved === false ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}
                    >
                      {!member.eligible
                        ? "Không tham gia"
                        : !member.submitted
                          ? "Chưa gửi phiếu"
                          : school
                            ? member.approved
                              ? "Đồng ý"
                              : "Không đồng ý"
                            : `${member.score ?? 0}/100 điểm`}
                    </span>
                    {!school && member.submitted && rating && (
                      <span
                        className={`mt-1 block w-fit rounded border px-1.5 py-0.5 text-xs font-medium ${rating.className}`}
                      >
                        {rating.label}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal text-sm">
                    {!school && sheet.strengths ? (
                      <dl className="space-y-1.5">
                        {EVALUATION_FIELDS.map((field) => (
                          <div key={field.key}>
                            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              {field.label}
                            </dt>
                            <dd
                              className="line-clamp-4 whitespace-pre-wrap break-words text-slate-700"
                              title={sheet[field.key]}
                            >
                              {sheet[field.key] || "—"}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : member.comment ? (
                      <p className="line-clamp-4 whitespace-pre-wrap break-words text-slate-700" title={member.comment}>
                        {member.comment}
                      </p>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                    {member.submitted && !school && (
                      <details className="mt-2 text-sm">
                        <summary className="cursor-pointer text-[#21409A]">Chi tiết điểm theo tiêu chí</summary>
                        <dl className="mt-2 space-y-2">
                          {group.criteria.map((criterion) => {
                            const scored = member.content?.criteriaScores?.find((c) => c.id === criterion.id);
                            const level = criterion.subCriteria?.find((sub) => sub.id === scored?.selectedLevelId);
                            const points =
                              level?.maxScore ??
                              scored?.score ??
                              scored?.subCriteriaScores?.reduce((sum, sub) => sum + sub.score, 0);
                            return (
                              <div key={criterion.id} className="rounded border p-2">
                                <dt className="font-medium">
                                  {criterion.name}: {points ?? "—"}/{criterion.maxScore}
                                </dt>
                                {level && <dd className="mt-1 text-slate-600">{level.name}</dd>}
                                {scored?.subCriteriaScores?.map((child) => (
                                  <dd key={child.id} className="mt-1 text-slate-600">
                                    {criterion.subCriteria?.find((c) => c.id === child.id)?.name}: {child.score}
                                  </dd>
                                ))}
                                {scored?.note && (
                                  <dd className="mt-1 italic text-slate-600">Nhận xét: {scored.note}</dd>
                                )}
                              </div>
                            );
                          })}
                        </dl>
                      </details>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-slate-500">
                    {member.updatedAt ? new Date(member.updatedAt).toLocaleString("vi-VN") : "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <Pagination
        page={current}
        pageSize={pageSize}
        totalElements={group.members.length}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(0);
        }}
        pageSizeOptions={[5, 10, 20]}
      />
    </div>
  );
}
