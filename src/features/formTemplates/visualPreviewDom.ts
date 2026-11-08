import { fieldTone } from "./fieldAppearance";
import type { FieldCandidate } from "@/lib/docx-scan";
import { parseMarkers } from "@/lib/docx-scan";
import type { VisualOccurrence, VisualParagraph, VisualPoint, VisualSelection } from "@/lib/docx-scan/visual";
import { paragraphKey } from "@/lib/docx-scan/visual";
import { handwritingTextRanges, uncoveredHandwriting } from "@/lib/docx-scan/handwriting";

export interface MappedParagraph extends VisualParagraph { element: HTMLElement }
const sourceSelector = "[data-source-from]";
const badgeSelector = "[data-field-id]";

function renderedText(p: HTMLElement): string {
  let value = "";
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      value += (node.textContent ?? "").replaceAll("\u2003", "\t").replaceAll("\u00A0", " ");
    } else if (node.nodeType === 1) {
      const el = node as Element;
      if (el.tagName === "BR") value += "\n";
      else if (el.tagName === "svg" || el.tagName === "SVG") return;
      else for (const child of Array.from(node.childNodes)) walk(child);
    }
  };
  walk(p); return value;
}

/** A bookmark identifies an XML path. Text must also match: never infer from DOM order. */
export function identifyParagraphs(container: HTMLElement, identities: Map<string, VisualParagraph>): MappedParagraph[] {
  const mapped: MappedParagraph[] = [];
  for (const bookmark of container.querySelectorAll<HTMLElement>("span[id]")) {
    const source = identities.get(bookmark.id);
    const p = bookmark.closest("p");
    if (!source || !p || p.dataset.xmlKey) continue;
    const rText = renderedText(p);
    const sText = source.text;
    const rNorm = rText.replaceAll("\u00A0", " ").trim();
    const sNorm = sText.replaceAll("\u00A0", " ").trim();
    if (rText !== sText && rNorm !== sNorm) {
      p.dataset.mappingUnavailable = "true";
      continue;
    }
    p.dataset.xmlKey = paragraphKey(source.part, source.path);
    p.contentEditable = "true";
    p.spellcheck = false;
    mapped.push({ ...source, element: p });
    bookmark.remove();
  }
  return mapped;
}

function mapText(p: HTMLElement, cuts: Set<number>) {
  let cursor = 0;
  const nodes: Node[] = [];
  const walker = p.ownerDocument.createTreeWalker(p, 5); // SHOW_ELEMENT | SHOW_TEXT
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    if (node.nodeType === 1 && (node as Element).tagName === "BR") {
      (node as HTMLElement).dataset.sourceFrom = String(cursor);
      (node as HTMLElement).dataset.sourceTo = String(++cursor);
    } else if (node.nodeType === 3) {
      const text = node.textContent ?? "";
      const endpoints = [0, ...Array.from(cuts).filter(c => c > cursor && c < cursor + text.length).map(c => c - cursor), text.length].sort((a,b) => a-b);
      const fragment = p.ownerDocument.createDocumentFragment();
      for (let i=0;i<endpoints.length-1;i++) {
        const span = p.ownerDocument.createElement("span");
        span.dataset.sourceFrom = String(cursor + endpoints[i]); span.dataset.sourceTo = String(cursor + endpoints[i+1]);
        span.textContent = text.slice(endpoints[i], endpoints[i+1]); fragment.append(span);
      }
      node.parentNode!.replaceChild(fragment,node); cursor += text.length;
    }
  }
}

function endpoint(p: HTMLElement, offset: number): [Node, number] | null {
  const spans = Array.from(p.querySelectorAll<HTMLElement>(sourceSelector));
  for (const span of spans) {
    const from=Number(span.dataset.sourceFrom),to=Number(span.dataset.sourceTo);
    if (from <= offset && to >= offset) {
      if (span.tagName === "BR") return [span.parentNode!, Array.from(span.parentNode!.childNodes).indexOf(span) + (offset > from ? 1 : 0)];
      const text = Array.from(span.childNodes).find(n => n.nodeType === 3);
      if (text) return [text, Math.min(offset-from, text.textContent?.length ?? 0)];
    }
  }
  return offset===0 && spans.length===0 ? [p,0] : null;
}

