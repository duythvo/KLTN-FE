import { useEffect, useRef, useState } from "react";
import { renderAsync } from "docx-preview";
import type { FieldCandidate, LoadedDocx } from "@/lib/docx-scan";
import type { VisualOccurrence, VisualPoint, VisualSelection } from "@/lib/docx-scan/visual";
import { paragraphKey, visualPreviewSource } from "@/lib/docx-scan/visual";
import { caretAt, decorateParagraphs, identifyParagraphs, pointFromDom, selectionFromDom } from "../visualPreviewDom";

interface Props {
  source: LoadedDocx; fields: FieldCandidate[]; selected: string;
  cleanHandwriting?:boolean;
  slotMode?:"signature"|"file"|null;
  onSlotMode:(type:"signature"|"file"|null)=>void;
  onSlot:(point:VisualPoint,type:"signature"|"file",expand?:boolean)=>void;
  moving?: VisualOccurrence | null;
  onSelect: (name: string) => void;
  onSweep: (selection: VisualSelection) => void;
  onMove: (occurrence: VisualOccurrence, point: VisualPoint) => void;
  onRemove: (occurrence: VisualOccurrence) => void;
  onScanTable?: (tableIndex: number) => void;
  onError: (message: string) => void;
}
const decorations = `
.docx-wrapper.docx-wrapper{background:#f8fafc;padding:16px 8px;display:flex;flex-direction:column;align-items:center}
.docx-wrapper section.docx{box-sizing:border-box !important;max-width:100% !important;overflow:hidden !important;box-shadow:0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1) !important;margin:0 auto 16px !important}
.docx-wrapper table{table-layout:fixed !important;width:100% !important;max-width:100% !important;box-sizing:border-box !important}
.docx-wrapper table td,.docx-wrapper table th{min-width:44px !important;overflow-wrap:break-word !important;word-break:normal !important;box-sizing:border-box !important;padding:4px 6px !important}
.docx-wrapper p{font-family:'Times New Roman',serif !important;line-height:1.5 !important}
.docx-wrapper p[data-xml-key]{cursor:text !important;outline:none;caret-color:#21409A !important;transition:background-color .15s}
.docx-wrapper p[data-xml-key]:focus{background-color:rgba(239,246,255,0.4) !important}
.kltn-variable.kltn-variable{
  display:inline-flex !important;
  align-items:center !important;
  justify-content:center !important;
  vertical-align:middle !important;
  gap:4px;
  margin:0 5px !important;
  padding:2px 7px !important;
  border:1.5px dashed #2563eb !important;
  border-radius:4px !important;
  background:#eff6ff !important;
  color:#1d4ed8 !important;
  font:600 12px/1.3 'Times New Roman',serif !important;
  white-space:nowrap !important;
  max-width:100% !important;
  box-sizing:border-box !important;
  cursor:grab !important;
  user-select:none !important;
}
.kltn-variable .kltn-variable-label{
  display:inline-block !important;
  text-align:center !important;
  white-space:nowrap !important;
  overflow:hidden !important;
  text-overflow:ellipsis !important;
  line-height:1.2 !important;
}
.docx-wrapper table td .kltn-variable, .docx-wrapper table th .kltn-variable{
  font-size: 10px !important;
  line-height: 1.2 !important;
  padding: 1px 4px !important;
  margin: 1px 2px !important;
  white-space: nowrap !important;
  display: inline-flex !important;
  max-width: 100% !important;
}
.docx-wrapper table td .kltn-variable .kltn-variable-label, .docx-wrapper table th .kltn-variable .kltn-variable-label{
  font-size: 10px !important;
  white-space: nowrap !important;
  word-break: keep-all !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
.kltn-variable[data-kind=date]{color:#0f766e !important;border-color:#2dd4bf !important;background:#f0fdfa !important}
.kltn-variable[data-kind=table]{color:#6b21a8 !important;border-color:#d8b4fe !important;background:#faf5ff !important}
.kltn-variable[data-kind=file]{color:#92400e !important;border-color:#fcd34d !important;background:#fffbeb !important}
.kltn-variable[data-kind=signature]{color:#065f46 !important;border-color:#10b981 !important;background:#ecfdf5 !important}
.kltn-variable[data-selected]{box-shadow:0 0 0 2px #21409A !important;background:#dbeafe !important;font-weight:700 !important}
.kltn-variable:focus-visible{box-shadow:0 0 0 2px #21409A !important}
.kltn-remove{flex:none;border:0;background:transparent;color:inherit;padding:0 2px;margin-left:2px;cursor:pointer;opacity:0.6;font:inherit;font-size:13px;line-height:1}
.kltn-remove:hover{opacity:1;color:#dc2626}
.kltn-signature-slot{box-sizing:border-box;display:flex;align-items:center;justify-content:center;border:1.5px dashed #10b981;background:#f0fdf4;border-radius:4px}
.kltn-signature-slot[data-align=right]{margin-left:auto !important;width:50% !important;justify-content:center !important}
.kltn-signature-slot[data-align=left]{margin-right:auto !important;width:50% !important;justify-content:center !important}
td .kltn-signature-slot[data-align=right],
th .kltn-signature-slot[data-align=right],
td .kltn-signature-slot[data-align=left],
th .kltn-signature-slot[data-align=left]{margin-left:0 !important;margin-right:0 !important;width:100% !important}
.kltn-table-action-bar{display:flex;justify-content:flex-end;margin-bottom:4px}
.kltn-scan-table-btn{display:inline-flex;align-items:center;gap:4px;background:#eff6ff;color:#21409A;border:1px solid #93c5fd;border-radius:4px;padding:3px 8px;font-size:11px;font-weight:600;cursor:pointer;transition:all .15s;box-shadow:0 1px 2px rgba(0,0,0,.05)}
.kltn-scan-table-btn:hover{background:#21409A;color:#ffffff}
@media(prefers-reduced-motion:no-preference){.kltn-variable{transition:background-color .2s,border-color .2s,box-shadow .2s}}
`;
export function VisualDocxCanvas(props: Props) {
  const frame=useRef<HTMLIFrameElement>(null);
  const latest=useRef(props);useEffect(()=>{latest.current=props;},[props]);
  const refresh=useRef<(()=>void)|null>(null);
  const [ready,setReady]=useState(false),[busy,setBusy]=useState(true),[error,setError]=useState("");
  const [zoom,setZoom]=useState("fit");
  const applyZoom=useRef<(()=>void)|null>(null);
  const zoomRef=useRef(zoom);useEffect(()=>{zoomRef.current=zoom;applyZoom.current?.();},[zoom]);
  useEffect(()=>{
    if(!ready||!frame.current?.contentDocument)return;
    let canceled=false;
    const doc=frame.current.contentDocument;
    const container=doc.createElement("div");doc.body.replaceChildren(container);
    const style=doc.createElement("style");style.textContent=decorations;doc.head.append(style);
    const indicator=doc.createElement("div");indicator.dataset.dropIndicator="true";indicator.hidden=true;
    indicator.style.cssText="position:fixed;width:2px;background:#21409A;pointer-events:none;z-index:9999";doc.documentElement.append(indicator);
    let drag: VisualOccurrence|null=null;
    let drop: {point:VisualPoint;range:Range}|null=null;
    setBusy(true);setError("");
    void visualPreviewSource(props.source).then(async preview=>{
      if(canceled)return;
      await renderAsync(new Uint8Array(preview.bytes).buffer,container,undefined,{ignoreWidth:false,ignoreHeight:false,ignoreFonts:false,breakPages:true,ignoreLastRenderedPageBreak:false,renderHeaders:true,renderFooters:true});
      if(canceled)return;
      const base=container.cloneNode(true) as HTMLElement;
      let mapped=identifyParagraphs(container,preview.paragraphs);
      const select=(name:string)=>latest.current.onSelect(name);
      const remove=(occurrence:VisualOccurrence)=>latest.current.onRemove(occurrence);
      const highlight=()=>container.querySelectorAll<HTMLElement>("[data-field]").forEach(mark=>{mark.toggleAttribute("data-selected",mark.dataset.field===latest.current.selected);});
      refresh.current=()=>{
        const focusedKey=(doc.activeElement as HTMLElement|null)?.dataset?.xmlKey;
        container.replaceChildren(...Array.from(base.childNodes).map(n=>n.cloneNode(true)));
        mapped=identifyParagraphs(container,preview.paragraphs);
        decorateParagraphs(mapped,latest.current.fields,{select,remove},latest.current.cleanHandwriting);
        // Attach table scanning buttons
        const tables = Array.from(container.querySelectorAll("table"));
        tables.forEach((table, index) => {
          if (table.previousElementSibling?.classList.contains("kltn-table-action-bar")) return;
          const bar = doc.createElement("div");
          bar.className = "kltn-table-action-bar";
          const btn = doc.createElement("button");
          btn.type = "button";
          btn.className = "kltn-scan-table-btn";
          btn.innerHTML = `⚡ Quét biến bảng ${index + 1}`;
          btn.title = `Tự động phân tích các cột và sinh biến cho Bảng ${index + 1}`;
          btn.onclick = (e) => {
            e.stopPropagation();
            latest.current.onScanTable?.(index);
          };
          bar.append(btn);
          table.parentElement?.insertBefore(bar, table);
        });
        highlight();
        if(focusedKey){const paragraph=mapped.find(p=>p.element.dataset.xmlKey===focusedKey)?.element;if(paragraph){paragraph.tabIndex=0;paragraph.focus({preventScroll:true});}}
      };
      refresh.current();
      applyZoom.current=()=>{
        doc.body.style.zoom="1";
        const pages=Array.from(container.querySelectorAll<HTMLElement>("section.docx"));
        const width=Math.max(1,...pages.map(p=>p.getBoundingClientRect().width));
        doc.body.style.zoom=zoomRef.current==="fit"?String(Math.min(2,Math.max(.25,((frame.current?.clientWidth??900)-60)/width))):String(Number(zoomRef.current)/100);
      };
      applyZoom.current();
      const pointAt=(x:number,y:number)=>{
        const range=caretAt(doc,x,y);if(!range)return null;
        const point=pointFromDom(mapped,range.startContainer,range.startOffset);
        return point?{point,range}:null;
      };
      const pointOrFallbackAt = (x: number, y: number) => {
        const direct = pointAt(x, y);
        if (direct) return direct;

        const el = doc.elementFromPoint(x, y);
        if (!el) return null;

        const page = el.closest<HTMLElement>("section.docx") || container.querySelector<HTMLElement>("section.docx");
        if (!page) return null;

        const allPs = Array.from(page.querySelectorAll<HTMLElement>("p[data-xml-key]"));
        if (allPs.length === 0) return null;

        let closestP = allPs[0];
        let minDiff = Infinity;
        for (const p of allPs) {
          const rect = p.getBoundingClientRect();
          const diff = Math.min(Math.abs(y - rect.top), Math.abs(y - rect.bottom));
          if (diff < minDiff) {
            minDiff = diff;
            closestP = p;
          }
        }

        const source = mapped.find(m => paragraphKey(m.part, m.path) === closestP.dataset.xmlKey);
        if (!source) return null;

        const rect = closestP.getBoundingClientRect();
        const offset = y > (rect.top + rect.bottom) / 2 ? source.text.length : 0;
        const range = doc.createRange();
        range.selectNodeContents(closestP);
        range.collapse(offset === 0);
        return {
          point: {
            part: source.part,
            paragraphPath: source.path,
            offset,
            ...(y > rect.bottom + 8 ? { placement: "afterParagraph" as const } : {})
          },
          range
        };
      };
      container.onmouseup=e=>{
        if(e.button!==0||(e.target as Element).closest("[data-field-id],button"))return;
        try{
          const selection=doc.getSelection();
          const hasSelection = !!selection && !selection.isCollapsed && !!selection.toString().trim();
          const clicked=pointAt(e.clientX,e.clientY);

          if(!hasSelection && clicked){
            // Native blinking caret (dấu nhấp nháy) placed at clicked point
            if(selection && clicked.range){
              selection.removeAllRanges();
              selection.addRange(clicked.range);
            }
          }

          if(latest.current.slotMode){
            const slotTarget = pointOrFallbackAt(e.clientX, e.clientY);
            if(!slotTarget) throw new Error("Hãy chọn vị trí trong trang để thêm khoảng ký.");
            latest.current.onSlot(slotTarget.point,latest.current.slotMode);
            return;
          }
          if(latest.current.moving){
            const target=pointOrFallbackAt(e.clientX,e.clientY);
            if(!target)throw new Error("Không xác định được vị trí trên trang tài liệu Word.");
            latest.current.onMove(latest.current.moving,target.point);
            return;
          }
          if(!hasSelection){
            const p=(e.target as Element).closest<HTMLElement>("p[data-xml-key]");
            if(p){
              p.focus({preventScroll:true});
            }
            return;
          }
          const value=selectionFromDom(mapped,selection!);
          selection!.removeAllRanges();
          if(value)latest.current.onSweep(value);
        }catch(e){latest.current.onError(e instanceof Error?e.message:String(e));}
      };
      container.onkeyup=e=>{if(e.key==="Shift"){const selection=doc.getSelection();if(selection?.toString().trim())try{const value=selectionFromDom(mapped,selection);selection.removeAllRanges();if(value)latest.current.onSweep(value);}catch(e){latest.current.onError(String(e));}}};
      container.onkeydown = (e) => {
        // Arrow keys navigation for selected variable (Move across runs and paragraphs)
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
          const selectedName = latest.current.selected;
          if (!selectedName) return;
          const mark = container.querySelector<HTMLElement>(`[data-field="${selectedName}"]`);
          if (!mark) return;

          e.preventDefault();
          const fieldId = mark.dataset.fieldId;
          const bindingIndex = Number(mark.dataset.bindingIndex || 0);
          const occurrence: VisualOccurrence = { fieldId: fieldId!, bindingIndex };

          const currentP = mark.closest<HTMLElement>("p[data-xml-key]");
          if (!currentP) return;

          const allPs = Array.from(container.querySelectorAll<HTMLElement>("p[data-xml-key]"));
          const currentPIdx = allPs.indexOf(currentP);

          if (e.key === "ArrowUp" && currentPIdx > 0) {
            const targetP = allPs[currentPIdx - 1];
            const source = mapped.find(m => paragraphKey(m.part, m.path) === targetP.dataset.xmlKey);
            if (source) {
              latest.current.onMove(occurrence, { part: source.part, paragraphPath: source.path, offset: 0 });
            }
          } else if (e.key === "ArrowDown" && currentPIdx < allPs.length - 1) {
            const targetP = allPs[currentPIdx + 1];
            const source = mapped.find(m => paragraphKey(m.part, m.path) === targetP.dataset.xmlKey);
            if (source) {
              latest.current.onMove(occurrence, { part: source.part, paragraphPath: source.path, offset: source.text.length });
            }
          } else if (e.key === "ArrowLeft") {
            const source = mapped.find(m => paragraphKey(m.part, m.path) === currentP.dataset.xmlKey);
            if (source) {
              const currentOcc = latest.current.fields.find(f => f.id === fieldId)?.bindings[bindingIndex];
              const curOffset = currentOcc?.from ?? 0;
              const newOffset = Math.max(0, curOffset - 1);
              latest.current.onMove(occurrence, { part: source.part, paragraphPath: source.path, offset: newOffset });
            }
          } else if (e.key === "ArrowRight") {
            const source = mapped.find(m => paragraphKey(m.part, m.path) === currentP.dataset.xmlKey);
            if (source) {
              const currentOcc = latest.current.fields.find(f => f.id === fieldId)?.bindings[bindingIndex];
              const curOffset = currentOcc?.to ?? 0;
              const newOffset = Math.min(source.text.length, curOffset + 1);
              latest.current.onMove(occurrence, { part: source.part, paragraphPath: source.path, offset: newOffset });
            }
          }
          return;
        }

        if (e.key === "Escape") {
          latest.current.onSelect("");
          return;
        }
      };
      container.onclick = (e) => { if ((e.target as Element).closest("a")) e.preventDefault(); };
      container.ondragstart = (e) => {
        const mark = (e.target as Element).closest<HTMLElement>("[data-field-id]");
        if (!mark?.draggable || !e.dataTransfer) { e.preventDefault(); return; }
        drag = { fieldId: mark.dataset.fieldId!, bindingIndex: Number(mark.dataset.bindingIndex) };
        e.dataTransfer.setData("application/x-kltn-variable", JSON.stringify(drag));
        e.dataTransfer.effectAllowed = "move";
        if (mark.dataset.field) {
          latest.current.onSelect(mark.dataset.field);
        }
      };
      container.ondragover=e=>{
        if(!drag)return;e.preventDefault();drop=pointOrFallbackAt(e.clientX,e.clientY);indicator.hidden=!drop;
        if(drop){const rect=drop.range.getBoundingClientRect();const element=drop.range.startContainer.nodeType===1?drop.range.startContainer as Element:drop.range.startContainer.parentElement;
          const fallback=element?.closest("p")?.getBoundingClientRect();indicator.style.left=`${rect.height?rect.left:fallback?.left??e.clientX}px`;indicator.style.top=`${rect.height?rect.top:fallback?.top??e.clientY}px`;indicator.style.height=`${Math.max(rect.height,16)}px`;if(e.dataTransfer)e.dataTransfer.dropEffect="move";}
      };
      container.ondrop=e=>{
        if(!drag)return;e.preventDefault();indicator.hidden=true;
        const occurrence=drag;drag=null;const target=pointOrFallbackAt(e.clientX,e.clientY);drop=null;
        if(target)latest.current.onMove(occurrence,target.point);else latest.current.onError("Hãy thả badge vào một vị trí trong trang Word.");
      };
      container.ondragend=()=>{drag=null;drop=null;indicator.hidden=true;};
    }).catch(e=>{if(!canceled)setError(e instanceof Error?e.message:String(e));}).finally(()=>{if(!canceled)setBusy(false);});
    const observer=new ResizeObserver(()=>applyZoom.current?.());observer.observe(frame.current);
    return()=>{canceled=true;refresh.current=null;applyZoom.current=null;observer.disconnect();style.remove();indicator.remove();};
  },[props.source,ready]);
  useEffect(()=>{refresh.current?.();},[props.fields,props.cleanHandwriting]);
  useEffect(()=>{
    const marks=frame.current?.contentDocument?.querySelectorAll<HTMLElement>("[data-field]");
    marks?.forEach(mark=>mark.toggleAttribute("data-selected",mark.dataset.field===props.selected));
    Array.from(marks??[]).find(m=>m.dataset.field===props.selected)?.scrollIntoView({block:"nearest"});
  },[props.selected,busy]);
  return <section aria-label="Canvas Word" className="min-w-0 overflow-hidden rounded border border-slate-200 bg-slate-100">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-3"><p className="text-sm font-medium text-slate-700">Bôi đen chữ để tạo biến</p><div className="flex flex-wrap gap-2"><button type="button" className={`rounded border px-2.5 py-1 text-sm font-medium transition-colors ${props.slotMode==="signature"?"border-emerald-600 bg-emerald-100 text-emerald-900":"border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"}`} onClick={()=>props.onSlotMode(props.slotMode==="signature"?null:"signature")}>➕ Thêm dòng trống / Khoảng ký (Space)</button><button type="button" className={`rounded border px-2.5 py-1 text-sm font-medium transition-colors ${props.slotMode==="file"?"border-amber-600 bg-amber-100 text-amber-900":"border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"}`} onClick={()=>props.onSlotMode(props.slotMode==="file"?null:"file")}>📎 Thêm vị trí tệp</button></div><label className="flex items-center gap-2 text-sm">Thu phóng<select aria-label="Thu phóng" className="rounded border px-2 py-1" value={zoom} onChange={e=>setZoom(e.target.value)}><option value="75">75%</option><option value="100">100%</option><option value="125">125%</option><option value="fit">Vừa chiều rộng</option></select></label></div>
    {busy&&<p role="status" className="p-3">Đang dựng tài liệu…</p>}{error&&<p role="alert" className="p-3 text-red-700">{error}</p>}
    {props.moving&&<p role="status" className="bg-blue-50 p-3 text-[#21409A]">Chọn điểm trong Word để đặt biến.</p>}
    {props.slotMode&&<p role="status" className="bg-emerald-50 p-3 text-emerald-900">Chọn dòng chức danh để tạo khoảng trống ngay sau dòng đó. <button type="button" className="underline" onClick={()=>props.onSlotMode(null)}>Hủy</button></p>}
    <iframe ref={frame} title="Bản xem trước Word" onLoad={()=>setReady(true)} className="h-[78vh] w-full border-0" sandbox="allow-same-origin" srcDoc={`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src blob: data:;style-src 'unsafe-inline';font-src blob: data:;"></head><body></body></html>`}/>
  </section>;
}
