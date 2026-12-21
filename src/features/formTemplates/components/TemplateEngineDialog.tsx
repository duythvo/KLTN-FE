import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { isV3Engine } from "@/services/formTemplate.types";
import { formTemplateApi } from "../api";
import { markerTemplateApi } from "../markerApi";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import MarkerTemplateFormPage from "@/pages/MarkerTemplateFormPage";
import { LegacyTemplateNotice } from "@/features/templateEditorV3/LegacyTemplateNotice";

const DocxViewer = lazy(() => import("@/features/templateEditorV3/DocxViewer"));

interface Props {
  templateId: string;
  isOpen: boolean;
  onClose: () => void;
  kind: "preview" | "form";
}

/** "Xem trước" (the compiled Word file) or "Thử form" of a v3 template, in a dialog. */
export function TemplateEngineDialog({ templateId, isOpen, onClose, kind }: Props) {
  const detail = useQuery({
    queryKey: ["template-engine-dialog", templateId],
    queryFn: async () => (await formTemplateApi.getById(templateId)).data.result,
    enabled: isOpen && !!templateId,
  });
  const template = detail.data;
  const version = template?.version;
  const v3 = isV3Engine(template?.engineVersion);
  const file = useQuery({
    queryKey: ["marker-preview", templateId, version?.id],
    queryFn: async () => (await markerTemplateApi.download(templateId, version!.id, "compiled")).data,
    enabled: isOpen && kind === "preview" && v3 && !!version,
  });
  if (!isOpen) return null;
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[95vh] overflow-y-auto sm:max-w-6xl" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {kind === "preview" ? "Xem trước" : "Điền biểu mẫu"}: {template?.name}
          </DialogTitle>
        </DialogHeader>
        {(detail.isPending || (kind === "preview" && v3 && file.isPending)) && <p role="status">Đang tải template…</p>}
        {(detail.error || file.error) && <p role="alert">Không tải được template. Vui lòng đóng và mở lại.</p>}
        {template && !v3 && <LegacyTemplateNotice template={template} />}
        {v3 &&
          version &&
          (kind === "form" ? (
            <MarkerTemplateFormPage key={version.id} template={template} />
          ) : (
            file.data && (
              <Suspense fallback={<p role="status">Đang mở trình xem Word…</p>}>
                <DocxViewer file={file.data} className="h-[75vh]" />
              </Suspense>
            )
          ))}
      </DialogContent>
    </Dialog>
  );
}
