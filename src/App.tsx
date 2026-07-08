import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AuthProvider } from "@/context/AuthContext";
import { DashboardLayout } from "@/layouts/DashboardLayout";

// ─── Lazy-loaded pages ────────────────────────────────────────────────────────
// Each page is code-split automatically — the bundle only loads what the user visits.

const LoginPage               = lazy(() => import("@/pages/LoginPage"));
const DashboardStatisticsPage = lazy(() => import("@/pages/DashboardStatisticsPage"));
const ProfilePage             = lazy(() => import("@/pages/ProfilePage"));
const ChangePasswordPage      = lazy(() => import("@/pages/ChangePasswordPage"));

// ─── Fallback spinner shown while a lazy chunk loads ─────────────────────────

function PageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <Loader2 className="h-8 w-8 animate-spin text-[#21409A]" />
    </div>
  );
}

// ─── App ─────────────────────────────────────────────────────────────────────

function App() {
  return (
    <BrowserRouter>
      {/*
        AuthProvider must be INSIDE BrowserRouter so it can call useNavigate().
        QueryClientProvider is in main.tsx (wraps everything including App).
      */}
      <AuthProvider>
        <Suspense fallback={<PageSpinner />}>
          <Routes>
            {/* ── Public routes ──────────────────────────────────────── */}
            <Route path="/login" element={<LoginPage />} />

            {/* ── Protected routes — DashboardLayout guards the outlet ── */}
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard"       element={<DashboardStatisticsPage />} />
              <Route path="/profile"         element={<ProfilePage />} />
              <Route path="/change-password" element={<ChangePasswordPage />} />

              {/* Placeholder routes — add feature pages here later */}
              <Route
                path="/my-initiatives"
                element={
                  <PlaceholderPage title="Sáng kiến của tôi" subtitle="Danh sách sáng kiến bạn đã tạo" />
                }
              />
              <Route
                path="/create"
                element={
                  <PlaceholderPage title="Tạo sáng kiến mới" subtitle="Điền thông tin để gửi sáng kiến mới" />
                }
              />
              <Route
                path="/users"
                element={
                  <PlaceholderPage title="Quản lý người dùng" subtitle="Danh sách và phân quyền người dùng" />
                }
              />
            </Route>

            {/* ── Default redirect ───────────────────────────────────── */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}

// ─── Temporary placeholder for routes not yet implemented ────────────────────

interface PlaceholderPageProps {
  title: string;
  subtitle: string;
}

function PlaceholderPage({ title, subtitle }: PlaceholderPageProps) {
  return (
    <main className="flex flex-1 flex-col gap-2 p-6">
      <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
      <p className="text-sm text-gray-500">{subtitle}</p>
      <div className="mt-6 flex items-center justify-center rounded-xl border-2 border-dashed border-gray-200 py-16 text-sm text-gray-400">
        Tính năng đang được phát triển…
      </div>
    </main>
  );
}

export default App;
