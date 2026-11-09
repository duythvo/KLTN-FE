import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import TemplateV3WorkspacePage from "../../src/pages/TemplateV3WorkspacePage";
import TemplateDocxEditorPage from "../../src/pages/TemplateDocxEditorPage";
import TemplateFormPage from "../../src/pages/TemplateFormPage";
import "../../src/index.css";
import { apiClient } from "../../src/lib/axios";
apiClient.defaults.baseURL = window.location.origin + "/test-api";
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <BrowserRouter>
      <Toaster />
      <Routes>
        <Route path="/templates-v3" element={<TemplateV3WorkspacePage />} />
        <Route path="/templates-v3/new" element={<TemplateDocxEditorPage />} />
        <Route path="/templates-v3/:id" element={<TemplateDocxEditorPage />} />
        <Route path="/templates-v3/:id/fill" element={<TemplateFormPage />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
