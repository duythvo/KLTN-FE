import type { FieldCandidate, LoadedDocx } from "./types";
import type { FieldSchema } from "../../services/formTemplate.types";
import { descendants, elementPath, paragraphText, isW } from "./xml";
import { slug, uniqueName } from "./markers";
import { newFieldFormatting } from "./formatting";
import { selectionLabel } from "./visual";

/** New uploads may normalize inferred keys; persisted/explicit marker names remain authoritative. */
export function prepareNewCandidates(fields:FieldCandidate[]):FieldCandidate[] {
  const used=new Set(fields.filter(f=>f.detector==="marker").map(f=>f.field.name));
  return fields.map(f=>{
    const label=f.detector==="marker"?f.field.label:selectionLabel(f.field.label);
    const name=f.detector==="marker"?f.field.name:uniqueName(slug(label),used);
    return {...f,field:newFieldFormatting({...f.field,label,name})};
  });
}

export interface DocumentSlot { id: string; part: string; path: number[]; text: string; label: string; drawingPath?: number[]; offset?: number }
export function documentSlots(source: LoadedDocx): DocumentSlot[] {
  const slots: DocumentSlot[] = [];
  for (const [part, doc] of source.docs) for (const p of descendants(doc.documentElement, "p")) {
    const text = paragraphText(p).text;
    if (text.includes("{{")) continue;
    const ancestors: Element[] = [];
    for (let parent = p.parentElement; parent; parent = parent.parentElement) ancestors.push(parent);
    const cell = ancestors.find(e => isW(e, "tc"));
    const row = ancestors.find(e => isW(e, "tr"));
    const table = ancestors.find(e => isW(e, "tbl"));
    const tables = descendants(doc.documentElement, "tbl");
    const index = (parent: Element | undefined, el: Element | undefined, tag: string) => parent && el
      ? Array.from(parent.children).filter(e => isW(e, tag)).indexOf(el) + 1 : 0;
    const context = table ? `Bảng ${tables.indexOf(table) + 1}, hàng ${index(table, row, "tr")}, ô ${index(row, cell, "tc")}` : `Đoạn ${slots.length + 1}`;
    const path = elementPath(p);
    const images=[...descendants(p,"drawing"),...descendants(p,"pict")].filter(e=>e.getElementsByTagNameNS("http://schemas.openxmlformats.org/drawingml/2006/main","blip").length>0||e.getElementsByTagNameNS("urn:schemas-microsoft-com:vml","imagedata").length>0);
    for(const [i,image]of images.entries()){
      const offset=paragraphText(p).segments.filter(s=>(s.element.compareDocumentPosition(image)&Node.DOCUMENT_POSITION_FOLLOWING)!==0).reduce((sum,s)=>sum+s.text.length,0);
      slots.push({id:part+":"+path.join("/")+":image"+i,part,path,text,label:`${part.replace("word/","")} · ${context} · Ảnh hiện có ${i+1}`,drawingPath:elementPath(image),offset});
    }
    if(images.length)continue;
    if(descendants(p,"drawing").length||descendants(p,"pict").length)continue;
    slots.push({ id: part + ":" + path.join("/"), part, path, text, label: `${part.replace("word/", "")} · ${context} · ${text.trim().slice(0, 90) || "Trống"}` });
  }
  return slots;
}
export function candidateAtSlot(source: LoadedDocx, slot: DocumentSlot, label: string, type: FieldSchema["type"], existing: FieldCandidate[]): FieldCandidate {
  const name = uniqueName(slug(label), new Set(existing.map(c => c.field.name)));
  const image = type === "signature" || type === "image";
  const after = image && !!slot.text.trim() && !slot.drawingPath;
  if(slot.drawingPath&&!image)throw new Error("Vị trí ảnh chỉ nhận kiểu ảnh hoặc chữ ký.");
  const offset=slot.offset??slot.text.length;
  return { id: crypto.randomUUID(), sourceHash: source.sourceHash, context: slot.label, detector: type === "signature" ? "signature" : "labelCell", requiresConfirmation: false,
    field: newFieldFormatting({ name, label, type, confidence: 1 }), bindings: [{ part: slot.part, paragraphPath: slot.path, from: offset, to: offset, expectedText: "",removeDrawingPath:slot.drawingPath,
      markerKind: image ? "signature" : "value", ...(after ? { placement: "afterParagraph" as const } : {}) }] };
}
export function mergeCandidates(target: FieldCandidate, other: FieldCandidate): FieldCandidate {
  if (target.field.type !== other.field.type || target.field.type === "table" || target.field.type === "radio") throw new Error("Chỉ gộp các biến thường cùng kiểu dữ liệu.");
  return { ...target, bindings: [...target.bindings, ...other.bindings], context: `${target.context}\n${other.context}`, requiresConfirmation: target.requiresConfirmation || other.requiresConfirmation };
}
