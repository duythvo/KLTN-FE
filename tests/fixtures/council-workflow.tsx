import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AuthProvider } from "../../src/context/AuthContext";
import { apiClient, setStoredToken } from "../../src/lib/axios";
import { CouncilList } from "../../src/features/councils/components/CouncilList";
import CouncilDetailPage from "../../src/pages/CouncilDetailPage";
import AllInnovationsPage from "../../src/pages/AllInnovationsPage";
import CreateCouncilPage from "../../src/pages/CreateCouncilPage";
import "../../src/index.css";

// This fixture uses an in-memory adapter; no requests reach a real backend.
const requests: { url?: string; method?: string; params: unknown; data: unknown }[] = [];
Object.assign(window, { workflowRequests: requests });
const roles = [{ name: "QUAN_TRI_VIEN_HE_THONG" }];
const user = { id: "u1", personalId: "fixture-admin", fullName: "Người kiểm tra", roles, departmentName: "Khoa CNTT", active: true };
const members = ["u1", "u2", "u3"].map((id, n) => ({ id: `cm-${id}`, userId: id, fullName: `Thành viên ${n+1}`, role: ["CHU_TICH", "THU_KY", "UY_VIEN"][n] }));
const progress = { passed: 1, rejected: 0, pending: 11, trackingOnly: 1 };
const council = { id: "c1", code: "HD-CNTT-2026", name: "Hội đồng Khoa CNTT", reviewCouncilLevel: "KHOA", status: "IN_PROGRESS", departmentId: "d1", departmentName: "Khoa CNTT", roundId: "r1", roundName: "Đợt sáng kiến 2026", startDate: "2026-01-01", endDate: "2026-12-31", members, assignedInnovationsCount: 13, progress };
const ideas = Array.from({ length: 13 }, (_, n) => ({ id: `ci-${n}`, innovationId: `i${n}`, innovationName: n === 1 ? "Sáng kiến chỉ theo dõi" : `Sáng kiến ${n+1}`, authorName: "Tác giả", isScore: n !== 1, status: n === 1 ? "SUBMITTED" : "PENDING_KHOA_REVIEW", scoreCount: n === 0 ? 1 : 0, eligibleMemberCount: 1, averageScore: n === 0 ? 85 : 0, canScore: n !== 1, coAuthorCount: 1 }));
let pending = [{ id: "i0", innovationName: "Sáng kiến Khoa đã chốt đạt", isScore: true, status: "KHOA_APPROVED", createdBy: "Tác giả", innovationRoundResponse: { id: "r1", name: "Đợt sáng kiến 2026" } }];
const paged = (content: unknown[], page = 0, size = 10) => ({ content: content.slice(page*size,(page+1)*size), totalElements: content.length, totalPages: Math.ceil(content.length/size), pageNumber: page, pageSize: size });
apiClient.defaults.adapter = async config => {
  requests.push({ url: config.url, method: config.method, params: config.params, data: config.data });
  const path = config.url ?? "";
  const params = config.params ?? {};
  let result: unknown;
  if (path === "/users/my-info") result = user;
  else if (path === "/users") result = paged(members.map(m => ({ id: m.userId, fullName: m.fullName, departmentName: "Khoa CNTT", roles: [{ name: "GIANG_VIEN" }], active: true })),0,500);
  else if (path.includes("departments")) result = [{ id: "d1", departmentName: "Khoa CNTT" }];
  else if (path.endsWith("/operation-window")) result = { khoaScoringAllowed: true, truongScoringAllowed: false, publicationAllowed: false };
  else if (path === "/api/innovation-rounds") result = paged([{ id: "r1", name: "Đợt sáng kiến 2026", acedamicYear: "2026-2027" }]);
  else if (path === "/api/innovation-rounds/r1") result = { innovationRound: { id: "r1", name: "Đợt sáng kiến 2026" }, innovationPhases: [{ phaseType: "SCORING", reviewCouncilLevel: "KHOA", startDate: "2026-01-01", endDate: "2026-12-31" }] };
  else if (path === "/api/councils" || path === "/api/councils/my-councils") result = paged([council]);
  else if (path === "/api/councils/department" || path === "/api/councils/c1") result = council;
  else if (path === "/api/councils/c1/innovations") result = paged(ideas.filter(i => !params.keyword || i.innovationName.includes(params.keyword)), params.page ?? 0, params.size ?? 10);
  else if (path === "/api/innovations/school-pending") result = paged(pending);
  else if (path === "/api/innovations/all") result = paged(pending);
  else if (path.endsWith("/school-decision")) {
    const decision = JSON.parse(config.data);
    result = { ...pending[0], status: decision.approved ? "FINAL_APPROVED" : "TRUONG_REJECTED" };
    pending = [];
  } else throw new Error(`Unmocked fixture request: ${config.method} ${path}`);
  return { data: { code: 1000, result }, status: 200, statusText: "OK", headers: {}, config };
};
setStoredToken("fixture-token");
function List() {
  const navigate = useNavigate();
  return <CouncilList onCouncilClick={id => navigate(`/councils/${id}`)} />;
}
const view = new URLSearchParams(location.search).get("view");
const initial = view === "school" ? "/innovations/all" : view === "detail" ? "/councils/c1" : view === "create" ? "/councils/create" : "/councils";
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[initial]}><AuthProvider><Toaster />
      <Routes>
        <Route path="/councils" element={<List />} />
        <Route path="/councils/create" element={<CreateCouncilPage />} />
        <Route path="/councils/:id" element={<CouncilDetailPage />} />
        <Route path="/innovations/all" element={<AllInnovationsPage />} />
      </Routes>
    </AuthProvider></MemoryRouter>
  </QueryClientProvider>,
);
