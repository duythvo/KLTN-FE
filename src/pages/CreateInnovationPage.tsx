import { useSearchParams } from "react-router-dom";
import { InnovationFormWizard } from "@/features/innovations/components/InnovationFormWizard";

/** /innovations/create (new) and /innovations/create?edit=<id> (edit while the round accepts submissions). */
export default function CreateInnovationPage() {
  const [params] = useSearchParams();
  return <InnovationFormWizard innovationId={params.get("edit") ?? undefined} />;
}
