import type { ReactNode } from "react";
import { isCompiledEngine } from "@/services/formTemplate.types";
import { useQuery } from "@tanstack/react-query";
import { formTemplateApi } from "../api";
import { markerTemplateApi } from "../markerApi";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MarkerDocxPreview } from "./MarkerDocxPreview";
import MarkerTemplateFormPage from "@/pages/MarkerTemplateFormPage";
import { lazy, Suspense } from "react";
const DocxViewer = lazy(() => import("@/features/templateEditorV3/DocxViewer"));

interface Props {
  templateId: string;
  isOpen: boolean;
  onClose: () => void;
  kind: "preview" | "form";
  legacy: ReactNode;
}

export function TemplateEngineDialog({ templateId, isOpen, onClose, kind, legacy }: Props) {
  const detail = useQuery({
    queryKey: ["template-engine-dialog", templateId],
    queryFn: async () => (await formTemplateApi.getById(templateId)).data.result,
    enabled: isOpen && !!templateId,
  });
  const template = detail.data;
  const version = template?.version;
  const file = useQuery({
    queryKey: ["marker-preview", templateId, version?.id],
    queryFn: async () => (await markerTemplateApi.download(templateId, version!.id, "compiled")).data,
    enabled: isOpen && kind === "preview" && isCompiledEngine(template?.engineVersion) && !!version,
  });
  if (!isOpen) return null;
  if (template?.engineVersion === "v1") return legacy;
  return <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[95vh] overflow-y-auto sm:max-w-6xl" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{kind === "preview" ? "Xem trước" : "Điền biểu mẫu"}: {template?.name}</DialogTitle></DialogHeader>
      {(detail.isPending || kind === "preview" && file.isPending) && <p role="status">Đang tải template…</p>}
      {(detail.error || file.error) && <p role="alert">Không tải được template. Vui lòng đóng và mở lại.</p>}
      {isCompiledEngine(template?.engineVersion) && version && (kind === "form"
        ? <MarkerTemplateFormPage key={version.id} template={template} />
        : template.engineVersion === "v3"
          ? file.data && <Suspense fallback={<p role="status">Đang mở trình xem Word…</p>}><DocxViewer file={file.data} className="h-[75vh]" /></Suspense>
          : <MarkerDocxPreview file={file.data ?? null} />)}
    </DialogContent>
  </Dialog>;
}
