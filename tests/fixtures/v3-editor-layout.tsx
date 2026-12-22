// Trình soạn v3 trong khung cuộn giống DashboardLayout: cả trang cuộn trong <main overflow-y-auto>, không phải body.
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import TemplateDocxEditorPage from "../../src/pages/TemplateDocxEditorPage";
import "../../src/index.css";
import { apiClient } from "../../src/lib/axios";
apiClient.defaults.baseURL = window.location.origin + "/test-api";
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <BrowserRouter>
      <Toaster />
      <div className="flex h-screen overflow-hidden bg-slate-50">
        <aside className="w-16 shrink-0 bg-white" />
        <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
          <header className="h-14 shrink-0 bg-[#21409A]" />
          <main className="flex-1 min-h-0 app-module p-4 md:p-6 lg:p-8 overflow-y-auto no-scrollbar scroll-smooth" data-app-main>
            <Routes>
              <Route path="/tests/fixtures/v3-editor-layout.html" element={<TemplateDocxEditorPage />} />
            </Routes>
            {/* như banner bản nháp + "Lịch sử phiên bản" của trang thật: <main> cuộn được cả khi tài liệu vừa khung */}
            <div className="mt-3 h-80 rounded-xl border border-dashed border-slate-300" data-filler />
          </main>
        </div>
      </div>
    </BrowserRouter>
  </QueryClientProvider>,
);
