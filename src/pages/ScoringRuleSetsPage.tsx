import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScoringCriteriaEditor } from "@/features/innovationRounds/components/ScoringCriteriaEditor";
import { scoringRuleApi,ruleRequest } from "@/features/innovationRounds/scoringRuleApi";
import type { InnovationDecisionRequest } from "@/services/innovationRound.types";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

export default function ScoringRuleSetsPage() {
  const [archived,setArchived]=useState(false);
  const [editing,setEditing]=useState<{id?:string;value:InnovationDecisionRequest}|null>(null);
  const cache=useQueryClient();
  const query=useQuery({queryKey:["scoring-rule-sets",archived],queryFn:async()=>(await scoringRuleApi.list(archived)).data.result});
  const mutation=useMutation({mutationFn:(action:()=>Promise<unknown>)=>action(),onSuccess:()=>{cache.invalidateQueries({queryKey:["scoring-rule-sets"]});toast.success(COMMON_UI_MESSAGES.ruleSetSaved);setEditing(null);},onError:e=>toast.error(getErrorMessage(e, COMMON_UI_MESSAGES.ruleSetSaveFailed))});
  const change=(patch:Partial<InnovationDecisionRequest>)=>setEditing(previous=>previous?{...previous,value:{...previous.value,...patch}}:null);
  return <div className="mx-auto w-full max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-10">
    <PageHeader title="Bộ quy tắc điểm" breadcrumbs={[{label:"Quản lý đợt sáng kiến",href:"/innovation-rounds"},{label:"Bộ quy tắc điểm"}]} actions={<Button onClick={()=>setEditing({value:{title:"",decisionNumber:"",passingScore:80,scoringCriteriaRequests:[]}})}>Thêm bộ mới</Button>} />
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)} />Hiển thị cả bộ ngừng sử dụng</label>
    {query.isLoading?<p role="status">Đang tải bộ quy tắc…</p>:query.isError?<div role="alert">Không thể tải dữ liệu. <Button variant="outline" onClick={()=>query.refetch()}>Thử lại</Button></div>:<div className="grid gap-4 xl:grid-cols-2">{query.data?.map(rule=><Card key={rule.id}><CardContent className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{rule.title}</h2>{rule.defaultRule&&<span className="rounded bg-blue-100 px-2 py-1 text-sm text-[#21409A]">Mặc định</span>}{rule.archived&&<span className="text-sm text-slate-600">Ngừng sử dụng</span>}</div>
      <p className="text-sm text-slate-600">{rule.decisionNumber} · Ngưỡng đạt {rule.passingScore}/100 · {rule.used?"Đã được sử dụng":"Chưa sử dụng"}</p>
      <ul className="space-y-2">{rule.scoringCriteria.map(c=><li key={c.id}><details><summary className="cursor-pointer text-sm">{c.name} — {c.maxScore} điểm</summary><ul className="ml-4 mt-2 space-y-1 text-sm text-slate-600">{c.subCriteria?.map(s=><li key={s.id}>{s.maxScore} đ: {s.name}</li>)}</ul></details></li>)}</ul>
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setEditing({value:{...ruleRequest(rule),title:rule.title+" (bộ mới)"}})}>Tạo bộ mới từ bộ này</Button>
        {!rule.used&&!rule.archived&&<Button variant="outline" onClick={()=>setEditing({id:rule.id,value:ruleRequest(rule)})}>Chỉnh sửa</Button>}
        {!rule.defaultRule&&!rule.archived&&<><Button variant="outline" disabled={mutation.isPending} onClick={()=>mutation.mutate(()=>scoringRuleApi.makeDefault(rule.id))}>Đặt mặc định</Button><Button variant="outline" disabled={mutation.isPending} onClick={()=>mutation.mutate(()=>scoringRuleApi.archive(rule.id))}>Ngừng sử dụng</Button></>}
      </div>
    </CardContent></Card>)}</div>}
    {editing&&<Dialog open onOpenChange={open=>{if(!open&&!mutation.isPending)setEditing(null);}}><DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>{editing.id?"Chỉnh sửa bộ quy tắc":"Thêm bộ quy tắc"}</DialogTitle><DialogDescription>Bộ mới không thay đổi cấu hình của các đợt đã tạo.</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={e=>{e.preventDefault();mutation.mutate(()=>scoringRuleApi.save(editing.value,editing.id));}}><div className="space-y-1"><Label htmlFor="rule-title">Tên bộ quy tắc</Label><Input id="rule-title" required value={editing.value.title??""} onChange={e=>change({title:e.target.value})}/></div>
        <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label htmlFor="rule-number">Số quyết định</Label><Input id="rule-number" value={editing.value.decisionNumber??""} onChange={e=>change({decisionNumber:e.target.value})}/></div><div className="space-y-1"><Label htmlFor="rule-date">Ngày ban hành</Label><Input id="rule-date" type="date" value={editing.value.issuedDate??""} onChange={e=>change({issuedDate:e.target.value||undefined})}/></div></div>
        <ScoringCriteriaEditor criteria={editing.value.scoringCriteriaRequests??[]} passingScore={editing.value.passingScore??80} onChange={value=>change({scoringCriteriaRequests:value})} onPassingScore={value=>change({passingScore:value})}/>
        <div className="space-y-1"><Label htmlFor="rule-guide">Hướng dẫn</Label><Textarea id="rule-guide" value={editing.value.contentGuide??""} onChange={e=>change({contentGuide:e.target.value})}/></div>
        <div className="sticky bottom-0 flex justify-end gap-3 border-t bg-white py-3"><Button type="button" variant="outline" onClick={()=>setEditing(null)} disabled={mutation.isPending}>Hủy</Button><Button disabled={mutation.isPending}>{mutation.isPending?"Đang lưu…":"Lưu bộ quy tắc"}</Button></div>
      </form>
    </DialogContent></Dialog>}
  </div>;
}
