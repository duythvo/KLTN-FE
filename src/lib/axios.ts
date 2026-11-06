import axios from "axios";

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

// ─── Response interceptor — handle 401 & propagate friendly error messages ────

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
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
