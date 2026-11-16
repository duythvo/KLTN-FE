import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../../src/context/AuthContext";
import { apiClient, setStoredToken } from "../../src/lib/axios";
import DashboardStatisticsPage from "../../src/pages/DashboardStatisticsPage";
import "../../src/index.css";

// ?empty renders the empty states; default renders a realistic school-wide dataset.
const empty = new URLSearchParams(location.search).has("empty");
const months = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(2025, 11 + i, 1);
  return { month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, count: empty ? 0 : [2, 4, 3, 7, 12, 9, 5, 3, 6, 14, 18, 11][i] };
});
const statistics = empty
  ? { totalInnovations: 0, submitted: 0, waitingKhoa: 0, waitingTruong: 0, trackingOnly: 0, approved: 0, pending: 0, rejected: 0, stages: [], faculties: [], byStatus: [], newPerMonth: months }
  : {
    totalInnovations: 104, submitted: 94, waitingKhoa: 21, waitingTruong: 17, trackingOnly: 8, approved: 33, pending: 38, rejected: 15,
    stages: [
      { key: "khoa", label: "Chờ Khoa", count: 21, statuses: [] },
      { key: "truong", label: "Chờ Trường", count: 17, statuses: [] },
      { key: "recognized", label: "Đã công nhận", count: 33, statuses: [] },
      { key: "khoa-rejected", label: "Khoa từ chối", count: 10, statuses: [] },
      { key: "truong-rejected", label: "Trường từ chối", count: 5, statuses: [] },
    ],
    faculties: [
      { id: "cntt", name: "Khoa Công nghệ Thông tin", passed: 14, rejected: 3, pending: 6, provisional: true },
      { id: "ck", name: "Khoa Công nghệ Cơ khí", passed: 8, rejected: 4, pending: 5, provisional: false },
      { id: "qtkd", name: "Khoa Quản trị Kinh doanh", passed: 11, rejected: 2, pending: 3, provisional: false },
      { id: "dt", name: "Khoa Công nghệ Điện tử", passed: 6, rejected: 5, pending: 7, provisional: false },
      { id: "hh", name: "Khoa Công nghệ Hóa học", passed: 9, rejected: 1, pending: 2, provisional: false },
    ],
    byStatus: [], newPerMonth: months,
  };

setStoredToken("fixture-token");
apiClient.defaults.adapter = async config => {
  const url = config.url ?? "";
  let result: unknown = { content: [], totalElements: 0, totalPages: 0, hasNext: false };
  if (url.endsWith("/users/my-info")) result = { id: "admin", personalId: "admin", fullName: "Quản trị viên", roles: [{ name: "QUAN_TRI_VIEN_HE_THONG" }] };
  else if (url.includes("/statistics")) result = statistics;
  else if (url.includes("/departments")) result = [];
  return { data: { code: 1000, result }, status: 200, statusText: "OK", headers: {}, config };
};

createRoot(document.getElementById("root")!).render(<BrowserRouter><AuthProvider>
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <main className="min-h-screen bg-slate-50 p-6"><DashboardStatisticsPage /></main>
  </QueryClientProvider>
</AuthProvider></BrowserRouter>);
