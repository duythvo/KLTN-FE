import { useAuth } from "@/context/AuthContext";
import { Header } from "@/layouts/Header";
import { Sidebar } from "@/layouts/Sidebar";
import { cn } from "@/lib/utils";
import { rememberReturnPath } from "@/lib/sessionGuard";
import { Loader2 } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { PageSkeleton } from "@/components/common/PageSkeleton";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { canAccessPath, isInnovationPath, moduleHome } from "@/lib/routeAccess";
import { canUseInnovation } from "@/lib/roleUtils";

/**
 * DashboardLayout
 * - Route được bảo vệ: chuyển về /login nếu chưa đăng nhập
 * - Hiện spinner toàn màn hình trong lúc lấy thông tin người dùng lần đầu
 * - Sidebar (trắng, cao hết màn hình) + Header (xanh IUH) + Outlet (vùng nội dung xám)
 */
export function DashboardLayout() {
  const { user, isAuthenticated, isLoadingUser } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);
  const location = useLocation();

  const isVisualEditor = location.pathname.includes("/visual-editor");

  // <main> là khung cuộn chung của mọi trang: sang trang khác thì về đầu trang, không giữ vị trí cuộn của trang trước
  // (vd. mở mẫu từ cuối danh sách thì trình soạn hiện sẵn ở đáy, mà khung này lại ẩn thanh cuộn).
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [location.pathname]);

  // Tự thu gọn sidebar trái trên desktop khi vào trình soạn trực quan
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
    // link sâu (vd. mã QR biểu quyết) quay lại đây ngay sau khi đăng nhập
    const target = location.pathname + location.search;
    if (location.pathname === "/") return <Navigate to="/login" replace />;
    rememberReturnPath(target);
    return <Navigate to={`/login?next=${encodeURIComponent(target)}`} replace />;
  }

  // trang mà vai trò không vào được → về trang chủ
  const home = moduleHome();
  if (location.pathname !== home && !canAccessPath(user, location.pathname) && isInnovationPath(location.pathname)) {
    return <Navigate to={home} replace />;
  }

  // tài khoản không có vai trò của phân hệ Sáng kiến: chỉ còn trang tài khoản
  const noModule = !canUseInnovation(user) && !["/profile", "/change-password"].includes(location.pathname);

  return (
    // Lớp bọc ngoài phủ toàn bộ viewport — flex row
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
        <main
          ref={mainRef}
          className={cn(
            "flex-1 min-h-0",
            !isVisualEditor && "app-module",
            isVisualEditor
              ? "p-0 overflow-hidden flex flex-col"
              : "p-4 md:p-6 lg:p-8 overflow-y-auto no-scrollbar scroll-smooth",
          )}
        >
          {/* lazy pages load here: sidebar and header stay, only the content area shows a skeleton */}
          <Suspense fallback={<PageSkeleton />}>
            {noModule ? (
              <div
                role="status"
                className="mx-auto mt-10 max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-6 text-center"
              >
                <h2 className="text-lg font-semibold text-amber-900">Tài khoản chưa được cấp vai trò</h2>
                <p className="mt-2 text-sm text-amber-800">
                  Liên hệ quản trị viên để được cấp vai trò. Bạn vẫn có thể xem hồ sơ cá nhân và đổi mật khẩu.
                </p>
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
