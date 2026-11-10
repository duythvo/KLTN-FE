import { TemplateEngineDialog } from "./TemplateEngineDialog";

interface TemplatePreviewDialogProps {
  templateId: string;
  isOpen: boolean;
  onClose: () => void;
}

/** "Xem trước" of a template: its Word file with the variables, as the v3 editor saved it. */
export function TemplatePreviewDialog(props: TemplatePreviewDialogProps) {
  return <TemplateEngineDialog {...props} kind="preview" />;
}
