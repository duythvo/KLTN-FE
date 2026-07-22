import { useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Sidebar } from "@/layouts/Sidebar";
import { Header } from "@/layouts/Header";

/**
 * DashboardLayout
 * - Protected route: redirects to /login if not authenticated
 * - Shows a full-screen spinner while the initial user-info fetch is in-flight
 * - Sidebar (white, full-height) + Header (iuh-blue) + Outlet (gray content area)
 */
export function DashboardLayout() {
  const { isAuthenticated, isLoadingUser } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (isLoadingUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6FB]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-9 w-9 animate-spin text-[#21409A]" />
          <p className="text-sm text-gray-400">Đang tải…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    // Outer wrapper fills the full viewport — flex row
    <div className="flex h-screen overflow-hidden bg-[#F4F6FB]">

      {/* ── Fixed-height sidebar (white) ──────────────────────────────── */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* ── Right column: header + scrollable content ─────────────────── */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">

        {/* Sticky iuh-blue header */}
        <Header
          onMenuToggle={() => setSidebarOpen((o) => !o)}
          isSidebarOpen={sidebarOpen}
        />

        {/* Scrollable page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
