import { useNavigate } from "react-router-dom";
import { pageHeading } from "@/constants/navigation";
import { CouncilList } from "@/features/councils/components/CouncilList";
import { PageHeader } from "@/components/common/PageHeader";

/** Trang danh sách hội đồng của tôi (đánh giá). */
export default function CouncilEvaluationsPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader {...pageHeading("councilEvaluations")} />

      {/* ── Council List for Evaluation Results ── */}
      <CouncilList isMyCouncils={true} statusFilter="COMPLETED" onCouncilClick={(id) => navigate(`/councils/${id}`)} />
    </div>
  );
}
