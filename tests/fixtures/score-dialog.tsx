// Khoa score sheet with the structured evaluation; used by score-dialog.browser.mjs (in-memory API, no backend).
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { apiClient, setStoredToken } from "../../src/lib/axios";
import { ScoreDialog } from "../../src/features/councils/components/ScoreDialog";
import "../../src/index.css";

const posted: unknown[] = [];
Object.assign(window, { scorePosts: posted });
const context = {
  passingScore: 70, canScore: true, blockedReason: null, ownScore: null,
  criteria: [
    { id: "c1", name: "Tính mới của giải pháp", maxScore: 40, scoringMode: "SUM", subCriteria: [] },
    { id: "c2", name: "Hiệu quả áp dụng", maxScore: 40, scoringMode: "SUM", subCriteria: [
      { id: "c2a", name: "Hiệu quả kinh tế", maxScore: 20 }, { id: "c2b", name: "Hiệu quả xã hội", maxScore: 20 }] },
    { id: "c3", name: "Khả năng nhân rộng", maxScore: 20, scoringMode: "LEVEL", subCriteria: [
      { id: "l1", name: "Áp dụng trong Khoa", maxScore: 10 }, { id: "l2", name: "Áp dụng toàn trường", maxScore: 20 }] },
  ],
};
setStoredToken("fixture-token");
apiClient.defaults.adapter = async config => {
  let result: unknown = context;
  if (config.method === "post") { posted.push(JSON.parse(config.data)); result = { id: "s1" }; }
  return { data: { code: 1000, result }, status: 200, statusText: "OK", headers: {}, config };
};
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <Toaster />
    <ScoreDialog open onOpenChange={() => {}} councilId="council" innovationId="idea" innovationName="Hệ thống quản lý sáng kiến trực tuyến" reviewCouncilLevel="KHOA" />
  </QueryClientProvider>);
