import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { DossierStatusCard } from "../../src/features/evaluation/components/DossierStatusCard";
import { EligibilityChecklist } from "../../src/features/evaluation/components/EligibilityChecklist";
import { buildEligibilityChecklist } from "../../src/features/evaluation/eligibilityChecklist";
import "../../src/index.css";

// Renders the dossier status card + eligibility checklist in the states a staff member meets.
const soon = new Date(Date.now() + 5 * 864e5).toISOString();
const pending = "Còn 2 tháng chưa có kết quả bình xét (đã đạt 9/11 tháng loại A)";
const titles = buildEligibilityChecklist({
  ldtt: { awardTitle: "TITLE_LDTT_CN", eligible: false, failedReasons: [], pendingReasons: [pending],
    metrics: { achievedMonths: 9, requiredMonthsA: 11, missingMonths: 2, teachingQuotaMet: true, nckhQuotaMet: true } },
  cstdcs: { awardTitle: "TITLE_CSTDCS", eligible: false, failedReasons: [], pendingReasons: [pending], metrics: {} },
  selfRating: "HOAN_THANH_TOT_NHIEM_VU",
  hasInnovation: false,
});
const history = [
  { action: "SUBMITTED" as const, actorPersonalId: "gv01", createdAt: "2026-11-14T09:30:00" },
  { action: "PARTY_REVIEWED" as const, actorPersonalId: "bt01", createdAt: "2026-11-16T14:00:00" },
];

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
      <h1 className="text-lg font-semibold">Dossier status fixture</h1>
      <DossierStatusCard status="DRAFT" needsParty={false} locked={false} personalDeadline={soon} titles={titles} />
      <DossierStatusCard status="RETURNED" needsParty={false} locked={false} returnReason="Thiếu minh chứng giờ giảng" reviewDeadline={soon} history={history.slice(0, 1)} />
      <DossierStatusCard status="PARTY_REVIEWED" needsParty locked history={history} reviewDeadline={soon} />
      <section className="rounded-xl border bg-white p-5"><EligibilityChecklist titles={titles} /></section>
    </main>
  </BrowserRouter>,
);
