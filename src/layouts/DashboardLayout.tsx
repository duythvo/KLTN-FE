import { useAuth } from "@/context/AuthContext";
import { Header } from "@/layouts/Header";
import { Sidebar } from "@/layouts/Sidebar";
import { cn } from "@/lib/utils";
import { rememberReturnPath } from "@/lib/sessionGuard";
import { Loader2 } from "lucide-react";
import { Suspense,useEffect,useState } from "react";
import { PageSkeleton } from "@/components/common/PageSkeleton";
import { Navigate,Outlet,useLocation } from "react-router-dom";
import { canAccessPath, isEvaluationPath, isInnovationPath, moduleHome } from "@/lib/routeAccess";
import { canUseEvaluation, canUseInnovation } from "@/lib/roleUtils";

/**
 * DashboardLayout
 * - Protected route: redirects to /login if not authenticated
 * - Shows a full-screen spinner while the initial user-info fetch is in-flight
 * - Sidebar (white, full-height) + Header (iuh-blue) + Outlet (gray content area)
 */
export function DashboardLayout() {
  const { user, isAuthenticated, isLoadingUser } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);
  const location = useLocation();

  const isVisualEditor = location.pathname.includes("/visual-editor");

  // Automatically collapse left desktop sidebar when navigating into visual editor
  useEffect(() => {
    if (isVisualEditor) {
      setIsDesktopCollapsed(true);
    }
  }, [isVisualEditor]);

  if (isLoadingUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6FB]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-9 w-9 animate-spin text-[#21409A]" />
          <p className="text-sm text-slate-400">Đang tải…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // deep links (e.g. the voting QR) return here right after login
    const target = location.pathname + location.search;
    if (location.pathname === "/") return <Navigate to="/login" replace />;
    rememberReturnPath(target);
    return <Navigate to={`/login?next=${encodeURIComponent(target)}`} replace />;
  }

  // trang của phân hệ mà vai trò không vào được (vd QLKH mở /evaluation/...) → về trang chủ phân hệ của mình
  const home = moduleHome(user);
  if (location.pathname !== home && !canAccessPath(user, location.pathname)
      && (isEvaluationPath(location.pathname) || isInnovationPath(location.pathname))) {
    return <Navigate to={home} replace />;
  }

  // vai trò chỉ thuộc phân hệ Đánh giá (vd TC-HC) khi phân hệ này tạm ngưng: chỉ còn trang tài khoản
  const noModule = !canUseInnovation(user) && !canUseEvaluation(user)
    && !["/profile", "/change-password"].includes(location.pathname);

  return (
    // Outer wrapper fills the full viewport — flex row
    <div className="flex h-screen overflow-hidden bg-slate-50">

      {/* ── Fixed-height sidebar (white) with desktop collapse support ──── */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isDesktopCollapsed={isDesktopCollapsed}
        onToggleDesktop={() => setIsDesktopCollapsed((prev) => !prev)}
      />

      {/* ── Right column: header + scrollable content ─────────────────── */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">

        {/* Sticky iuh-blue header */}
        <Header
          onMenuToggle={() => setSidebarOpen((o) => !o)}
          isSidebarOpen={sidebarOpen}
          isDesktopCollapsed={isDesktopCollapsed}
          onToggleDesktop={() => setIsDesktopCollapsed((prev) => !prev)}
        />

        {/* Scrollable page content - smooth scroll without native scrollbar jitter */}
        <main className={cn(
          "flex-1 min-h-0",
          !isVisualEditor && "app-module",
          isVisualEditor ? "p-0 overflow-hidden flex flex-col" : "p-4 md:p-6 lg:p-8 overflow-y-auto no-scrollbar scroll-smooth"
        )}>
          {/* lazy pages load here: sidebar and header stay, only the content area shows a skeleton */}
          <Suspense fallback={<PageSkeleton />}>
            {noModule ? (
              <div role="status" className="mx-auto mt-10 max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
                <h2 className="text-lg font-semibold text-amber-900">Phân hệ Đánh giá &amp; Thi đua đã ngưng sử dụng</h2>
                <p className="mt-2 text-sm text-amber-800">Tài khoản của bạn hiện không có chức năng nào khác. Bạn vẫn có thể xem hồ sơ cá nhân và đổi mật khẩu.</p>
              </div>
            ) : (
              <Outlet context={{ isDesktopCollapsed, setIsDesktopCollapsed }} />
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
