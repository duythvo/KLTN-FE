import { useNavigate } from "react-router-dom";
import { InnovationList } from "@/features/innovations/components/InnovationList";
import { PageHeader } from "@/components/common/PageHeader";

export default function MyInnovationsPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Quản lý Sáng kiến" },
          { label: "Sáng kiến của tôi" },
        ]}
        title="Sáng kiến của tôi"
      />

      <InnovationList
        onCreateClick={() => navigate("/innovations/create")}
        onRowClick={(id) => navigate(`/innovations/${id}`)}
      />
    </div>
  );
}
