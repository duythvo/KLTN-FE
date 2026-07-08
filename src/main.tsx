import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import App from "./App.tsx";

// ─── React Query client ───────────────────────────────────────────────────────

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Don't retry on 4xx errors (auth / not-found) — only on network failures
      retry: (failureCount, error) => {
        if (
          error instanceof Error &&
          "response" in (error as { response?: { status: number } }) &&
          ((error as unknown as { response: { status: number } }).response?.status ?? 0) < 500
        ) {
          return false;
        }
        return failureCount < 2;
      },
      // Show stale data while re-fetching — avoids loading flashes
      staleTime: 30_000,
    },
  },
});

// ─── Root ─────────────────────────────────────────────────────────────────────

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>
);
