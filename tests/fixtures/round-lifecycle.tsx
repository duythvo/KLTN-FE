import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../../src/context/AuthContext";
import { apiClient, setStoredToken } from "../../src/lib/axios";
import { RoundCreateWizard } from "../../src/features/innovationRounds/components/RoundCreateWizard";
import { RoundListTab } from "../../src/features/innovationRounds/components/RoundListTab";
import { Toaster } from "sonner";
import "../../src/index.css";

const role = new URLSearchParams(location.search).get("role") ?? "QUAN_TRI_VIEN_QLKH_HTQT";
let round = { id: "fixture-round", name: "Đợt sáng kiến năm học 2026–2027", academicYear: "2026-2027", startDate: "2026-11-01", endDate: "2026-12-31", innovationRoundStatus: "DRAFT", phaseCount: 3, criteriaCount: 3 };
setStoredToken("fixture-token");
apiClient.defaults.adapter = async config => {
  let result: unknown = {};
  if (config.url?.endsWith("/users/my-info")) result = { id: "fixture-user", roles: [{ name: role }] };
  else if (config.url?.endsWith("/activate")) { round = { ...round, innovationRoundStatus: "ACTIVE" }; result = { innovationRound: round }; }
  else if (config.method === "post") { round = { ...round, ...JSON.parse(config.data) }; result = { innovationRound: round }; }
  else {
    const rows = new URLSearchParams(location.search).has("states")
      ? ["DRAFT", "ACTIVE", "COMPLETE", "DISABLED"].map(status => ({ ...round, id: status, name: `Đợt ${status}`, innovationRoundStatus: status }))
      : [round];
    const content = config.params?.status ? rows.filter(r => r.innovationRoundStatus === config.params.status) : rows;
    result = { content, totalElements: content.length, totalPages: 1, hasNext: false };
  }
  return { data: { code: 1000, result }, status: 200, statusText: "OK", headers: {}, config };
};
createRoot(document.getElementById("root")!).render(<BrowserRouter><AuthProvider>
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <Toaster /><main className="mx-auto max-w-6xl p-4">
      {new URLSearchParams(location.search).has("list")
        ? <RoundListTab onViewDetail={() => {}} onEditRound={() => {}} onConfigureTemplates={() => {}} onCreateNew={() => {}} />
        : <RoundCreateWizard onSuccess={() => { location.search = "?list"; }} onCancel={() => {}} />}
    </main>
  </QueryClientProvider></AuthProvider></BrowserRouter>);