export function decorateParagraphs(mapped: MappedParagraph[], fields: FieldCandidate[], handlers: {
  select: (name: string) => void; remove: (occurrence: VisualOccurrence) => void;
}, cleanHandwriting=false) {
  for (const entry of mapped) {
    const occurrences = fields.flatMap(field => field.bindings.map((binding,bindingIndex) => ({field,binding,bindingIndex})))
      .filter(o => paragraphKey(o.binding.part,o.binding.paragraphPath)===paragraphKey(entry.part,entry.path));
    let markers: ReturnType<typeof parseMarkers> = [];
    try { markers=parseMarkers(entry.text); } catch { /* Invalid source markers remain visible for review. */ }
    const edits: {from:number;to:number;occurrence?:typeof occurrences[number]}[] = occurrences.filter(o=>!o.binding.placement).map(o=>({from:o.binding.from,to:o.binding.to,occurrence:o}));
    for (const marker of markers) if (!edits.some(e=>e.from===marker.from&&e.to===marker.to)) edits.push({from:marker.from,to:marker.to});
    if(cleanHandwriting)for(const range of uncoveredHandwriting(handwritingTextRanges(entry.text),edits))edits.push(range);
    const cuts=new Set([0,entry.text.length,...edits.flatMap(e=>[e.from,e.to])]);mapText(entry.element,cuts);
    for (const edit of edits.sort((a,b)=>b.from-a.from || b.to-a.to)) {
      const start=endpoint(entry.element,edit.from),end=endpoint(entry.element,edit.to);
      if (!start||!end) continue;
      const range=entry.element.ownerDocument.createRange();range.setStart(...start);range.setEnd(...end);range.deleteContents();
      if (edit.occurrence && !["tableStart","tableEnd"].includes(edit.occurrence.binding.markerKind??"")) range.insertNode(badge(entry.element.ownerDocument, edit.occurrence, handlers));
    }
    const rightSide = isRightSide(entry.element, entry.text);
    const ownSlot=occurrences.find(o=>o.binding.slot&&!o.binding.placement);
    if(ownSlot) slotFrame(entry.element,ownSlot.binding,(ownSlot.field as any).signature?.align,rightSide);
    for (const occurrence of occurrences.filter(o=>o.binding.placement==="afterParagraph")) {
      const p=entry.element.cloneNode(false) as HTMLElement;p.dataset.virtualSlot="true";
      slotFrame(p,occurrence.binding,(occurrence.field as any).signature?.align,rightSide);
      p.append(badge(p.ownerDocument,occurrence,handlers));entry.element.after(p);
    }
  }
}

function isRightSide(element: HTMLElement, text: string): boolean {
  if (element.closest("td, th")) return false;
  if (element.style.textAlign === "right") return true;
  const leading = text.match(/^[\s\u00A0\t]+/)?.[0] || "";
  if (leading.length >= 15 || leading.includes("\t")) return true;
  let prev = element.previousElementSibling as HTMLElement | null;
  for (let i = 0; i < 3 && prev; i++) {
    if (prev.style.textAlign === "right") return true;
    const prevText = prev.textContent || "";
    const prevLeading = prevText.match(/^[\s\u00A0\t]+/)?.[0] || "";
    if (prevLeading.length >= 15 || prevLeading.includes("\t")) return true;
    prev = prev.previousElementSibling as HTMLElement | null;
  }
  return false;
}

function slotFrame(p:HTMLElement,binding:FieldCandidate["bindings"][number],align?:"left"|"center"|"right",isRightFallback=false) {
  if(!binding.slot)return;
  p.dataset.signatureSlot="true";p.classList.add("kltn-signature-slot");
  const effectiveAlign = align ?? (isRightFallback ? "right" : "center");
  p.dataset.align = effectiveAlign;
  p.style.minHeight=`${binding.slot.heightPt}pt`;p.style.marginTop=`${binding.slot.beforePt}pt`;p.style.marginBottom=`${binding.slot.afterPt}pt`;
}

export function formatBadgeText(rawName: string, isSignature = false): string {
  const display = rawName.includes(".") ? rawName.split(".").pop()! : rawName;
  const lower = display.toLowerCase();
  const cleaned = lower.replace(/^(?:danh_sach_|ds_)/i, "");

  // Concise semantic shortcuts for table columns (avoid vertical letter breaking)
  if (cleaned === "so_thu_tu" || cleaned === "stt" || cleaned === "sott") return "[stt]";
  if (cleaned === "ho_va_ten" || cleaned === "ho_ten" || cleaned === "hoten") return "[ho_ten]";
  if (cleaned === "ngay_thang_nam" || cleaned === "ngay_sinh" || cleaned === "ngaysinh" || cleaned === "ngay_thang_nam_sinh") return "[ngay_sinh]";
  if (cleaned === "noi_cong_tac" || cleaned === "noi_cong") return "[noi_cong_tac]";
  if (cleaned === "chuc_danh") return "[chuc_danh]";
  if (cleaned === "trinh_do" || cleaned === "trinh_do_chuyen_mon") return "[trinh_do]";
  if (cleaned === "ty_le_dong_gop" || cleaned === "ty_le") return "[ty_le]";

  const isUnderscore = display.includes("_");
  const words = cleaned
    .replace(/[.\-]+/g, " ")
    .trim()
    .split(/[_\s]+/)
    .filter(Boolean);
  const max4 = words.slice(0, 4).join(isUnderscore ? "_" : " ");
  const prefix = isSignature ? "✎ " : "";
  return `${prefix}[${max4 || display}]`;
}

