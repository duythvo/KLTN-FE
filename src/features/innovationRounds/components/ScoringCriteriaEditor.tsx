import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ScoringCriteriaRequest } from "@/services/innovationRound.types";

export function ScoringCriteriaEditor({ criteria, passingScore, onChange, onPassingScore }: {
  criteria: ScoringCriteriaRequest[]; passingScore: number; onChange: (value: ScoringCriteriaRequest[]) => void; onPassingScore: (value:number) => void;
}) {
  const update = (index:number, value:Partial<ScoringCriteriaRequest>) => onChange(criteria.map((c,i) => i === index ? {...c,...value}:c));
  const total = criteria.reduce((sum,c) => sum+c.maxScore,0);
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-4"><p className={total === 100 ? "font-semibold text-emerald-700" : "font-semibold text-red-700"}>Tổng điểm tối đa: {total}/100</p>
      <div className="space-y-1"><Label htmlFor="rules-threshold">Ngưỡng đạt /100</Label><Input id="rules-threshold" type="number" min={1} max={100} value={passingScore} onChange={e => onPassingScore(Number(e.target.value))} className="w-28" /></div></div>
    {criteria.map((criterion,index) => <section key={index} className="space-y-3 rounded-lg border border-slate-200 p-4">
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_100px_auto]">
        <div className="space-y-1"><Label htmlFor={`criterion-name-${index}`}>Tiêu chí {index+1}</Label><Input id={`criterion-name-${index}`} value={criterion.name} onChange={e => update(index,{name:e.target.value})} /></div>
        <div className="space-y-1"><Label htmlFor={`criterion-max-${index}`}>Điểm tối đa</Label><Input id={`criterion-max-${index}`} type="number" min={1} max={100} value={criterion.maxScore} onChange={e => update(index,{maxScore:Number(e.target.value)})} /></div>
        <Button type="button" variant="outline" onClick={() => onChange(criteria.filter((_,i) => i!==index))} aria-label={`Xóa tiêu chí ${index+1}`}>Xóa</Button>
      </div>
      <Label className="flex flex-wrap items-center gap-3">Cách tính điểm<select aria-label={`Cách tính tiêu chí ${index+1}`} value={criterion.scoringMode ?? "SUM"} onChange={e => update(index,{scoringMode:e.target.value as "SUM"|"LEVEL"})} className="w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm sm:w-auto"><option value="LEVEL">Chọn một mức đánh giá</option><option value="SUM">Cộng điểm mục con / nhập điểm trực tiếp</option></select></Label>
      {(criterion.subCriteriaRequests ?? []).map((child,childIndex) => <div key={childIndex} className="grid items-start gap-2 sm:grid-cols-[1fr_90px_auto]">
        <Textarea aria-label={`Nội dung mức ${index+1}.${childIndex+1}`} value={child.name} rows={2} onChange={e => update(index,{subCriteriaRequests:criterion.subCriteriaRequests!.map((s,j) => j===childIndex?{...s,name:e.target.value}:s)})} />
        <Input aria-label={`Điểm mức ${index+1}.${childIndex+1}`} type="number" min={criterion.scoringMode === "LEVEL" ? 0:1} max={criterion.maxScore} value={child.maxScore} onChange={e => update(index,{subCriteriaRequests:criterion.subCriteriaRequests!.map((s,j) => j===childIndex?{...s,maxScore:Number(e.target.value)}:s)})} />
        <Button type="button" variant="ghost" aria-label={`Xóa mức ${index+1}.${childIndex+1}`} onClick={() => update(index,{subCriteriaRequests:criterion.subCriteriaRequests!.filter((_,j) => j!==childIndex)})}>Xóa mức</Button>
      </div>)}
      <Button type="button" variant="outline" onClick={() => update(index,{subCriteriaRequests:[...(criterion.subCriteriaRequests ?? []),{name:"",maxScore:criterion.maxScore}]})}>Thêm {criterion.scoringMode === "LEVEL" ? "mức đánh giá":"mục con"}</Button>
    </section>)}
    <Button type="button" variant="outline" onClick={() => onChange([...criteria,{name:"",maxScore:10,scoringMode:"LEVEL",subCriteriaRequests:[]}])}>Thêm tiêu chí</Button>
  </div>;
}
