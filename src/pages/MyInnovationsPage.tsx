import { useNavigate } from "react-router-dom";
import { pageHeading } from "@/constants/navigation";
import { InnovationList } from "@/features/innovations/components/InnovationList";
import { PageHeader } from "@/components/common/PageHeader";

/** Trang "Sáng kiến của tôi". */
export default function MyInnovationsPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6">
      <PageHeader {...pageHeading("myInnovations")} />

      <InnovationList
        onCreateClick={() => navigate("/innovations/create")}
        onRowClick={(id) => navigate(`/innovations/${id}`)}
      />
    </div>
  );
}
