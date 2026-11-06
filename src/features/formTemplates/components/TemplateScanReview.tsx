import { useEffect, useMemo, useRef, useState } from "react";
import type { FieldSchema } from "@/services/formTemplate.types";
import type { FieldCandidate, ScanResult } from "@/lib/docx-scan";
import { compileDocx, scanTableAt, slug } from "@/lib/docx-scan";
import { candidateFromSelection, moveOccurrence, paragraphKey, selectionLabel } from "@/lib/docx-scan/visual";
import type { VisualOccurrence, VisualPoint, VisualSelection } from "@/lib/docx-scan/visual";
import { VisualDocxCanvas } from "./VisualDocxCanvas";
import { VisualVariablePanel } from "./VisualVariablePanel";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { newFieldFormatting } from "@/lib/docx-scan/formatting";
import { hydrateSignatureSlots, signatureSlot } from "@/lib/docx-scan/signatureSlots";
import { prepareNewCandidates } from "@/lib/docx-scan/review";

interface Props { scan:ScanResult; initial?:FieldCandidate[]; original:File; saving?:boolean; canFillAfterSave?:boolean; onDirty?:()=>void; onSave:(fields:FieldCandidate[],compiled:Blob,intent?:"configure"|"fill")=>Promise<void> }
export function TemplateScanReview({scan,initial,saving,onSave,onDirty,canFillAfterSave}:Props) {
  // Fresh uploads: only keep explicit markers. Do not auto-inject signature, date, or table variables.
  const [fields,setFields]=useState(()=>{
    const base = initial ?? prepareNewCandidates(scan.candidates.filter(c => c.detector === "marker"));
    return hydrateSignatureSlots(scan.source, base);
  });
  const [ignored,setIgnored]=useState<Set<string>>(new Set());
  const [selectedId,setSelectedId]=useState((initial??scan.candidates)[0]?.id??"");
  const [reviewed,setReviewed]=useState(false);
  const [error,setError]=useState(""),[compileError,setCompileError]=useState("");
  const [moving,setMoving]=useState<VisualOccurrence|null>(null);
  const [collapsed,setCollapsed]=useState(false);
  const [cleanHandwriting,setCleanHandwriting]=useState(!initial);
  const [slotMode,setSlotMode]=useState<"signature"|"file"|null>(null);
  const labelInput=useRef<HTMLInputElement>(null),focusNew=useRef(false);
  const accepted=useMemo(()=>fields.filter(f=>!ignored.has(f.id)),[fields,ignored]);
  const active=fields.find(f=>f.id===selectedId);
  useEffect(()=>{
    let canceled=false;
    const timer=setTimeout(()=>{void compileDocx(scan.source,accepted,{cleanHandwriting}).then(()=>{if(!canceled){setCompileError("");}}).catch(e=>{if(!canceled)setCompileError(e instanceof Error?e.message:String(e));});},200);
    return()=>{canceled=true;clearTimeout(timer);};
  },[scan.source,accepted,cleanHandwriting]);
  useEffect(()=>{if(focusNew.current){labelInput.current?.focus();focusNew.current=false;}},[selectedId]);
  const edit=(next:FieldCandidate[])=>{setFields(next);setReviewed(false);setError("");onDirty?.();};
  const change=(id:string,patch:Partial<FieldSchema>)=>edit(fields.map(c=>c.id===id?{...c,field:{...c.field,...patch}}:c));
  const select=(name:string)=>{const field=fields.find(f=>f.field.name===name);if(field){setSelectedId(field.id);setCollapsed(false);}};
  const sweep=(selection:VisualSelection)=>{
    try {
      const label=selectionLabel(selection.text);
      const proposal=fields.find(f=>!["marker","selection","table"].includes(f.detector)&&f.bindings.length===1
        &&slug(f.field.label)===slug(label)&&paragraphKey(f.bindings[0].part,f.bindings[0].paragraphPath)===paragraphKey(selection.end.part,selection.end.paragraphPath));
      const candidate=candidateFromSelection(scan.source,selection,fields.filter(f=>f.id!==proposal?.id));
      const next=proposal?{...candidate,id:proposal.id,field:{...proposal.field,label:candidate.field.label}}:{...candidate,field:newFieldFormatting(candidate.field)};
      edit(proposal?fields.map(f=>f.id===proposal.id?next:f):[...fields,next]);
      setIgnored(prev=>{const copy=new Set(prev);copy.delete(next.id);return copy;});
      focusNew.current=true;setSelectedId(next.id);setCollapsed(false);
      if(next.id===selectedId){queueMicrotask(()=>labelInput.current?.focus());focusNew.current=false;}
    } catch(e){setError(e instanceof Error?e.message:String(e));}
  };
  const move=(occurrence:VisualOccurrence,point:VisualPoint)=>{
    try{const changed=moveOccurrence(scan.source,accepted,occurrence,point);edit(fields.map(f=>changed.find(next=>next.id===f.id)??f));setSelectedId(occurrence.fieldId);setMoving(null);}
    catch(e){setError(e instanceof Error?e.message:String(e));}
  };
  const remove=(occurrence:VisualOccurrence)=>{
    edit(fields.map(f=>f.id===occurrence.fieldId?{...f,bindings:f.bindings.filter((_,i)=>i!==occurrence.bindingIndex)}:f).filter(f=>f.id!==occurrence.fieldId||f.bindings.length>0));setMoving(null);
  };
  const addSlot=(point:VisualPoint,type:"signature"|"file",expand=false)=>{try{
    const candidate=signatureSlot(scan.source,point,type,fields,expand);
    edit(fields.some(f=>f.id===candidate.id)?fields.map(f=>f.id===candidate.id?candidate:f):[...fields,candidate]);
    setSelectedId(candidate.id);setCollapsed(false);setSlotMode(null);
  }catch(e){setError(e instanceof Error?e.message:String(e));}};
  const save=async(intent:"configure"|"fill"="configure")=>{
    try{
      setError("");
      setReviewed(true);
      const compiled = await compileDocx(scan.source, accepted, { cleanHandwriting });
      await onSave(accepted, compiled, intent);
    }catch(e){
      setError(e instanceof Error ? e.message : "Không lưu được template.");
    }
  };
  const scanTable = (tableIndex: number) => {
    try {
      const candidate = scanTableAt(scan.source, tableIndex, fields);
      if (!candidate) {
        setError(`Không tìm thấy cấu trúc bảng hợp lệ cho Bảng ${tableIndex + 1}.`);
        return;
      }
      const already = fields.some(f => f.field.type === "table" && f.field.name === candidate.field.name);
      if (already) {
        setError("");
        toast.info(`Bảng ${tableIndex + 1} đã được quét biến rồi.`);
        return;
      }
      const next = [...fields, candidate];
      edit(next);
      setSelectedId(candidate.id);
      setCollapsed(false);
      toast.success(`Đã quét và thêm các biến cho Bảng ${tableIndex + 1}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };
  const toggleIgnore=(id:string)=>{setIgnored(prev=>{const next=new Set(prev);if(next.has(id))next.delete(id);else next.add(id);return next;});setReviewed(false);onDirty?.();};
  return <div className="space-y-4">
    {scan.warnings.length>0&&<details className="rounded border border-amber-300 bg-amber-50 p-3"><summary>Cần kiểm tra ({scan.warnings.length})</summary><ul className="list-disc space-y-1 pl-5 text-sm">{scan.warnings.map((w,i)=><li key={i}>{w.message}</li>)}</ul></details>}
    {(error||compileError)&&<p role="alert" className="rounded border border-red-300 bg-white p-3 text-red-700">{error||compileError}</p>}
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cleanHandwriting} onChange={e=>{setCleanHandwriting(e.target.checked);setReviewed(false);onDirty?.();}}/>Dọn dải chấm và gạch trống viết tay</label>
    <div className={`grid items-start gap-4 transition-[grid-template-columns] duration-200 motion-reduce:transition-none ${collapsed?"lg:grid-cols-[minmax(0,1fr)_48px]":"lg:grid-cols-[minmax(0,1fr)_340px]"}`}>
      <VisualDocxCanvas source={scan.source} fields={accepted} cleanHandwriting={cleanHandwriting} selected={active?.field.name??""} moving={moving} slotMode={slotMode} onSlotMode={setSlotMode} onSlot={addSlot} onSelect={select} onSweep={sweep} onMove={move} onRemove={remove} onScanTable={scanTable} onError={setError}/>
      <VisualVariablePanel scan={scan} fields={fields} active={active} ignored={ignored} collapsed={collapsed} onCollapse={()=>setCollapsed(!collapsed)} onSelect={setSelectedId} onEdit={edit} onChange={change} onIgnore={toggleIgnore} onError={setError} labelRef={labelInput} moving={moving} onMoving={setMoving}/>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-4 rounded border bg-white p-4">
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)} className="mt-1"/>
        Tôi đã duyệt tên, kiểu và vị trí các biến được chọn.
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          data-save-template="true"
          className="bg-[#21409A] hover:bg-[#1a347d] text-white"
          disabled={saving || !!compileError}
          onClick={()=>void save()}
        >
          {saving?"Đang lưu…":"Lưu template"}
        </Button>
        {canFillAfterSave&&<Button variant="outline" disabled={saving || !!compileError} onClick={()=>void save("fill")}>Lưu & điền thử</Button>}
      </div>
    </div>
  </div>;
}
