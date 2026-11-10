import axios, { type InternalAxiosRequestConfig } from "axios";

const TOKEN_KEY = "kltn_token";

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const getStoredToken = (): string | null =>
  localStorage.getItem(TOKEN_KEY);

export const setStoredToken = (token: string): void =>
  localStorage.setItem(TOKEN_KEY, token);

export const clearStoredToken = (): void =>
  localStorage.removeItem(TOKEN_KEY);

// ─── Axios instance ───────────────────────────────────────────────────────────

export const apiClient = axios.create({
  // Reads from .env file — set VITE_API_BASE_URL for each environment
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080",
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

const refreshToken = (): Promise<string | null> => {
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
      // Let the AuthContext / ProtectedRoute handle the redirect
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
    }
    const backendMessage = error.response?.data?.message;
    if (backendMessage && typeof backendMessage === "string") {
      error.message = backendMessage;
    }
    return Promise.reject(error);
  }
);
