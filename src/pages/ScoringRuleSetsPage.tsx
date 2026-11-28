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
import { WordMiniEditor } from "@/features/innovationRounds/components/WordMiniEditor";
import DOMPurify from "dompurify";
import { ScoringCriteriaEditor } from "@/features/innovationRounds/components/ScoringCriteriaEditor";
import { scoringRuleApi,ruleRequest,decisionFileApi,pdfProblem } from "@/features/innovationRounds/scoringRuleApi";
import { FileText, Upload, X } from "lucide-react";
import type { InnovationDecisionRequest } from "@/services/innovationRound.types";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

export default function ScoringRuleSetsPage() {
  const [archived,setArchived]=useState(false);
  const [editing,setEditing]=useState<{id?:string;value:InnovationDecisionRequest;file?:File|null;currentFile?:string;removeFile?:boolean}|null>(null);
  const cache=useQueryClient();
  const query=useQuery({queryKey:["scoring-rule-sets",archived],queryFn:async()=>(await scoringRuleApi.list(archived)).data.result});
  const mutation=useMutation({mutationFn:(action:()=>Promise<unknown>)=>action(),onSuccess:()=>{cache.invalidateQueries({queryKey:["scoring-rule-sets"]});toast.success(COMMON_UI_MESSAGES.ruleSetSaved);setEditing(null);},onError:e=>toast.error(getErrorMessage(e, COMMON_UI_MESSAGES.ruleSetSaveFailed))});
  const pickPdf=(file:File|undefined,apply:(file:File)=>void)=>{if(!file)return;const problem=pdfProblem(file);if(problem){toast.error(problem);return;}apply(file);};
  const save=async(e:NonNullable<typeof editing>)=>{
    const saved=(await scoringRuleApi.save(e.value,e.id)).data.result;
    if(e.file)await decisionFileApi.upload(saved.id,e.file);
    else if(e.removeFile&&e.currentFile)await decisionFileApi.remove(saved.id);
  };
  const fileMutation=useMutation({mutationFn:({id,file}:{id:string;file:File})=>decisionFileApi.upload(id,file),onSuccess:()=>{cache.invalidateQueries({queryKey:["scoring-rule-sets"]});toast.success("Đã đính kèm file PDF quyết định");},onError:e=>toast.error(getErrorMessage(e,"Không thể tải file PDF lên"))});
  const openPdf=(id:string)=>decisionFileApi.open(id).catch(e=>toast.error(getErrorMessage(e,"Không mở được file PDF")));
  const change=(patch:Partial<InnovationDecisionRequest>)=>setEditing(previous=>previous?{...previous,value:{...previous.value,...patch}}:null);
  return <div className="mx-auto w-full max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-10">
    <PageHeader title="Quyết định & thang điểm" breadcrumbs={[{label:"Quản lý đợt sáng kiến",href:"/innovation-rounds"},{label:"Quyết định & thang điểm"}]} actions={<Button onClick={()=>setEditing({value:{title:"",decisionNumber:"",passingScore:80,scoringCriteriaRequests:[]}})}>Thêm quyết định</Button>} />
    <p className="text-sm text-slate-600">Mỗi mục là một quyết định ban hành quy định sáng kiến, gồm tiêu chuẩn công nhận (Điều 4) và thang điểm. Khi tạo đợt, quyết định được chọn sẽ được sao chép vào đợt.</p>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)} />Hiển thị cả quyết định ngừng sử dụng</label>
    {query.isLoading?<p role="status">Đang tải danh sách quyết định…</p>:query.isError?<div role="alert">Không thể tải dữ liệu. <Button variant="outline" onClick={()=>query.refetch()}>Thử lại</Button></div>:<div className="grid gap-4 xl:grid-cols-2">{query.data?.map(rule=><Card key={rule.id}><CardContent className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{rule.title}</h2>{rule.defaultRule&&<span className="rounded bg-blue-100 px-2 py-1 text-sm text-[#21409A]">Mặc định</span>}{rule.archived&&<span className="text-sm text-slate-600">Ngừng sử dụng</span>}</div>
      <p className="text-sm text-slate-600">Số {rule.decisionNumber||"—"}{rule.issuedDate&&<> · ban hành {new Date(rule.issuedDate).toLocaleDateString("vi-VN")}</>} · Ngưỡng đạt {rule.passingScore}/100 · {rule.used?"Đã được sử dụng":"Chưa sử dụng"}</p>
      {rule.contentGuide&&<details><summary className="cursor-pointer text-sm font-medium">Tiêu chuẩn công nhận (Điều 4)</summary><div className="prose prose-sm mt-2 max-w-none text-slate-700" dangerouslySetInnerHTML={{__html:DOMPurify.sanitize(rule.contentGuide)}}/></details>}
      <p className="text-sm font-medium">Thang điểm</p>
      <ul className="space-y-2">{rule.scoringCriteria.map(c=><li key={c.id}><details><summary className="cursor-pointer text-sm">{c.name} — {c.maxScore} điểm</summary><ul className="ml-4 mt-2 space-y-1 text-sm text-slate-600">{c.subCriteria?.map(s=><li key={s.id}>{s.maxScore} đ: {s.name}</li>)}</ul></details></li>)}</ul>
      <div className="flex flex-wrap items-center gap-2 text-sm">{rule.decisionFileName?<><Button type="button" variant="link" className="h-auto gap-1 p-0" onClick={()=>openPdf(rule.id)}><FileText className="h-4 w-4"/>{rule.decisionFileName}</Button></>:<span className="text-slate-500">Chưa đính kèm file PDF quyết định.</span>}
        <label className="inline-flex cursor-pointer items-center gap-1 text-[#21409A] hover:underline"><Upload className="h-4 w-4"/>{rule.decisionFileName?"Thay file":"Đính kèm PDF"}<input type="file" accept=".pdf,application/pdf" className="sr-only" disabled={fileMutation.isPending} onChange={e=>{pickPdf(e.target.files?.[0],file=>fileMutation.mutate({id:rule.id,file}));e.target.value="";}}/></label></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setEditing({value:{...ruleRequest(rule),title:rule.title+" (bản mới)"}})}>Tạo quyết định mới từ mục này</Button>
        {!rule.used&&!rule.archived&&<Button variant="outline" onClick={()=>setEditing({id:rule.id,value:ruleRequest(rule),currentFile:rule.decisionFileName})}>Chỉnh sửa</Button>}
        {!rule.defaultRule&&!rule.archived&&<><Button variant="outline" disabled={mutation.isPending} onClick={()=>mutation.mutate(()=>scoringRuleApi.makeDefault(rule.id))}>Đặt mặc định</Button><Button variant="outline" disabled={mutation.isPending} onClick={()=>mutation.mutate(()=>scoringRuleApi.archive(rule.id))}>Ngừng sử dụng</Button></>}
      </div>
    </CardContent></Card>)}</div>}
    {editing&&<Dialog open onOpenChange={open=>{if(!open&&!mutation.isPending)setEditing(null);}}><DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>{editing.id?"Chỉnh sửa quyết định":"Thêm quyết định"}</DialogTitle><DialogDescription>Thay đổi ở thư viện không ảnh hưởng các đợt đã tạo (mỗi đợt giữ bản sao riêng).</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={e=>{e.preventDefault();mutation.mutate(()=>save(editing));}}><div className="space-y-1"><Label htmlFor="rule-title">Tên quyết định <span className="text-red-500">*</span></Label><Input id="rule-title" required value={editing.value.title??""} onChange={e=>change({title:e.target.value})}/></div>
        <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label htmlFor="rule-number">Số quyết định <span className="text-red-500">*</span></Label><Input id="rule-number" required placeholder="VD: 142/QĐ-ĐHCN" value={editing.value.decisionNumber??""} onChange={e=>change({decisionNumber:e.target.value})}/></div><div className="space-y-1"><Label htmlFor="rule-date">Ngày ban hành</Label><Input id="rule-date" type="date" value={editing.value.issuedDate??""} onChange={e=>change({issuedDate:e.target.value||undefined})}/></div></div>
        <div className="space-y-1"><Label htmlFor="rule-file">File PDF quyết định</Label>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {editing.file?<span>{editing.file.name}</span>:editing.currentFile&&!editing.removeFile?<span>{editing.currentFile}</span>:<span className="text-slate-500">Chưa có file</span>}
            {(editing.file||(editing.currentFile&&!editing.removeFile))&&<Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-red-600" onClick={()=>setEditing(p=>p?{...p,file:null,removeFile:true}:null)}><X className="h-3.5 w-3.5"/>Gỡ</Button>}
            <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-dashed px-3 py-1 text-[#21409A] hover:bg-slate-50"><Upload className="h-4 w-4"/>Chọn file PDF<input id="rule-file" type="file" accept=".pdf,application/pdf" className="sr-only" onChange={e=>{pickPdf(e.target.files?.[0],file=>setEditing(p=>p?{...p,file}:null));e.target.value="";}}/></label>
          </div></div>
        <div className="space-y-1"><Label>Tiêu chuẩn công nhận (Điều 4)</Label><WordMiniEditor value={editing.value.contentGuide??""} onChange={value=>change({contentGuide:value})} placeholder="Soạn nội dung Điều 4 — tiêu chuẩn công nhận sáng kiến..."/></div>
        <ScoringCriteriaEditor criteria={editing.value.scoringCriteriaRequests??[]} passingScore={editing.value.passingScore??80} onChange={value=>change({scoringCriteriaRequests:value})} onPassingScore={value=>change({passingScore:value})}/>
        <div className="sticky bottom-0 flex justify-end gap-3 border-t bg-white py-3"><Button type="button" variant="outline" onClick={()=>setEditing(null)} disabled={mutation.isPending}>Hủy</Button><Button disabled={mutation.isPending}>{mutation.isPending?"Đang lưu…":"Lưu quyết định"}</Button></div>
      </form>
    </DialogContent></Dialog>}
  </div>;
}
