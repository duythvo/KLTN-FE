import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import App from "./App.tsx";

// ─── React Query client ──────────────────────────────────────────────────────────────────

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Không thử lại với lỗi 4xx (xác thực / không tìm thấy) — chỉ thử lại khi lỗi mạng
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
      // Hiện dữ liệu cũ trong lúc tải lại — tránh nháy màn hình tải
      staleTime: 30_000,
    },
  },
});

// Tab mở từ trước lần deploy mới: chunk cũ đã bị xoá → tải lại trang để lấy bản mới (tối đa 1 lần / phút, tránh vòng lặp).
window.addEventListener("vite:preloadError", (event) => {
  try {
    const last = Number(sessionStorage.getItem("chunk-reload-at") || 0);
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem("chunk-reload-at", String(Date.now()));
  } catch {
    // sessionStorage bị chặn: vẫn tải lại
  }
  event.preventDefault();
  window.location.reload();
});

// ─── Gốc ứng dụng ────────────────────────────────────────────────────────────────────────

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
