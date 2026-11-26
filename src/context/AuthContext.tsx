import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient, getStoredToken, setStoredToken, clearStoredToken } from "@/lib/axios";
import { withImpliedRoles } from "@/lib/roleUtils";
import { clearReturnPath, rememberReturnPath, returnPath, runBeforeSignOut } from "@/lib/sessionGuard";
import type { AuthenticationRequest, AuthenticationResponse } from "@/services/auth.types";
import type { UserResponse } from "@/services/user.types";
import type { ApiResponse } from "@/services/auth.types";

// ─── Types ────────────────────────────────────────────────────────────────────

interface AuthContextValue {
  user: UserResponse | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoadingUser: boolean;
  login: (credentials: AuthenticationRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  // dữ liệu đã tải là của tài khoản cũ (vd. "đã bỏ phiếu"): xoá khi đổi tài khoản, kẻo người sau thấy dữ liệu người trước
  const queryClient = useQueryClient();
  // BrowserRouter gives a new navigate on every route change; a ref keeps logout and the context value stable.
  const navigateRef = useRef(navigate);
  useEffect(() => { navigateRef.current = navigate; }, [navigate]);
  const location = useLocation();
  const [token, setToken] = useState<string | null>(getStoredToken);
  const [user, setUser] = useState<UserResponse | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState<boolean>(!!getStoredToken());

  // Fetch current user info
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

  // On mount: if a token is stored, validate it by fetching user info
  useEffect(() => {
    if (getStoredToken()) {
      refreshUser();
    } else {
      setIsLoadingUser(false);
    }
  }, [refreshUser]);

  // Listen for 401 events fired by the Axios interceptor (the token expired and could not be refreshed):
  // open pages save their unsaved work first, and the login page will come back to this page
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

  // back on the page the expired session was on: done
  useEffect(() => {
    if (token && user && returnPath() === location.pathname + location.search) clearReturnPath();
  }, [location.pathname, location.search, token, user]);

  const login = useCallback(
    async (credentials: AuthenticationRequest) => {
      const { data } = await apiClient.post<ApiResponse<AuthenticationResponse>>(
        "/auth/token",
        credentials
      );
      const { token: newToken, user: userInfo } = data.result;
      queryClient.clear();
      setStoredToken(newToken);
      setToken(newToken);

      // Fast-path: If user info was returned directly by /auth/token, avoid redundant round-trip
      if (userInfo) {
        setUser(withImpliedRoles(userInfo));
      } else {
        const { data: meData } = await apiClient.get<ApiResponse<UserResponse>>("/users/my-info");
        setUser(withImpliedRoles(meData.result));
      }
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    const currentToken = getStoredToken();
    if (currentToken) {
      try {
        await apiClient.post("/auth/logout", { token: currentToken });
      } catch {
        // Swallow errors — we always clear local state regardless
      }
    }
    clearStoredToken();
    clearReturnPath();
    queryClient.clear();
    setToken(null);
    setUser(null);
    navigateRef.current("/login", { replace: true });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    token,
    isAuthenticated: !!token && !!user,
    isLoadingUser,
    login,
    logout,
    refreshUser,
  }), [user, token, isLoadingUser, login, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/** The signed-in context when there is one (standalone previews and tests render without a provider). */
export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
