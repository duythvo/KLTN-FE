import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { formTemplateApi } from "@/features/formTemplates/api";
import TemplateScanPage from "./TemplateScanPage";
const TemplateDocxEditorPage = lazy(() => import("./TemplateDocxEditorPage"));
const LegacyEditor = lazy(() => import("@/features/formTemplates/components/VisualTemplateEditor"));
export default function TemplateEditorPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ["template-engine", id], queryFn: async () => (await formTemplateApi.getById(id)).data.result });
  if (query.isPending) return <p role="status">Đang mở template…</p>;
  if (query.isError) return <p role="alert">Không mở được template. <button onClick={() => void query.refetch()}>Thử lại</button></p>;
  if (query.data.engineVersion === "v3") return <Suspense fallback={<p role="status">Đang mở trình soạn thảo…</p>}><TemplateDocxEditorPage /></Suspense>;
  if (query.data.engineVersion === "v2") return <TemplateScanPage />;
  return <><div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded border border-amber-300 p-3"><p>Template này dùng phiên bản cũ. Nâng cấp để định vị biến bằng marker trong Word.</p><button className="rounded border px-3 py-2" onClick={() => navigate(`/templates/${id}/upgrade`)}>Nâng cấp template</button></div><Suspense fallback={<p>Đang mở editor cũ…</p>}><LegacyEditor /></Suspense></>;
}
