import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AuthProvider } from "@/context/AuthContext";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { Toaster } from "@/components/ui/sonner";

// ─── Lazy-loaded pages ────────────────────────────────────────────────────────
// Each page is code-split automatically — the bundle only loads what the user visits.

const LoginPage               = lazy(() => import("@/pages/LoginPage"));
const DashboardStatisticsPage = lazy(() => import("@/pages/DashboardStatisticsPage"));
const ProfilePage             = lazy(() => import("@/pages/ProfilePage"));
const ChangePasswordPage      = lazy(() => import("@/pages/ChangePasswordPage"));

// ─── New feature pages ────────────────────────────────────────────────────────

const MyInnovationsPage       = lazy(() => import("@/pages/MyInnovationsPage"));
const CreateInnovationPage    = lazy(() => import("@/pages/CreateInnovationPage"));
const InnovationDetailPage    = lazy(() => import("@/pages/InnovationDetailPage"));
const CouncilsPage            = lazy(() => import("@/pages/CouncilsPage"));
const CreateCouncilPage       = lazy(() => import("@/pages/CreateCouncilPage"));
const CouncilDetailPage       = lazy(() => import("@/pages/CouncilDetailPage"));
const InnovationRoundsPage    = lazy(() => import("@/pages/InnovationRoundsPage"));
const TemplateFieldEditor     = lazy(() => import("@/pages/TemplateEditorPage"));
const TemplateScanPage        = lazy(() => import("@/pages/TemplateScanPage"));
const TemplateUpgradePage     = lazy(() => import("@/pages/TemplateUpgradePage"));
const TemplateTestFormPage    = lazy(() => import("@/pages/TemplateFormPage"));
const UsersPage               = lazy(() => import("@/pages/UsersPage"));
const DepartmentManagementPage = lazy(() => import("@/pages/DepartmentManagementPage"));
const SystemBackupPage        = lazy(() => import("@/pages/SystemBackupPage"));

// Role-specific feature pages
const FacultyInnovationsPage   = lazy(() => import("@/pages/FacultyInnovationsPage"));
const AllInnovationsPage       = lazy(() => import("@/pages/AllInnovationsPage"));
const FacultyCouncilsPage      = lazy(() => import("@/pages/FacultyCouncilsPage"));
const UniversityCouncilsPage   = lazy(() => import("@/pages/UniversityCouncilsPage"));
const CouncilScoringPage       = lazy(() => import("@/pages/CouncilScoringPage"));
const CouncilEvaluationsPage   = lazy(() => import("@/pages/CouncilEvaluationsPage"));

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
              {/* Core */}
              <Route path="/dashboard"       element={<DashboardStatisticsPage />} />
              <Route path="/profile"         element={<ProfilePage />} />
              <Route path="/change-password" element={<ChangePasswordPage />} />

              {/* Innovations */}
              <Route path="/innovations"        element={<MyInnovationsPage />} />
              <Route path="/innovations/create" element={<CreateInnovationPage />} />
              <Route path="/innovations/:id"    element={<InnovationDetailPage />} />

              {/* Legacy redirect from old route */}
              <Route path="/my-initiatives" element={<Navigate to="/innovations" replace />} />
              <Route path="/create"         element={<Navigate to="/innovations/create" replace />} />

              {/* Council Member Specific */}
              <Route path="/council/scoring" element={<CouncilScoringPage />} />
              <Route path="/council/evaluations" element={<CouncilEvaluationsPage />} />

              {/* Faculty Admin Specific */}
              <Route path="/faculty/innovations" element={<FacultyInnovationsPage />} />
              <Route path="/faculty/councils" element={<FacultyCouncilsPage />} />

              {/* University Admin Specific */}
              <Route path="/admin/innovations" element={<AllInnovationsPage />} />
              <Route path="/university/councils" element={<UniversityCouncilsPage />} />

              {/* Councils (General / Legacy) */}
              <Route path="/councils" element={<CouncilsPage />} />
              <Route path="/councils/create" element={<CreateCouncilPage />} />
              <Route path="/councils/:id" element={<CouncilDetailPage />} />

              {/* Innovation Rounds & Templates */}
              <Route path="/innovation-rounds" element={<InnovationRoundsPage />} />
              <Route path="/innovation-rounds/:subpage" element={<InnovationRoundsPage />} />
              <Route path="/templates" element={<Navigate to="/innovation-rounds?tab=templates" replace />} />
              <Route path="/templates/:id/visual-editor" element={<TemplateFieldEditor />} />
              <Route path="/templates/new" element={<TemplateScanPage />} />
              <Route path="/templates/:id/upgrade" element={<TemplateUpgradePage />} />
              <Route path="/templates/:id/test-form" element={<TemplateTestFormPage />} />
              <Route path="/templates/:id/form" element={<TemplateTestFormPage />} />
              <Route path="/documents/generate" element={<Navigate to="/innovation-rounds?tab=templates" replace />} />

              {/* Users & System Admin */}
              <Route path="/users" element={<UsersPage />} />
              <Route path="/departments" element={<DepartmentManagementPage />} />
              <Route path="/system-backup" element={<SystemBackupPage />} />
            </Route>

            {/* ── Default redirect ───────────────────────────────────── */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
        <Toaster position="top-center" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
