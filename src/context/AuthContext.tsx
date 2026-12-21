import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient, getStoredToken, setStoredToken, clearStoredToken } from "@/lib/axios";
import { withImpliedRoles } from "@/lib/roleUtils";
import { clearReturnPath, rememberReturnPath, returnPath, runBeforeSignOut } from "@/lib/sessionGuard";
import type { AuthenticationRequest, AuthenticationResponse } from "@/services/auth.types";
import type { UserResponse } from "@/services/user.types";
import type { ApiResponse } from "@/services/auth.types";

// ─── Kiểu dữ liệu ────────────────────────────────────────────────────────────────────────

interface AuthContextValue {
  user: UserResponse | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoadingUser: boolean;
  login: (credentials: AuthenticationRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

// ─── Context ─────────────────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

// ─── Provider ────────────────────────────────────────────────────────────────────────────

/** Provider đăng nhập: giữ người dùng hiện tại, đăng nhập / đăng xuất, xử lý phiên hết hạn. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  // dữ liệu đã tải là của tài khoản cũ (vd. "đã bỏ phiếu"): xoá khi đổi tài khoản, kẻo người sau thấy dữ liệu người trước
  const queryClient = useQueryClient();
  // BrowserRouter tạo hàm navigate mới mỗi lần đổi route; ref giữ cho logout và giá trị context ổn định.
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);
  const location = useLocation();
  const [token, setToken] = useState<string | null>(getStoredToken);
  const [user, setUser] = useState<UserResponse | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState<boolean>(!!getStoredToken());

  // Lấy thông tin người dùng hiện tại
  const refreshUser = useCallback(async () => {
    try {
      setIsLoadingUser(true);
      const { data } = await apiClient.get<ApiResponse<UserResponse>>("/users/my-info");
      setUser(withImpliedRoles(data.result));
    } catch {
      setUser(null);
      setToken(null);
      clearStoredToken();
    } finally {
      setIsLoadingUser(false);
    }
  }, []);

  // Khi mount: nếu đã lưu token thì kiểm tra bằng cách lấy thông tin người dùng
  useEffect(() => {
    if (getStoredToken()) {
      refreshUser();
    } else {
      setIsLoadingUser(false);
    }
  }, [refreshUser]);

  // Nghe sự kiện 401 do interceptor Axios phát (token hết hạn và không làm mới được):
  // các trang đang mở lưu phần chưa lưu trước, và trang đăng nhập sẽ quay lại đúng trang này
  useEffect(() => {
    let signingOut = false;
    const handle = async () => {
      if (signingOut) return;
      signingOut = true;
      rememberReturnPath(window.location.pathname + window.location.search);
      await runBeforeSignOut();
      signingOut = false;
      setToken(null);
      setUser(null);
      navigateRef.current("/login", { replace: true });
    };
    const listener = () => void handle();
    window.addEventListener("auth:unauthorized", listener);
    return () => window.removeEventListener("auth:unauthorized", listener);
  }, []);

  // đã quay lại trang của phiên vừa hết hạn: xong
  useEffect(() => {
    if (token && user && returnPath() === location.pathname + location.search) clearReturnPath();
  }, [location.pathname, location.search, token, user]);

  const login = useCallback(
    async (credentials: AuthenticationRequest) => {
      const { data } = await apiClient.post<ApiResponse<AuthenticationResponse>>("/auth/token", credentials);
      const { token: newToken, user: userInfo } = data.result;
      queryClient.clear();
      setStoredToken(newToken);
      setToken(newToken);

      // Đi tắt: nếu /auth/token trả kèm thông tin người dùng thì không gọi thêm một lượt
      if (userInfo) {
        setUser(withImpliedRoles(userInfo));
      } else {
        const { data: meData } = await apiClient.get<ApiResponse<UserResponse>>("/users/my-info");
        setUser(withImpliedRoles(meData.result));
      }
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    const currentToken = getStoredToken();
    if (currentToken) {
      try {
        await apiClient.post("/auth/logout", { token: currentToken });
      } catch {
        // Nuốt lỗi — luôn xóa trạng thái local dù thế nào
      }
    }
    clearStoredToken();
    clearReturnPath();
    queryClient.clear();
    setToken(null);
    setUser(null);
    navigateRef.current("/login", { replace: true });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: !!token && !!user,
      isLoadingUser,
      login,
      logout,
      refreshUser,
    }),
    [user, token, isLoadingUser, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ─── Hook ────────────────────────────────────────────────────────────────────────────────

/** Context đăng nhập nếu có (bản xem trước độc lập và test render không có provider). */
export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

/** Context đăng nhập; báo lỗi nếu dùng ngoài <AuthProvider>. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
