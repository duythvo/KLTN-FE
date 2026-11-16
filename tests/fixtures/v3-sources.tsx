import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DynamicTemplateForm } from "../../src/features/formTemplates/components/DynamicTemplateForm";
import { apiClient } from "../../src/lib/axios";
import type { FieldSchema } from "../../src/services/formTemplate.types";
import "../../src/index.css";
apiClient.defaults.baseURL=window.location.origin+"/test-api";
const fields: FieldSchema[]=[{name:"ideas",label:"Sáng kiến",type:"table",confidence:1,source:{kind:"innovations",isScore:true},columns:[
{name:"authors",label:"Tác giả",type:"textarea",confidence:1,source:{kind:"innovation",key:"authors"}},
{name:"name",label:"Tên sáng kiến",type:"text",confidence:1,source:{kind:"innovation",key:"innovationName"}},
{name:"score",label:"Điểm",type:"number",confidence:1,source:{kind:"score",key:"total"}},
{name:"note",label:"Ghi chú",type:"text",confidence:1}]}];
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><DynamicTemplateForm templateId="report" versionId="v1" fields={fields} roundId="r1" onSubmit={async(values,context)=>{await apiClient.post("/saved",{values,context});}}/></QueryClientProvider>);
