/* eslint-disable react-refresh/only-export-components -- test entry point, not a module */
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, useParams } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import CreateInnovationPage from "../../src/pages/CreateInnovationPage";
import { InnovationDocuments } from "../../src/features/innovations/components/InnovationDocuments";
import "../../src/index.css";
import { apiClient } from "../../src/lib/axios";
apiClient.defaults.baseURL = window.location.origin + "/test-api";

function Detail() {
  const { id = "" } = useParams();
  return <InnovationDocuments innovationId={id} editable />;
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <BrowserRouter>
      <Toaster />
      <Routes>
        <Route path="/innovations/create" element={<CreateInnovationPage />} />
        <Route path="/innovations/:id" element={<Detail />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
