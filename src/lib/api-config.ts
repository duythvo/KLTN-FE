/**
 * Centralized API configuration with multi-environment support.
 *
 * Priority (in order):
 * 1. VITE_API_BASE_URL (Cloudflare build: https://api.rushcord.click)
 * 2. window.__APP_CONFIG__.apiBaseUrl (Docker runtime: injected by nginx)
 * 3. '/api' (default: same domain via reverse proxy or dev proxy)
 */

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window !== 'undefined' && (window as any).__APP_CONFIG__?.apiBaseUrl) ||
  '/api';

/**
 * WebSocket/SSE base URL (auto-convert https↔wss, http↔ws)
 */
export const API_WS_URL: string = (() => {
  if (import.meta.env.VITE_API_BASE_URL) {
    // Cloudflare: convert https:// → wss://, http:// → ws://
    const base = import.meta.env.VITE_API_BASE_URL;
    return base.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
  }

  if (typeof window !== 'undefined' && (window as any).__APP_CONFIG__?.apiBaseUrl) {
    const base = (window as any).__APP_CONFIG__.apiBaseUrl;
    return base.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
  }

  // Default: derive from current page protocol + domain
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}`;
  }

  return 'ws://localhost';
})();
