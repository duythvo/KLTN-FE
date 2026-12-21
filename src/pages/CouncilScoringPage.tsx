import { CouncilMemberDashboardView } from "@/features/dashboard/components/CouncilMemberDashboardView";
import { pageHeading } from "@/constants/navigation";
import { PageHeader } from "@/components/common/PageHeader";

/** Trang chấm điểm: các hội đồng và sáng kiến cần chấm. */
export default function CouncilScoringPage() {
  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader {...pageHeading("councilScoring")} />

      {/* ── Council List for Scoring ── */}
      <CouncilMemberDashboardView />
    </div>
  );
}
