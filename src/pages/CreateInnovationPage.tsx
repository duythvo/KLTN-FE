import { useSearchParams } from "react-router-dom";
import { InnovationFormWizard } from "@/features/innovations/components/InnovationFormWizard";

/** /innovations/create (tạo mới) và /innovations/create?edit=<id> (sửa khi đợt còn nhận hồ sơ). */
export default function CreateInnovationPage() {
  const [params] = useSearchParams();
  return <InnovationFormWizard innovationId={params.get("edit") ?? undefined} />;
}
