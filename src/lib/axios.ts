import axios, { type InternalAxiosRequestConfig } from "axios";

const TOKEN_KEY = "kltn_token";

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const getStoredToken = (): string | null =>
  localStorage.getItem(TOKEN_KEY);

export const setStoredToken = (token: string): void => {
  localStorage.setItem(TOKEN_KEY, token);
  scheduleTokenRefresh();
};

export const clearStoredToken = (): void => {
  localStorage.removeItem(TOKEN_KEY);
  window.clearTimeout(refreshTimer);
};

/** Expiry (ms since epoch) of a JWT, read from its payload; null when it is not a JWT. */
export function tokenExpiry(token: string | null): number | null {
  try {
    const payload = token?.split(".")[1];
    if (!payload) return null;
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(payload.length / 4) * 4, "=")));
    return typeof json.exp === "number" ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

// ─── Axios instance ───────────────────────────────────────────────────────────

export const apiClient = axios.create({
  // Docker: API_BASE_URL của container (public/config.js); dev / Vercel: VITE_API_BASE_URL trong .env
  baseURL: (window as { __APP_CONFIG__?: { apiBaseUrl?: string } }).__APP_CONFIG__?.apiBaseUrl
    || import.meta.env.VITE_API_BASE_URL || "http://localhost:8080",
  headers: { "Content-Type": "application/json" },
  timeout: 15_000,
});

// ─── Request interceptor — attach JWT ────────────────────────────────────────

apiClient.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // If request payload is FormData, remove Content-Type header so the browser sets multipart/form-data with boundary
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Token refresh ────────────────────────────────────────────────────────────
// The access token lives 1 h (jwt.valid-duration) but can be exchanged for a new one for 10 h after it was issued
// (jwt.refreshable-duration). A 401 first tries that exchange and replays the request once, so a long session (e.g.
// an hour spent in the template editor) is not thrown out to the login page, losing the unsaved work, on its next
// request. Concurrent 401s share one exchange: the server blacklists the old token as soon as it is refreshed.

let refreshing: Promise<string | null> | null = null;

export const refreshToken = (): Promise<string | null> => {
  const current = getStoredToken();
  if (!current) return Promise.resolve(null);
  refreshing ??= axios
    // plain axios: no expired Authorization header (the resource server would reject it) and no interceptor loop
    .post<{ result?: { token?: string } }>(`${apiClient.defaults.baseURL}/auth/refresh`, { token: current }, { timeout: 15_000 })
    .then((res) => {
      const token = res.data?.result?.token ?? null;
      if (token) setStoredToken(token);
      return token;
    })
    .catch(() => null)
    .finally(() => { refreshing = null; });
  return refreshing;
};

// ─── Proactive refresh ───────────────────────────────────────────────────────
// While a page is open the token is exchanged ~5 min before it expires, so the session never lapses in the middle
// of the work (the 401 → refresh path above stays as the fallback, e.g. after the computer slept).

const REFRESH_AHEAD_MS = 5 * 60_000;
let refreshTimer: number | undefined;

export function scheduleTokenRefresh(): void {
  if (typeof window === "undefined") return;
  window.clearTimeout(refreshTimer);
  const expiry = tokenExpiry(getStoredToken());
  if (!expiry) return;
  // a little jitter: several open tabs share one token, the first one to refresh wins, the others pick it up
  const wait = Math.max(expiry - REFRESH_AHEAD_MS - Date.now(), 0) + Math.random() * 15_000;
  refreshTimer = window.setTimeout(async () => {
    if (tokenExpiry(getStoredToken()) !== expiry) return scheduleTokenRefresh(); // another tab already refreshed
    if (await refreshToken()) return; // setStoredToken schedules the next one
    // refused or offline: try again in a minute while the token is still valid, else leave it to the 401 path
    if (expiry > Date.now()) refreshTimer = window.setTimeout(scheduleTokenRefresh, 60_000);
  }, Math.min(wait, 2 ** 31 - 1));
}

if (typeof window !== "undefined") {
  scheduleTokenRefresh();
  // another tab stored a new token / timers of a background tab were throttled
  window.addEventListener("storage", (e) => { if (e.key === TOKEN_KEY) scheduleTokenRefresh(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") scheduleTokenRefresh(); });
}

type RetriableConfig = InternalAxiosRequestConfig & { _authRetried?: boolean };

// ─── Response interceptor — handle 401 & propagate friendly error messages ────

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config as RetriableConfig | undefined;
    if (error.response?.status === 401 && config && !config._authRetried && !String(config.url ?? "").startsWith("/auth/")) {
      config._authRetried = true;
      // another request may already have refreshed the token while this one was in flight
      const sent = String(config.headers?.Authorization ?? "").replace(/^Bearer /, "");
      const stored = getStoredToken();
      const token = stored && stored !== sent ? stored : await refreshToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        return apiClient.request(config);
      }
    }
    if (error.response?.status === 401) {
      clearStoredToken();
      // Let the AuthContext / ProtectedRoute handle the redirect (after the open pages saved their drafts)
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
    }
    const backendMessage = error.response?.data?.message;
    if (backendMessage && typeof backendMessage === "string") {
      error.message = backendMessage;
    }
    return Promise.reject(error);
  }
);
