/* eslint-disable react-refresh/only-export-components -- test entry point, not a module */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { RoundTemplatesTab } from "../../src/features/innovationRounds/components/RoundTemplatesTab";
import TemplateDocxEditorPage from "../../src/pages/TemplateDocxEditorPage";
import TemplateEditorPage from "../../src/pages/TemplateEditorPage";
import "../../src/index.css";
import { apiClient } from "../../src/lib/axios";
apiClient.defaults.baseURL = window.location.origin + "/test-api";

/** The "Cấu hình biểu mẫu" tab of the innovation rounds page (?round=<id> selects a round). */
function RoundsTemplatesTab() {
  const [round, setRound] = useState<string | undefined>(new URLSearchParams(location.search).get("round") ?? undefined);
  return <RoundTemplatesTab selectedRoundId={round} onSelectRoundId={setRound} />;
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <BrowserRouter>
      <Toaster />
      <Routes>
        <Route path="/innovation-rounds" element={<RoundsTemplatesTab />} />
        <Route path="/templates/new" element={<TemplateDocxEditorPage />} />
        <Route path="/templates/:id/visual-editor" element={<TemplateEditorPage />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
