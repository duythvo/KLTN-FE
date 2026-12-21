/**
 * Cấu hình API tập trung, hỗ trợ nhiều môi trường.
 *
 * Thứ tự ưu tiên:
 * 1. VITE_API_BASE_URL (build Cloudflare: https://api.rushcord.click)
 * 2. window.__APP_CONFIG__.apiBaseUrl (chạy Docker: nginx chèn vào)
 * 3. '/api' (mặc định: cùng domain qua reverse proxy hoặc proxy lúc dev)
 */

/** URL gốc của API (xem thứ tự ưu tiên ở trên). */
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window !== "undefined" && (window as any).__APP_CONFIG__?.apiBaseUrl) ||
  "/api";

/**
 * URL gốc cho WebSocket/SSE (tự đổi https↔wss, http↔ws)
 */
export const API_WS_URL: string = (() => {
  if (import.meta.env.VITE_API_BASE_URL) {
    // Cloudflare: đổi https:// → wss://, http:// → ws://
    const base = import.meta.env.VITE_API_BASE_URL;
    return base.replace(/^https:/, "wss:").replace(/^http:/, "ws:");
  }

  if (typeof window !== "undefined" && (window as any).__APP_CONFIG__?.apiBaseUrl) {
    const base = (window as any).__APP_CONFIG__.apiBaseUrl;
    return base.replace(/^https:/, "wss:").replace(/^http:/, "ws:");
  }

  // Mặc định: suy ra từ giao thức + domain của trang hiện tại
  if (typeof window !== "undefined") {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${window.location.host}`;
  }

  return "ws://localhost";
})();
