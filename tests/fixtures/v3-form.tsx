import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import TemplateFormPage from "../../src/pages/TemplateFormPage";
import { AuthProvider } from "../../src/context/AuthContext";
import "../../src/index.css";
import { apiClient } from "../../src/lib/axios";
apiClient.defaults.baseURL = window.location.origin + "/test-api";
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <BrowserRouter>
      <Routes>
        <Route path="/templates/:id/test-form" element={<AuthProvider><TemplateFormPage /></AuthProvider>} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
