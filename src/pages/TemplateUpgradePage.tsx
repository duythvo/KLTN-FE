import {useEffect,useState} from "react";
import {useNavigate,useParams} from "react-router-dom";
import {useQueryClient} from "@tanstack/react-query";
import {formTemplateApi} from "@/features/formTemplates/api";
import {markerTemplateApi} from "@/features/formTemplates/markerApi";
import {TemplateScanReview} from "@/features/formTemplates/components/TemplateScanReview";
import {scanDocx} from "@/lib/docx-scan";
import {legacyDefinitions,migrationCandidates} from "@/lib/docx-scan/migrate";
import type {LegacyField} from "@/lib/docx-scan/migrate";
import type {FieldCandidate,ScanResult} from "@/lib/docx-scan";
import type {FormTemplateDetailResponse} from "@/services/formTemplate.types";
import {Button} from "@/components/ui/button";

export default function TemplateUpgradePage(){
 const {id=""}=useParams();const navigate=useNavigate();const cache=useQueryClient();
 const [detail,setDetail]=useState<FormTemplateDetailResponse>();const [scan,setScan]=useState<ScanResult>();const [fields,setFields]=useState<FieldCandidate[]>();const [file,setFile]=useState<File>();const [oldNames,setOldNames]=useState<string[]>([]);const [error,setError]=useState("");const [saving,setSaving]=useState(false);
 const [legacy,setLegacy]=useState<LegacyField[]>([]);
 useEffect(()=>{let canceled=false;void(async()=>{
  const detail=(await formTemplateApi.getById(id)).data.result;if(detail.engineVersion==="v2"){navigate(`/templates/${id}/visual-editor`,{replace:true});return;}
  const [download,runs]=await Promise.all([formTemplateApi.download(id),formTemplateApi.getRunFields(id)]);
  const file=new File([download.data],detail.originalFileName||"legacy.docx");const parsed=await scanDocx(file);const old=legacyDefinitions(detail.fields,runs.data.result);
  if(canceled)return;setDetail(detail);setFile(file);setScan(parsed);setFields(migrationCandidates(parsed,old));setOldNames(old.map(f=>f.name));setLegacy(old);
 })().catch(e=>{if(!canceled)setError(e instanceof Error?e.message:"Không mở được template cũ.");});return()=>{canceled=true;};},[id,navigate]);
 return <main className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-semibold">Nâng cấp template</h1><Button variant="outline" onClick={()=>navigate(`/templates/${id}/visual-editor`)}>Quay lại phiên bản cũ</Button></div>
 <p className="rounded border border-amber-300 bg-amber-50 p-3">Bản v1 và dữ liệu đã điền sẽ được giữ lại. Bản tải xuống hiện tại có thể đã được editor cũ sửa; nếu cần, hãy chọn lại file Word gốc trước khi duyệt. Biến cũ chưa xác định vị trí phải được chọn slot hoặc bỏ qua có chủ đích.</p>
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 {detail&&<label className="block">Chọn lại file Word gốc (nếu có)<input type="file" accept=".docx" onChange={e=>{const selected=e.target.files?.[0];if(!selected)return;void scanDocx(selected).then(parsed=>{setScan(parsed);setFile(selected);setFields(migrationCandidates(parsed,legacy));}).catch(e=>setError(e instanceof Error?e.message:"Không đọc được file."));}}/></label>}
 {scan&&fields&&file&&detail?<TemplateScanReview key={scan.source.sourceHash} scan={scan} initial={fields} original={file} saving={saving} onSave={async(confirmed,compiled)=>{
  setSaving(true);try{const names=new Set(confirmed.map(c=>c.field.name));await markerTemplateApi.upgrade(id,{name:detail.name,description:detail.description,innovationRoundId:detail.innovationRoundId,templateType:detail.templateType,targetAudience:detail.targetAudience,engineVersion:"v2",schemaVersion:1,fields:confirmed.map(c=>c.field)},file,compiled,oldNames.filter(n=>!names.has(n)));await cache.invalidateQueries();navigate(`/templates/${id}/visual-editor`,{replace:true});}catch(error){const problem=error as {response?:{data?:{message?:string}}};throw new Error(problem.response?.data?.message||(error instanceof Error?error.message:"Nâng cấp thất bại."),{cause:error});}finally{setSaving(false);}
 }}/>:!error&&<p role="status">Đang đọc biến và tài liệu cũ…</p>}
 </main>;
}
