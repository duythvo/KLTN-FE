import { TemplateEngineDialog } from "./TemplateEngineDialog";

interface TemplateTestFormDialogProps {
  templateId: string;
  templateName?: string;
  isOpen: boolean;
  onClose: () => void;
}

/** "Thử form" of a template: the form generated from its variables, filled and turned into a Word document. */
export function TemplateTestFormDialog(props: TemplateTestFormDialogProps) {
  return <TemplateEngineDialog {...props} kind="form" />;
}
