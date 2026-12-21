import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { formTemplateApi } from "@/features/formTemplates/api";
import { LegacyTemplateNotice } from "@/features/templateEditorV3/LegacyTemplateNotice";
import { isV3Engine } from "@/services/formTemplate.types";
const TemplateDocxEditorPage = lazy(() => import("./TemplateDocxEditorPage"));

/** /templates/:id/visual-editor: trình soạn Word v3; biểu mẫu của engine đã gỡ thì làm lại trên v3. */
export default function TemplateEditorPage() {
  const { id = "" } = useParams();
  const query = useQuery({
    queryKey: ["template-engine", id],
    queryFn: async () => (await formTemplateApi.getById(id)).data.result,
  });
  if (query.isPending) return <p role="status">Đang mở template…</p>;
  if (query.isError)
    return (
      <p role="alert">
        Không mở được template. <button onClick={() => void query.refetch()}>Thử lại</button>
      </p>
    );
  if (!isV3Engine(query.data.engineVersion)) return <LegacyTemplateNotice template={query.data} />;
  return (
    <Suspense fallback={<p role="status">Đang mở trình soạn thảo…</p>}>
      <TemplateDocxEditorPage />
    </Suspense>
  );
}
