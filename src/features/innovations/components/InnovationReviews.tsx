import {useInnovationReviews,type ReviewGroup} from "../hooks/useInnovationReviews";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScoreDialog } from "@/features/councils/components/ScoreDialog";
import { SchoolVoteDialog } from "@/features/councils/components/SchoolVoteDialog";
import { EVALUATION_FIELDS, RATING_LABELS, readScoreContent } from "@/features/councils/scoring";

const roles:Record<string,string> = {CHU_TICH:"Chủ tịch",PHO_CHU_TICH:"Phó chủ tịch",THU_KY:"Thư ký",UY_VIEN:"Ủy viên",THANH_VIEN:"Thành viên"};
export function InnovationReviews({id,name,roundId,isScore=true}:{id:string;name:string;roundId?:string;isScore?:boolean}) {
  const query=useInnovationReviews(id);
  const [active,setActive]=useState<ReviewGroup|null>(null);
  if(!isScore) return <p className="rounded-lg border bg-white p-4 text-slate-600">Sáng kiến chỉ theo dõi, không chấm điểm hoặc biểu quyết.</p>;
  if(query.isPending) return <p role="status">Đang tải phiếu đánh giá…</p>;
  if(query.isError) return <div role="alert">Không tải được phiếu đánh giá. <Button variant="outline" onClick={() => query.refetch()}>Thử lại</Button></div>;
  return <div className="space-y-5">
    {!query.data?.length && <p className="rounded-lg border bg-white p-5 text-slate-600">Sáng kiến chưa được phân công vào hội đồng.</p>}
    {query.data?.map(group => <section key={group.councilId} className="rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b p-4">
        <div className="space-y-1"><h3 className="font-semibold text-[#21409A]">{group.councilName}</h3>
          <p className="text-sm text-slate-600">{group.submittedCount}/{group.eligibleCount} thành viên đã {group.level === "TRUONG" ? "bỏ phiếu":"chấm điểm"} · {group.provisional ? "Kết quả tạm tính":"Hội đồng đã đóng"}</p>
          {group.level === "TRUONG" ? <p className="text-sm">{group.yes} đồng ý · {group.no} không đồng ý · Cần {Math.floor(group.eligibleCount/2)+1} phiếu đồng ý</p>
            : <p className="text-sm">Trung bình: <strong>{group.averageScore?.toFixed(1) ?? "Chưa có điểm"}</strong> · Ngưỡng đạt: {group.passingScore}/100</p>}
        </div>
        {(group.canScore || group.canVote) && <Button onClick={() => setActive(group)}>{group.level === "TRUONG" ? "Biểu quyết":"Chấm / sửa điểm của tôi"}</Button>}
      </div>
      <div className="divide-y">{group.members.map(member => { const sheet = readScoreContent(member.content as never); const rating = sheet.rating ? RATING_LABELS[sheet.rating] : null; return <article key={member.memberId} className="space-y-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-medium">{member.name}</p><p className="text-sm text-slate-500">{roles[member.role] ?? member.role}</p></div>
          <span className={`rounded-md px-3 py-1 text-sm ${!member.eligible ? "bg-slate-100 text-slate-600":!member.submitted ? "bg-amber-50 text-amber-800":group.level === "TRUONG" && member.approved === false ? "bg-red-50 text-red-700":"bg-emerald-50 text-emerald-800"}`}>
            {!member.eligible ? "Tác giả / đồng tác giả — không tham gia":!member.submitted ? "Chưa gửi phiếu":group.level === "TRUONG" ? member.approved ? "Đồng ý":"Không đồng ý":`${member.score ?? 0}/100 điểm`}
            {group.level === "KHOA" && member.submitted && rating && <span className={`ml-2 rounded border px-1.5 py-0.5 text-xs font-medium ${rating.className}`}>{rating.label}</span>}</span>
        </div>
        {group.level === "KHOA" && sheet.strengths ? <dl className="grid gap-2 text-sm sm:grid-cols-3">
          {EVALUATION_FIELDS.map(field => <div key={field.key} className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{field.label}</dt>
            <dd className="mt-1 whitespace-pre-wrap text-slate-700">{sheet[field.key]}</dd>
          </div>)}
        </dl> : member.comment && <p className="whitespace-pre-wrap text-sm text-slate-700">{member.comment}</p>}
        {member.submitted && group.level === "KHOA" && <details className="text-sm"><summary className="cursor-pointer text-[#21409A]">Chi tiết điểm theo tiêu chí</summary><dl className="mt-2 space-y-2">
          {group.criteria.map(criterion => {
            const scored=member.content?.criteriaScores?.find(c => c.id === criterion.id);
            const level=criterion.subCriteria?.find(s => s.id === scored?.selectedLevelId);
            const points=level?.maxScore ?? scored?.score ?? scored?.subCriteriaScores?.reduce((sum,s) => sum+s.score,0);
            return <div key={criterion.id} className="rounded border p-3"><dt className="font-medium">{criterion.name}: {points ?? "—"}/{criterion.maxScore}</dt>
              {level && <dd className="mt-1 text-slate-600">{level.name}</dd>}
              {scored?.subCriteriaScores?.map(child => <dd key={child.id} className="mt-1 text-slate-600">{criterion.subCriteria?.find(c => c.id === child.id)?.name}: {child.score}</dd>)}
              {scored?.note && <dd className="mt-1 italic text-slate-600">Nhận xét: {scored.note}</dd>}
            </div>;
          })}</dl></details>}
        {member.updatedAt && <p className="text-sm text-slate-500">Gửi lúc {new Date(member.updatedAt).toLocaleString("vi-VN")}</p>}
      </article>; })}</div>
    </section>)}
    {active && (active.level === "TRUONG" ? <SchoolVoteDialog councilId={active.councilId} innovationId={id} name={name} onClose={() => setActive(null)} />
      : <ScoreDialog open councilId={active.councilId} innovationId={id} innovationName={name} roundId={roundId} reviewCouncilLevel="KHOA" onOpenChange={open => {if(!open)setActive(null);}} />)}
  </div>;
}
