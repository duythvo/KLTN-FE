import type { FieldCandidate, LoadedDocx } from "./types";
import type { VisualPoint } from "./visual";
import { paragraphKey, pointBinding } from "./visual";
import { atPath, attr, child, detectSignatureAlignment, elementPath, isTableParagraph, isW, paragraphText, W } from "./xml";
import { slug, uniqueName } from "./markers";
import { newFieldFormatting } from "./formatting";

export function signatureSlot(source:LoadedDocx,point:VisualPoint,type:"signature"|"file",existing:FieldCandidate[],expand=false):FieldCandidate {
  pointBinding(source,point);
  let anchor=atPath(source.docs.get(point.part)!,point.paragraphPath);

  // Nếu click vào dòng tiêu đề (ví dụ "Tác giả sáng kiến"), tự động kiểm tra xem dòng kế tiếp có phải là hướng dẫn "(Ký và ghi rõ họ tên)" không.
  // Nếu có, tự động chuyển anchor xuống dòng hướng dẫn để chữ ký nằm dưới dòng hướng dẫn.
  const isInstructionText = (t: string) => /k[ýy]|ghi_r[õo]|h[ọo]_t[êe]n|[đd][óo]ng_d[ấa]u/i.test(slug(t));
  if (anchor.nextElementSibling && isW(anchor.nextElementSibling, "p")) {
    const nextText = paragraphText(anchor.nextElementSibling).text;
    if (isInstructionText(nextText)) {
      anchor = anchor.nextElementSibling;
    }
  }

  const effectivePath = elementPath(anchor);
  const effectivePoint: VisualPoint = { ...point, paragraphPath: effectivePath };
  const align = detectSignatureAlignment(anchor);

  const matches=(b:FieldCandidate["bindings"][number])=>b.part===effectivePoint.part&&(
    b.placement==="afterParagraph"&&paragraphKey(b.part,b.paragraphPath)===paragraphKey(effectivePoint.part,effectivePoint.paragraphPath)
    ||!!b.slot&&!b.placement&&(atPath(source.docs.get(b.part)!,b.paragraphPath)===anchor||atPath(source.docs.get(b.part)!,b.paragraphPath)===anchor.nextElementSibling));
  const same=existing.find(f=>f.bindings.some(matches));
  if(same){
    if(same.field.type!==type&&!expand)throw new Error("Đoạn này đã có slot khác kiểu. Hãy đổi kiểu biến hiện có hoặc chọn dòng khác.");
    // Giữ kích thước nhỏ gọn chuẩn: heightPt: 40, beforePt: 4, afterPt: 4 và cập nhật align chuẩn
    return {
      ...same,
      field: {
        ...same.field,
        signature: same.field.type === "signature" ? { ...(same.field.signature ?? { widthPt: 90 }), align } : same.field.signature
      },
      bindings: same.bindings.map(b=>matches(b)?{...b,slot:{heightPt:40,beforePt:4,afterPt:4}}:b)
    };
  }
  const text=paragraphText(anchor).text;
  const label=(type==="signature"?"Chữ ký ":"Tệp ")+text.replace(/\{\{[^{}]+\}\}/g,"").trim().replace(/[:：]+$/u,"").slice(0,100);
  return {id:crypto.randomUUID(),sourceHash:source.sourceHash,detector:"signature",context:text,requiresConfirmation:false,
    field:newFieldFormatting({name:uniqueName(slug(label),new Set(existing.map(f=>f.field.name))),label,type,confidence:1,...(type==="signature"?{signature:{widthPt:90,align}}:{})}),
    bindings:[{...pointBinding(source,{...effectivePoint,offset:text.length,placement:"afterParagraph"}),markerKind:type==="signature"?"signature":"value",slot:{heightPt:40,beforePt:4,afterPt:4}}]};
}

/** Slot spacing lives in Word; recover it after reload instead of persisting HTML metadata. */
export function hydrateSignatureSlots(source:LoadedDocx,fields:FieldCandidate[]):FieldCandidate[] {
  return fields.map(f=>!["signature","image","file"].includes(f.field.type)?f:{...f,bindings:f.bindings.map(b=>{
    if(b.slot||b.placement)return b;
    const p=atPath(source.docs.get(b.part)!,b.paragraphPath),spacing=child(p,"pPr")&&child(child(p,"pPr")!,"spacing");
    const height=Number(attr(spacing,"line"))/20;
    const before=Number(attr(spacing,"before"))/20,after=Number(attr(spacing,"after"))/20;
    if(attr(spacing,"lineRule")!=="atLeast"||height<24||height>216||[before,after].some(v=>!Number.isFinite(v)||v<0||v>72)||!/^\s*\{\{(?:sig:)?\w+\}\}\s*$/u.test(paragraphText(p).text))return b;
    return {...b,slot:{heightPt:height,beforePt:before,afterPt:after}};
  })});
}

export function applySlotProperties(
  p:Element,
  slot:NonNullable<FieldCandidate["bindings"][number]["slot"]>,
  align:"left"|"center"|"right"="center"
) {
  if(!Number.isFinite(slot.heightPt)||slot.heightPt<24||slot.heightPt>216||[slot.beforePt,slot.afterPt].some(v=>!Number.isFinite(v)||v<0||v>72))throw new Error("Khoảng ký phải cao 24–216pt, khoảng trước/sau 0–72pt.");
  let properties=child(p,"pPr");if(!properties){properties=p.ownerDocument.createElementNS(W,"w:pPr");p.insertBefore(properties,p.firstChild);}
  const ordered=(name:string,following:string[])=>{let value=child(properties!,name);if(!value){value=p.ownerDocument.createElementNS(W,"w:"+name);properties!.insertBefore(value,Array.from(properties!.children).find(e=>following.includes(e.localName))??null);}return value;};
  const spacing=ordered("spacing",["ind","contextualSpacing","mirrorIndents","suppressOverlap","jc","textDirection","textAlignment","textboxTightWrap","outlineLvl","divId","cnfStyle","rPr","sectPr","pPrChange"]);
  for(const [key,value]of Object.entries({before:slot.beforePt*20,after:slot.afterPt*20,line:slot.heightPt*20,lineRule:"atLeast"}))spacing.setAttributeNS(W,"w:"+key,String(value));

  const inTable = isTableParagraph(p);
  if (!inTable && align === "right") {
    // Với chữ ký đơn bên phải ngoài bảng: căn lề trái 4320 twips (nửa phải trang) và căn giữa trong nửa này
    const ind = ordered("ind", ["contextualSpacing","mirrorIndents","suppressOverlap","jc","textDirection","textAlignment","textboxTightWrap","outlineLvl","divId","cnfStyle","rPr","sectPr","pPrChange"]);
    ind.setAttributeNS(W, "w:left", "4320");
    ordered("jc",["textDirection","textAlignment","textboxTightWrap","outlineLvl","divId","cnfStyle","rPr","sectPr","pPrChange"]).setAttributeNS(W,"w:val","center");
  } else {
    ordered("jc",["textDirection","textAlignment","textboxTightWrap","outlineLvl","divId","cnfStyle","rPr","sectPr","pPrChange"]).setAttributeNS(W,"w:val","center");
  }

  for(let parent=p.parentElement;parent;parent=parent.parentElement)if(parent.namespaceURI===W&&parent.localName==="tr") {
    const rowProperties=child(parent,"trPr");if(rowProperties)for(const height of Array.from(rowProperties.children))if(height.localName==="trHeight"&&attr(height,"hRule")==="exact")height.setAttributeNS(W,"w:hRule","atLeast");
    break;
  }
}
