import { useNavigate } from "react-router-dom";
import { CouncilList } from "@/features/councils/components/CouncilList";
import { PageHeader } from "@/components/common/PageHeader";

export default function CouncilEvaluationsPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        breadcrumbs={[
          { label: "Hội đồng Thẩm định" },
          { label: "Kết quả Đánh giá Thẩm định" },
        ]}
        title="Kết quả Đánh giá Thẩm định"
      />

      {/* ── Council List for Evaluation Results ── */}
      <CouncilList
        title="Hội đồng đã hoàn thành thẩm định"
        isMyCouncils={true}
        statusFilter="COMPLETED"
        onCouncilClick={(id) => navigate(`/councils/${id}`)}
      />
    </div>
  );
}
