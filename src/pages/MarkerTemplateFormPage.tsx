import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { FormTemplateDetailResponse } from "@/services/formTemplate.types";
import type { MarkerFormValues } from "@/features/formTemplates/markerFormValidation";
import { isRecord } from "@/features/formTemplates/markerFormValidation";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import { apiClient, getStoredToken } from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { saveDownload } from "@/features/formTemplates/download";
import { MarkerDocxPreview } from "@/features/formTemplates/components/MarkerDocxPreview";

export default function MarkerTemplateFormPage({ template, savedValues }: { template: FormTemplateDetailResponse; savedValues?: MarkerFormValues }) {
  const navigate=useNavigate();const version=template.version!;
  let actor="session";try{actor=String(JSON.parse(atob((getStoredToken()??"").split(".")[1])).sub??actor);}catch{/* No authenticated identity in standalone previews. */}
  const key=`kltn.marker-form.${actor}.${version.id}`;
  const [initial]=useState<MarkerFormValues>(()=>{if(savedValues)return savedValues;try{const value=JSON.parse(localStorage.getItem(key)??"{}");return isRecord(value)?value:{};}catch{return {};}});
  const [generated,setGenerated]=useState("");const [error,setError]=useState("");const [draftError,setDraftError]=useState("");
  const [preview,setPreview]=useState<Blob|null>(null);
  const download=async(id: string,format: "docx"|"pdf")=>{const response=await apiClient.get<Blob>(`/api/documents/${id}/download`,{params:{format},responseType:"blob"});if(format==="docx")setPreview(response.data);saveDownload(response.data,`${template.name}.${format}`);};
  return <main className="mx-auto max-w-5xl space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-semibold">{template.name}</h1><Button variant="outline" onClick={()=>navigate(`/templates/${template.id}/visual-editor`)}>Cấu hình template</Button></div><p className="text-sm text-slate-600">Phiên bản {version.versionNumber}</p>
    {draftError&&<p role="status" className="text-amber-800">{draftError}</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}
    <MarkerTemplateForm key={version.id} fields={version.fieldsV2Json??[]} initialValues={initial} onChange={values=>{try{localStorage.setItem(key,JSON.stringify(values));setDraftError("");}catch{setDraftError("Không đủ bộ nhớ trình duyệt để lưu nháp. Bạn vẫn có thể tạo tài liệu.");}}} onSubmit={async values=>{
      try{setError("");const response=await markerTemplateApi.generate(template.id,version.id,values);const id=response.data.result.generatedDocumentId;setGenerated(id);await download(id,"docx");}
      catch(error){const failure=error as {response?:{data?:{message?:string}}};throw new Error(failure.response?.data?.message||(error instanceof Error?error.message:"Không xuất được Word."),{cause:error});}
    }}/>
    {generated&&<div role="status" className="flex flex-wrap gap-3 rounded border p-3"><p>Đã tạo tài liệu.</p><Button variant="outline" onClick={()=>void download(generated,"docx").catch(()=>setError("Không tải được Word."))}>Tải lại Word</Button><Button variant="outline" onClick={()=>void download(generated,"pdf").catch(()=>setError("Không chuyển được PDF. File Word vẫn có thể tải về."))}>Tải PDF</Button></div>}
    {generated&&<Button variant="outline" onClick={()=>navigate(`/templates/${template.id}/test-form?documentId=${generated}`)}>Mở lại dữ liệu đã lưu</Button>}
    {preview&&<section className="space-y-3"><h2 className="text-xl font-semibold">Bản Word đã tạo</h2><MarkerDocxPreview file={preview}/></section>}
  </main>;
}
