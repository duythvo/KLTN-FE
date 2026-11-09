import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import TemplateDocxEditorPage from "../../src/pages/TemplateDocxEditorPage";
import TemplateEditorPage from "../../src/pages/TemplateEditorPage";
import "../../src/index.css";
import { apiClient } from "../../src/lib/axios";
apiClient.defaults.baseURL = window.location.origin + "/test-api";
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <BrowserRouter>
      <Toaster />
      <Routes>
        <Route path="/tests/fixtures/v3-editor.html" element={<TemplateDocxEditorPage />} />
        <Route path="/templates/:id/visual-editor" element={<TemplateEditorPage />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
