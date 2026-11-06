import {lazy,Suspense} from "react";
import {useParams} from "react-router-dom";
import {useQuery} from "@tanstack/react-query";
import {formTemplateApi} from "@/features/formTemplates/api";
import MarkerTemplateFormPage from "./MarkerTemplateFormPage";
const LegacyForm=lazy(()=>import("./TemplateTestFormPage"));
export default function TemplateFormPage(){
  const {id=""}=useParams();const query=useQuery({queryKey:["template-form",id],queryFn:async()=>(await formTemplateApi.getById(id)).data.result});
  if(query.isPending)return <p role="status">Đang mở biểu mẫu…</p>;
  if(query.isError)return <p role="alert">Không mở được biểu mẫu. <button onClick={()=>void query.refetch()}>Thử lại</button></p>;
  return query.data.engineVersion==="v2"?<MarkerTemplateFormPage key={query.data.version?.id} template={query.data}/>:<Suspense fallback={<p>Đang mở biểu mẫu cũ…</p>}><LegacyForm/></Suspense>;
}
