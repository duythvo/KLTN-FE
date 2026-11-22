import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../../src/context/AuthContext";
import { apiClient, setStoredToken } from "../../src/lib/axios";
import ProxyEvaluationPage from "../../src/pages/ProxyEvaluationPage";
import UnitStaffEvaluationsPage from "../../src/pages/UnitStaffEvaluationsPage";
import UnitEvaluationProposalMasterPage from "../../src/pages/UnitEvaluationProposalMasterPage";
import InnovationDetailPage from "../../src/pages/InnovationDetailPage";
import EvaluationWorkflowPage from "../../src/pages/EvaluationWorkflowPage";
import "../../src/index.css";

// Renders one workflow page (?page=proxy|unit|innovation|staff|workflow) with a mocked API to check the stepper / task / history layout.
const page = new URLSearchParams(location.search).get("page") ?? "proxy";
const soon = new Date(Date.now() + 5 * 864e5).toISOString();
const period = { id: "p1", name: "Đánh giá, phân loại viên chức và xét thi đua năm học 2025-2026", academicYear: "2025-2026", status: "OPEN", personalDeadline: soon, unitDeadline: soon };
const dept = { id: "d1", departmentName: "Khoa Công nghệ Thông tin", departmentCode: "CNTT" };
const me = { id: "u1", personalId: "tk01", fullName: "Trần Thị Bình", departmentId: "d1", departmentName: dept.departmentName,
  roles: [{ name: "TRUONG_DON_VI" }, { name: "THU_KY_KHOA" }, { name: "GIANG_VIEN" },
    // ?admin: system admin sees the department picker in the unit page header (wide header actions)
    ...(new URLSearchParams(location.search).has("admin") ? [{ name: "QUAN_TRI_VIEN_HE_THONG" }] : [])] };
const staff = { id: "u2", personalId: "gv02", fullName: "Lê Văn Cường", departmentId: "d1" };
const evaluation = { id: "e2", userId: "u2", personalId: "gv02", fullName: staff.fullName, status: "SUBMITTED", formType: "MAU_01_VIEN_CHUC",
  selfRating: "HOAN_THANH_TOT_NHIEM_VU", isProxy: true, createdAt: "2026-11-10T08:00:00",
  history: [{ action: "SUBMITTED", actorPersonalId: "tk01", actorName: me.fullName, createdAt: "2026-11-14T09:30:00" }],
  ldttResult: { awardTitle: "TITLE_LDTT_CN", status: "ELIGIBLE", eligible: true, failedReasons: [], pendingReasons: [], metrics: { achievedMonths: 12, requiredMonthsA: 11, missingMonths: 0 } },
  cstdcsResult: { awardTitle: "TITLE_CSTDCS", status: "INELIGIBLE", eligible: false, failedReasons: ['Chưa "Hoàn thành xuất sắc nhiệm vụ" và chưa có sáng kiến được Hội đồng sáng kiến Nhà trường công nhận (CV 882 tr.5)'], pendingReasons: [], metrics: {} } };
const innovation = { id: "i1", innovationName: "Ứng dụng AI chấm bài lập trình", status: "PENDING_KHOA_REVIEW", authorId: "u1", isScore: true,
  departmentName: dept.departmentName, coInnovations: [], createdAt: "2026-10-02T08:00:00", updatedAt: "2026-10-05T10:00:00",
  innovationRoundResponse: { id: "r1", acedamicYear: "2025-2026" } };
const reviews = [{ councilId: "c1", councilName: "HĐ Khoa CNTT", level: "KHOA", status: "SCORING", passingScore: 70, averageScore: 78.5,
  eligibleCount: 3, submittedCount: 2, provisional: true, yes: 0, no: 0, canScore: false, canVote: false, criteria: [],
  members: [{ memberId: "m1", name: "PGS. Nguyễn Hải", role: "CHU_TICH", eligible: true, submitted: true, score: 80, approved: null, comment: "Ý tưởng tốt, cần thêm số liệu thực nghiệm.", content: null, updatedAt: "2026-10-20T15:00:00" }] }];

setStoredToken("fixture-token");
apiClient.defaults.adapter = async config => {
  const url = config.url ?? "";
  const pageOf = (content: unknown[]) => ({ content, totalElements: content.length, totalPages: 1, hasNext: false });
  let result: unknown = null;
  if (url.endsWith("/users/my-info")) result = me;
  else if (url.includes("/departments")) result = pageOf([dept]);
  else if (url.includes("/users")) result = pageOf([staff]);
  else if (url.includes("/periods")) result = url.includes("active") ? period : [period];
  else if (url.match(/\/personal-evaluations\/e2$/)) result = evaluation;
  else if (url.includes("/personal-evaluations")) result = [evaluation];
  else if (url.includes("/reviews")) result = reviews;
  else if (url.includes("/documents")) result = [];
  else if (url.includes("/operation-window")) result = { submissionAllowed: false };
  else if (url.includes("/innovation-rounds")) result = pageOf([{ id: "r1", roundName: "Đợt 1", acedamicYear: "2025-2026" }]);
  else if (url.match(/\/api\/innovations\/i1$/)) result = innovation;
  return { data: { code: 1000, result }, status: 200, statusText: "OK", headers: {}, config };
};

const element = page === "workflow" ? <EvaluationWorkflowPage />
  : page === "staff" ? <UnitStaffEvaluationsPage />
  : page === "unit" ? <UnitEvaluationProposalMasterPage />
  : page === "innovation" ? <Routes><Route path="/innovations/:id" element={<InnovationDetailPage />} /></Routes>
  : <ProxyEvaluationPage />;
createRoot(document.getElementById("root")!).render(
  <MemoryRouter initialEntries={[page === "innovation" ? "/innovations/i1" : "/"]}><AuthProvider>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <main className="min-h-screen bg-slate-50 p-4 sm:p-6">{element}</main>
    </QueryClientProvider>
  </AuthProvider></MemoryRouter>,
);
