import { CouncilMemberDashboardView } from "@/features/dashboard/components/CouncilMemberDashboardView";
import { PageHeader } from "@/components/common/PageHeader";

export default function CouncilScoringPage() {

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        breadcrumbs={[
          { label: "Hội đồng Thẩm định" },
          { label: "Hội đồng của tôi" },
        ]}
        title="Hội đồng của tôi"
      />

      {/* ── Council List for Scoring ── */}
      <CouncilMemberDashboardView />
    </div>
  );
}
