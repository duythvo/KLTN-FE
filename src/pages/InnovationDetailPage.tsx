import { useParams } from "react-router-dom";
import { InnovationWorkspace } from "@/features/innovations/components/InnovationWorkspace";

/** Trang chi tiết sáng kiến. */
export default function InnovationDetailPage() {
  const { id } = useParams<{ id: string }>();

  return <InnovationWorkspace innovationId={id} isCreateMode={false} />;
}
