import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {markerTemplateApi} from "../markerApi";
import {saveDownload} from "../download";

export function TemplateVersionHistory({templateId}:{templateId:string}){
 const [open,setOpen]=useState(false);const [error,setError]=useState("");
 const query=useQuery({queryKey:["marker-versions",templateId],queryFn:async()=>(await markerTemplateApi.versions(templateId)).data.result,enabled:open});
 const download=async(versionId:string,kind:"original"|"compiled"|"legacy")=>{try{setError("");const response=await markerTemplateApi.download(templateId,versionId,kind);saveDownload(response.data,`template-${versionId}-${kind}.docx`);}catch{setError("Không tải được phiên bản đã chọn.");}};
 return <details className="rounded border bg-white p-3" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Lịch sử phiên bản</summary>
 {query.isFetching&&<p role="status">Đang tải lịch sử…</p>}{(query.isError||error)&&<p role="alert" className="text-red-700">{error||"Không tải được lịch sử."}</p>}
 <ul className="mt-3 space-y-2">{query.data?.map(version=><li key={version.id} className="flex flex-wrap items-center gap-3 border-t pt-2"><span>Phiên bản {version.versionNumber} · {version.engineVersion}{version.archived?" · Lưu trữ":""}</span>{version.engineVersion==="v1"?<button className="rounded border px-2 py-1" onClick={()=>void download(version.id,"legacy")}>Tải bản v1</button>:<><button className="rounded border px-2 py-1" onClick={()=>void download(version.id,"original")}>Tải file gốc</button><button className="rounded border px-2 py-1" onClick={()=>void download(version.id,"compiled")}>Tải template</button></>}{version.migrationReport&&<span className="text-sm">Giữ {version.migrationReport.preservedNames.length} biến cũ; bỏ qua {version.migrationReport.ignoredNames.length} biến đã xác nhận.</span>}</li>)}</ul>
 </details>;
}
