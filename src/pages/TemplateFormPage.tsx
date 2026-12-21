import { isV3Engine } from "@/services/formTemplate.types";
import { LegacyTemplateNotice } from "@/features/templateEditorV3/LegacyTemplateNotice";
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { formTemplateApi } from "@/features/formTemplates/api";
import MarkerTemplateFormPage from "./MarkerTemplateFormPage";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
/** Trang điền biểu mẫu theo id. */
export default function TemplateFormPage() {
  const { id = "" } = useParams();
  const query = useQuery({
    queryKey: ["template-form", id],
    queryFn: async () => (await formTemplateApi.getById(id)).data.result,
  });
  const [params, setParams] = useSearchParams();
  const documentId = params.get("documentId");
  const saved = useQuery({
    queryKey: ["marker-saved-input", id, documentId],
    queryFn: async () => (await markerTemplateApi.savedInput(id, documentId!)).data.result,
    enabled: !!documentId,
  });
  if (documentId && saved.isPending) return <p role="status">Đang mở dữ liệu đã lưu…</p>;
  if (documentId && saved.isError)
    return (
      <p role="alert">
        Không mở được dữ liệu đã lưu. <button onClick={() => void saved.refetch()}>Thử lại</button>
      </p>
    );
  if (query.isPending) return <p role="status">Đang mở biểu mẫu…</p>;
  if (query.isError)
    return (
      <p role="alert">
        Không mở được biểu mẫu. <button onClick={() => void query.refetch()}>Thử lại</button>
      </p>
    );
  const template = saved.data ? { ...query.data, version: saved.data.version } : query.data;
  return isV3Engine(template.engineVersion) ? (
    <MarkerTemplateFormPage
      key={`${template.version?.id}.${documentId ?? "draft"}`}
      template={template}
      savedValues={saved.data?.values}
      sourceContext={saved.data?.context}
      documentId={documentId ?? undefined}
      onSaved={(savedId) =>
        setParams(
          (previous) => {
            const next = new URLSearchParams(previous);
            next.set("documentId", savedId);
            return next;
          },
          { replace: true },
        )
      }
    />
  ) : (
    <LegacyTemplateNotice template={template} />
  );
}
