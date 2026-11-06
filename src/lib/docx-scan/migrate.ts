import type {FieldCandidate,ScanResult} from "./types";
import type {FieldSchema,FormFieldResponse} from "../../services/formTemplate.types";
import type {TemplateFieldResponse} from "../../services/templateField.types";
import {descendants,elementPath,paragraphText} from "./xml";
import {FIELD_NAME,slug,uniqueName} from "./markers";

export interface LegacyField { name:string;label:string;type:string;required?:boolean;options?:string[];placeholder?:string }
export function legacyDefinitions(fields:FormFieldResponse[],runs:TemplateFieldResponse[]):LegacyField[]{
  const result=new Map<string,LegacyField>();
  for(const field of fields){let options:string[]|undefined;try{const parsed=JSON.parse(field.options??"null");if(Array.isArray(parsed))options=parsed.map(String);}catch{/* Legacy options require review if malformed. */}
    result.set(field.fieldKey,{name:field.fieldKey,label:field.label,type:field.fieldType,required:field.required,options,placeholder:field.placeholder});}
  for(const field of runs){const existing=result.get(field.fieldKey);result.set(field.fieldKey,{...existing,name:field.fieldKey,label:field.label||existing?.label||field.fieldKey,type:field.dataType});}
  return [...result.values()];
}
function typeFor(old:LegacyField):FieldSchema["type"]{
  const map:Record<string,FieldSchema["type"]>={TEXT:"text",LONG_TEXT:"textarea",TEXTAREA:"textarea",RICH_TEXT:"textarea",NUMBER:"number",DATE:"date",TABLE:"table",CHECKBOX:"checkbox",RADIO:"radio",SELECT:"select",DROPDOWN:"select",FILE:"file",SIGNATURE:"signature"};
  if(old.type==="IMAGE")return /chu_ky|sign/.test(slug(old.name+" "+old.label))?"signature":"image";
  return map[old.type]??"text";
}
export function migrationCandidates(scan:ScanResult,oldFields:LegacyField[]):FieldCandidate[]{
  const result=scan.candidates.map(c=>({...c,bindings:[...c.bindings],field:{...c.field}}));
  const matched=new Set<string>();
  for(const old of oldFields){
    if(!FIELD_NAME.test(old.name))throw new Error(`Tên biến cũ '${old.name}' chưa hỗ trợ marker. Giữ v1 và đổi tên có ánh xạ dữ liệu trước khi nâng cấp.`);
    let candidate=result.find(c=>!matched.has(c.id)&&(c.field.name===old.name||slug(c.field.label)===slug(old.label)));
    if(!candidate){
      const bindings:FieldCandidate["bindings"]=[];
      for(const [part,doc]of scan.source.docs)for(const p of descendants(doc.documentElement,"p")){
        const text=paragraphText(p).text;
        const tokens=[old.placeholder,`[${old.name}]`,`[${old.label}]`].filter((t):t is string=>!!t&&t.length>2);
        for(const token of [...new Set(tokens)]){let from=text.indexOf(token);while(from>=0){bindings.push({part,paragraphPath:elementPath(p),from,to:from+token.length,expectedText:token,markerKind:["signature","image"].includes(typeFor(old))?"signature":"value"});from=text.indexOf(token,from+token.length);}}
      }
      candidate={id:crypto.randomUUID(),sourceHash:scan.source.sourceHash,field:{name:old.name,label:old.label,type:typeFor(old),confidence:bindings.length?1:0},bindings,context:bindings.length?"Vị trí placeholder cũ trong tài liệu":"Biến cũ chưa có vị trí xác định. Chọn vị trí trong Word hoặc xác nhận bỏ qua.",detector:"marker",requiresConfirmation:!bindings.length};result.push(candidate);
    }else if(["signature","image"].includes(typeFor(old))&&candidate.detector!=="marker"){
      // Heuristic captions are proposals, never evidence for missing legacy image coordinates.
      candidate.bindings=[];candidate.requiresConfirmation=true;candidate.context="Chữ ký/ảnh cũ cần chọn lại slot trong tài liệu.";
    }
    candidate.field={...candidate.field,name:old.name,label:old.label,type:typeFor(old),required:old.required??false,...(old.options?{options:old.options}: {})};matched.add(candidate.id);
  }
  const used=new Set(oldFields.map(f=>f.name));
  for(const candidate of result)if(!matched.has(candidate.id))candidate.field.name=uniqueName(candidate.field.name,used);
  return result;
}
