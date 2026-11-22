import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../../src/context/AuthContext";
import { apiClient, setStoredToken } from "../../src/lib/axios";
import PersonalEvaluationDossierPage from "../../src/pages/PersonalEvaluationDossierPage";
import "../../src/index.css";

// Full personal dossier page with a mocked API. ?submitted renders a dossier waiting for unit approval.
const submitted = new URLSearchParams(location.search).has("submitted");
const soon = new Date(Date.now() + 5 * 864e5).toISOString();
const pending = "Còn 2 tháng chưa có kết quả bình xét (đã đạt 9/11 tháng loại A)";
const months = [8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7].map((m, i) => ({ month: m, year: m >= 8 ? 2025 : 2026, grade: i < 10 ? "A" : null }));
const period = { id: "p1", name: "Đợt 2025-2026", academicYear: "2025-2026", status: "OPEN", personalDeadline: soon, unitDeadline: soon };
const dossier = {
  id: "e1", userId: "u1", personalId: "gv01", fullName: "Nguyễn Văn An", periodId: "p1",
  status: submitted ? "SUBMITTED" : "DRAFT", formType: "MAU_01_VIEN_CHUC", selfRating: "HOAN_THANH_TOT_NHIEM_VU",
  registeredTitles: [], strengths: submitted ? "Hoàn thành tốt nhiệm vụ giảng dạy." : "", politicalIdeology: "Tốt",
  editable: !submitted, reviewDeadline: soon, createdAt: "2026-11-10T08:00:00", updatedAt: "2026-11-12T10:00:00",
  signatureUrl: submitted ? "data:image/png;base64,iVBORw0KGgo=" : "",
  isEligibleForEmulation: true, workingMonths: 12, ratedMonths: 10, monthlyRatings: months,
  history: submitted ? [{ action: "SUBMITTED", actorPersonalId: "gv01", actorName: "Nguyễn Văn An", createdAt: "2026-11-14T09:30:00" }] : [],
  ldttResult: { awardTitle: "TITLE_LDTT_CN", status: "PENDING_DATA", eligible: false, failedReasons: [], pendingReasons: [pending], metrics: { achievedMonths: 10, requiredMonthsA: 11, missingMonths: 2 } },
  cstdcsResult: { awardTitle: "TITLE_CSTDCS", status: "PENDING_DATA", eligible: false, failedReasons: [], pendingReasons: [pending], metrics: {} },
};

setStoredToken("fixture-token");
apiClient.defaults.adapter = async config => {
  const url = config.url ?? "";
  let result: unknown = [];
  if (url.endsWith("/users/my-info")) result = { id: "u1", personalId: "gv01", fullName: "Nguyễn Văn An", roles: [{ name: "GIANG_VIEN" }] };
  else if (url.includes("/my-dossier")) result = dossier;
  else if (url.includes("/periods/active")) result = period;
  else if (url.includes("/periods")) result = [period];
  else if (url.includes("/decision")) result = null;
  else if (url.includes("/dev/status")) result = { enabled: false };
  return { data: { code: 1000, result }, status: 200, statusText: "OK", headers: {}, config };
};

createRoot(document.getElementById("root")!).render(<BrowserRouter><AuthProvider>
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <main className="min-h-screen bg-slate-50 p-4 sm:p-6"><PersonalEvaluationDossierPage /></main>
  </QueryClientProvider>
</AuthProvider></BrowserRouter>);
