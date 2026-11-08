import { lazy, Suspense, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { V3_BASE, v3Routes } from "@/features/templateEditorV3/templateMeta";
import type { FormTemplateDetailResponse } from "@/services/formTemplate.types";
import type { MarkerFormValues } from "@/features/formTemplates/markerFormValidation";
import { isRecord } from "@/features/formTemplates/markerFormValidation";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { useOptionalAuth } from "@/context/AuthContext";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import { apiClient, getStoredToken } from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { saveDownload } from "@/features/formTemplates/download";
import { MarkerDocxPreview } from "@/features/formTemplates/components/MarkerDocxPreview";
const DocxViewer = lazy(() => import("@/features/templateEditorV3/DocxViewer"));

/** Engine v3 previews with the Word engine itself; v2 keeps the docx-preview rendering. */
function WordPreview({ file, v3 }: { file: Blob; v3: boolean }) {
  return v3 ? <Suspense fallback={<p role="status">Đang mở trình xem Word…</p>}><DocxViewer file={file} className="h-[80vh]" /></Suspense> : <MarkerDocxPreview file={file} />;
}

export default function MarkerTemplateFormPage({ template, savedValues }: { template: FormTemplateDetailResponse; savedValues?: MarkerFormValues }) {
  const navigate=useNavigate();const inWorkspace=useLocation().pathname.startsWith(V3_BASE);const version=template.version!;const user=useOptionalAuth()?.user;
  let actor="session";try{actor=String(JSON.parse(atob((getStoredToken()??"").split(".")[1])).sub??actor);}catch{/* No authenticated identity in standalone previews. */}
  const key=`kltn.marker-form.${actor}.${version.id}`;
  const [initial]=useState<MarkerFormValues>(()=>{if(savedValues)return savedValues;try{const value=JSON.parse(localStorage.getItem(key)??"{}");return isRecord(value)?value:{};}catch{return {};}});
  const [generated,setGenerated]=useState("");const [error,setError]=useState("");const [draftError,setDraftError]=useState("");
  const [preview,setPreview]=useState<Blob|null>(null);
  const v3=(version.engineVersion??template.engineVersion)==="v3";
  const [draft,setDraft]=useState<Blob|null>(null);const [previewing,setPreviewing]=useState(false);
  const showDraft=async(values: MarkerFormValues)=>{setPreviewing(true);setError("");try{setDraft((await markerTemplateApi.preview(template.id,version.id,values)).data);}catch(e){const failure=e as {response?:{data?:Blob|{message?:string}}};const data=failure.response?.data;let message="Không dựng được bản xem trước.";if(data instanceof Blob){try{message=JSON.parse(await data.text()).message||message;}catch{/* not JSON */}}else if(data?.message)message=data.message;setError(message);}finally{setPreviewing(false);}};
  const download=async(id: string,format: "docx"|"pdf")=>{const response=await apiClient.get<Blob>(`/api/documents/${id}/download`,{params:{format},responseType:"blob"});if(format==="docx")setPreview(response.data);saveDownload(response.data,`${template.name}.${format}`);};
  return <main className={`mx-auto space-y-5 ${v3?"max-w-[1600px]":"max-w-5xl"}`}><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-semibold">{template.name}</h1><Button variant="outline" onClick={()=>navigate(inWorkspace?v3Routes.edit(template.id):`/templates/${template.id}/visual-editor`)}>Cấu hình template</Button></div><p className="text-sm text-slate-600">Phiên bản {version.versionNumber}</p>
    {draftError&&<p role="status" className="text-amber-800">{draftError}</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}
    <div className={v3?"grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]":""}><div className="min-w-0">
    <MarkerTemplateForm key={version.id} onPreview={v3?values=>void showDraft(values):undefined} previewing={previewing} fields={version.fieldsV2Json??[]} initialValues={initial} prefill={{user}} onChange={values=>{try{localStorage.setItem(key,JSON.stringify(values));setDraftError("");}catch{setDraftError("Không đủ bộ nhớ trình duyệt để lưu nháp. Bạn vẫn có thể tạo tài liệu.");}}} onSubmit={async values=>{
      try{setError("");const response=await markerTemplateApi.generate(template.id,version.id,values);const id=response.data.result.generatedDocumentId;setGenerated(id);await download(id,"docx");}
      catch(error){const failure=error as {response?:{data?:{message?:string}}};throw new Error(failure.response?.data?.message||(error instanceof Error?error.message:"Không xuất được Word."),{cause:error});}
    }}/></div>
    {v3&&<aside aria-label="Bản Word xem trước" className="min-w-0 space-y-2 lg:sticky lg:top-4 lg:self-start">{draft?<WordPreview file={draft} v3/>:<p className="rounded-xl border border-dashed p-6 text-sm text-slate-500">Bấm "Xem trước bản Word" để xem tài liệu với dữ liệu đang nhập, đúng như khi mở bằng Word. Có thể bấm "Điền dữ liệu mẫu" để thử bố cục nhanh.</p>}</aside>}
    </div>
    {generated&&<div role="status" className="flex flex-wrap gap-3 rounded border p-3"><p>Đã tạo tài liệu.</p><Button variant="outline" onClick={()=>void download(generated,"docx").catch(()=>setError("Không tải được Word."))}>Tải lại Word</Button><Button variant="outline" onClick={()=>void download(generated,"pdf").catch(()=>setError("Không chuyển được PDF. File Word vẫn có thể tải về."))}>Tải PDF</Button></div>}
    {generated&&<Button variant="outline" onClick={()=>navigate(`${inWorkspace?v3Routes.fill(template.id):`/templates/${template.id}/test-form`}?documentId=${generated}`)}>Mở lại dữ liệu đã lưu</Button>}
    {preview&&<section className="space-y-3"><h2 className="text-xl font-semibold">Bản Word đã tạo</h2><WordPreview file={preview} v3={v3}/></section>}
  </main>;
}