function badge(doc: Document, occurrence: {field:FieldCandidate;bindingIndex:number;binding:FieldCandidate["bindings"][number]}, handlers: {select:(name:string)=>void;remove:(o:VisualOccurrence)=>void}) {
  const {field,bindingIndex,binding}=occurrence;
  const mark=doc.createElement("span");mark.className="kltn-variable";mark.dataset.field=field.field.name;mark.dataset.fieldId=field.id;mark.dataset.bindingIndex=String(bindingIndex);
  mark.dataset.kind=fieldTone(field.field.type);mark.title=`${field.field.label} [${field.field.name}${binding.column?"."+binding.column:""}]`;
  mark.draggable=field.field.type!=="table";mark.tabIndex=0;mark.setAttribute("role","button");mark.setAttribute("aria-label",`Biến ${field.field.name}`);
  mark.setAttribute("contenteditable", "false");
  const label=doc.createElement("span");label.className="kltn-variable-label";
  const rawKey = binding.column ? `${field.field.name}.${binding.column}` : field.field.name;
  label.textContent=formatBadgeText(rawKey, mark.dataset.kind==="signature");mark.append(label);
  mark.onclick=e=>{e.stopPropagation();handlers.select(field.field.name);};
  mark.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();handlers.select(field.field.name);}if(e.key==="Delete"){e.preventDefault();handlers.remove({fieldId:field.id,bindingIndex});}};
  const remove=doc.createElement("button");remove.type="button";remove.className="kltn-remove";remove.textContent="×";remove.setAttribute("aria-label",`Xóa vị trí biến ${field.field.name}`);
  remove.setAttribute("contenteditable", "false");
  remove.onclick=e=>{e.stopPropagation();handlers.remove({fieldId:field.id,bindingIndex});};mark.append(remove);return mark;
}

export function pointFromDom(mapped: MappedParagraph[], node: Node, offset: number): VisualPoint | null {
  const el=node.nodeType===1?node as HTMLElement:node.parentElement;
  if (!el || el.closest(badgeSelector)) return null;
  const p=el.closest<HTMLElement>("p[data-xml-key]");
  if(!p)return null;
  const source=mapped.find(m=>paragraphKey(m.part,m.path)===p.dataset.xmlKey);
  if(!source)return null;
  if(p.dataset.virtualSlot)return {part:source.part,paragraphPath:source.path,offset:source.text.length,placement:"afterParagraph"};
  const span=el.closest<HTMLElement>(sourceSelector);
  let position: number;
  if(span && p.contains(span)) {
    const range=p.ownerDocument.createRange();range.selectNodeContents(span);range.setEnd(node,offset);
    const fragment=range.cloneContents();fragment.querySelectorAll(badgeSelector).forEach(b=>b.remove());
    position=Number(span.dataset.sourceFrom)+(fragment.textContent?.length??0);
  } else {
    const range=p.ownerDocument.createRange();range.selectNodeContents(p);range.setEnd(node,offset);
    const before=Array.from(range.cloneContents().querySelectorAll<HTMLElement>(sourceSelector));
    position=before.length?Number(before.at(-1)!.dataset.sourceTo):0;
  }
  return position<=source.text.length?{part:source.part,paragraphPath:source.path,offset:position}:null;
}

export function selectionFromDom(mapped: MappedParagraph[], selection: Selection): VisualSelection | null {
  if(selection.isCollapsed||!selection.rangeCount)return null;
  const range=selection.getRangeAt(0);
  if(range.cloneContents().querySelector(badgeSelector))throw new Error("Hãy bôi đen chữ gốc, không chọn qua badge biến.");
  const start=pointFromDom(mapped,range.startContainer,range.startOffset),end=pointFromDom(mapped,range.endContainer,range.endOffset);
  if(!start||!end)throw new Error("Vùng này chưa ánh xạ chắc chắn về Word. Hãy chọn đoạn khác hoặc dùng chọn vị trí thủ công.");
  return {start,end,text:selection.toString().trim()};
}

export function caretAt(doc: Document, x: number, y: number): Range | null {
  const api=doc as Document & {caretPositionFromPoint?:(x:number,y:number)=>{offsetNode:Node;offset:number}|null;caretRangeFromPoint?:(x:number,y:number)=>Range|null};
  const position=api.caretPositionFromPoint?.(x,y);
  if(position){const range=doc.createRange();range.setStart(position.offsetNode,position.offset);range.collapse(true);return range;}
  return api.caretRangeFromPoint?.(x,y)??null;
}
