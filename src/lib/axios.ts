import axios, { type InternalAxiosRequestConfig } from "axios";
import { API_BASE_URL } from "./api-config";

const TOKEN_KEY = "kltn_token";

// ─── Hàm hỗ trợ ──────────────────────────────────────────────────────────────────────────

/** Token đang lưu. */
export const getStoredToken = (): string | null => localStorage.getItem(TOKEN_KEY);

/** Lưu token và lên lịch làm mới. */
export const setStoredToken = (token: string): void => {
  localStorage.setItem(TOKEN_KEY, token);
  scheduleTokenRefresh();
};

/** Xóa token và hủy lịch làm mới. */
export const clearStoredToken = (): void => {
  localStorage.removeItem(TOKEN_KEY);
  window.clearTimeout(refreshTimer);
};

/** Thời điểm hết hạn (ms từ epoch) của JWT, đọc từ payload; null nếu không phải JWT. */
export function tokenExpiry(token: string | null): number | null {
  try {
    const payload = token?.split(".")[1];
    if (!payload) return null;
    const json = JSON.parse(
      atob(
        payload
          .replace(/-/g, "+")
          .replace(/_/g, "/")
          .padEnd(Math.ceil(payload.length / 4) * 4, "="),
      ),
    );
    return typeof json.exp === "number" ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

// ─── Axios instance ──────────────────────────────────────────────────────────────────────

/** Axios client dùng chung (gắn JWT, tự làm mới token). */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 15_000,
});

// ─── Interceptor request — gắn JWT ─────────────────────────────────────────────────

apiClient.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Payload là FormData thì bỏ header Content-Type để trình duyệt tự đặt multipart/form-data kèm boundary
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// ─── Làm mới token ─────────────────────────────────────────────────────────────────
// Access token sống 1 giờ (jwt.valid-duration) nhưng đổi được lấy token mới trong 10 giờ kể từ lúc cấp
// (jwt.refreshable-duration). Gặp 401 thì thử đổi trước rồi gửi lại request một lần, để phiên dài (vd. một giờ
// trong trình soạn biểu mẫu) không bị đẩy ra trang đăng nhập và mất phần chưa lưu ở request kế tiếp. Các 401
// đồng thời dùng chung một lần đổi: server thu hồi token cũ ngay khi làm mới.

let refreshing: Promise<string | null> | null = null;

/** Đổi token hiện tại lấy token mới (các lần gọi đồng thời dùng chung một lần đổi); null nếu thất bại. */
export const refreshToken = (): Promise<string | null> => {
  const current = getStoredToken();
  if (!current) return Promise.resolve(null);
  refreshing ??= axios
    // axios thuần: không gửi header Authorization đã hết hạn (resource server sẽ từ chối) và không lặp interceptor
    .post<{ result?: { token?: string } }>(
      `${apiClient.defaults.baseURL}/auth/refresh`,
      { token: current },
      { timeout: 15_000 },
    )
    .then((res) => {
      const token = res.data?.result?.token ?? null;
      if (token) setStoredToken(token);
      return token;
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

// ─── Làm mới chủ động ──────────────────────────────────────────────────────────────
// Khi trang đang mở, token được đổi ~5 phút trước khi hết hạn, nên phiên không bao giờ hết giữa chừng lúc đang
// làm (đường 401 → làm mới ở trên vẫn là dự phòng, vd. sau khi máy ngủ).

const REFRESH_AHEAD_MS = 5 * 60_000;
let refreshTimer: number | undefined;

/** Lên lịch làm mới token ~5 phút trước khi hết hạn. */
export function scheduleTokenRefresh(): void {
  if (typeof window === "undefined") return;
  window.clearTimeout(refreshTimer);
  const expiry = tokenExpiry(getStoredToken());
  if (!expiry) return;
  // lệch thời gian một chút: nhiều tab mở dùng chung một token, tab làm mới trước thắng, các tab khác lấy lại
  const wait = Math.max(expiry - REFRESH_AHEAD_MS - Date.now(), 0) + Math.random() * 15_000;
  refreshTimer = window.setTimeout(
    async () => {
      if (tokenExpiry(getStoredToken()) !== expiry) return scheduleTokenRefresh(); // tab khác đã làm mới
      if (await refreshToken()) return; // setStoredToken tự lên lịch lần kế
      // bị từ chối hoặc mất mạng: thử lại sau một phút khi token còn hiệu lực, không thì để đường 401 xử lý
      if (expiry > Date.now()) refreshTimer = window.setTimeout(scheduleTokenRefresh, 60_000);
    },
    Math.min(wait, 2 ** 31 - 1),
  );
}

if (typeof window !== "undefined") {
  scheduleTokenRefresh();
  // tab khác đã lưu token mới / bộ hẹn giờ của tab nền bị trình duyệt làm chậm
  window.addEventListener("storage", (e) => {
    if (e.key === TOKEN_KEY) scheduleTokenRefresh();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") scheduleTokenRefresh();
  });
}

type RetriableConfig = InternalAxiosRequestConfig & { _authRetried?: boolean };

// ─── Interceptor response — xử lý 401 & chuyển thông báo lỗi dễ hiểu ──────────────

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config as RetriableConfig | undefined;
    if (
      error.response?.status === 401 &&
      config &&
      !config._authRetried &&
      !String(config.url ?? "").startsWith("/auth/")
    ) {
      config._authRetried = true;
      // request khác có thể đã làm mới token trong lúc request này đang chạy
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
      // Để AuthContext / ProtectedRoute chuyển trang (sau khi các trang đang mở đã lưu bản nháp)
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
    }
    const backendMessage = error.response?.data?.message;
    if (backendMessage && typeof backendMessage === "string") {
      error.message = backendMessage;
    }
    return Promise.reject(error);
  },
);
