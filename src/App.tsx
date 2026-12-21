import { ROUTE_ROLES } from "@/lib/routeAccess";
import { RoleRoute } from "@/components/auth/RoleRoute";
import { HomeRedirect } from "@/components/auth/HomeRedirect";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { Loader2 } from "lucide-react";
import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";

// ─── Trang tải lười (lazy) ───────────────────────────────────────────────────────
// Mỗi trang được tách bundle tự động — trình duyệt chỉ tải trang người dùng mở.

/** Link cũ "Thành lập hội đồng" → trang chia nhiều hội đồng (giữ level/roundId/departmentId). */
function RedirectToPlan() {
  const { search } = useLocation();
  return <Navigate to={`/councils/plan${search}`} replace />;
}

const LoginPage = lazy(() => import("@/pages/LoginPage"));
const FormAttachmentPage = lazy(() => import("@/pages/FormAttachmentPage"));
const DashboardStatisticsPage = lazy(() => import("@/pages/DashboardStatisticsPage"));
const ProfilePage = lazy(() => import("@/pages/ProfilePage"));
const ChangePasswordPage = lazy(() => import("@/pages/ChangePasswordPage"));

// ─── Trang tính năng mới ─────────────────────────────────────────────────────────

const MyInnovationsPage = lazy(() => import("@/pages/MyInnovationsPage"));
const CreateInnovationPage = lazy(() => import("@/pages/CreateInnovationPage"));
const InnovationDetailPage = lazy(() => import("@/pages/InnovationDetailPage"));
const CouncilsPage = lazy(() => import("@/pages/CouncilsPage"));
const CouncilDetailPage = lazy(() => import("@/pages/CouncilDetailPage"));
const CouncilPlanPage = lazy(() => import("@/pages/CouncilPlanPage"));
const CouncilScoreSheetsPage = lazy(() => import("@/pages/CouncilScoreSheetsPage"));
const ScoringRuleSetsPage = lazy(() => import("@/pages/ScoringRuleSetsPage"));
const RecognitionDecisionsPage = lazy(() => import("@/pages/RecognitionDecisionsPage"));
const InnovationRoundsPage = lazy(() => import("@/pages/InnovationRoundsPage"));
const DuplicateScanPage = lazy(() => import("@/pages/DuplicateScanPage"));
const TemplateFieldEditor = lazy(() => import("@/pages/TemplateEditorPage"));
const TemplateDocxEditorPage = lazy(() => import("@/pages/TemplateDocxEditorPage"));
const TemplateTestFormPage = lazy(() => import("@/pages/TemplateFormPage"));
const TemplateV3WorkspacePage = lazy(() => import("@/pages/TemplateV3WorkspacePage"));
const UsersPage = lazy(() => import("@/pages/UsersPage"));
const DepartmentManagementPage = lazy(() => import("@/pages/DepartmentManagementPage"));
const SystemBackupPage = lazy(() => import("@/pages/SystemBackupPage"));

// Trang tính năng theo vai trò
const FacultyInnovationsPage = lazy(() => import("@/pages/FacultyInnovationsPage"));
const AllInnovationsPage = lazy(() => import("@/pages/AllInnovationsPage"));
const UnitMinutesPage = lazy(() => import("@/pages/UnitMinutesPage"));
const FacultyCouncilsPage = lazy(() => import("@/pages/FacultyCouncilsPage"));
const FacultySchedulePage = lazy(() => import("@/pages/FacultySchedulePage"));
const UnitSignaturesPage = lazy(() => import("@/pages/UnitSignaturesPage"));
const UniversityCouncilsPage = lazy(() => import("@/pages/UniversityCouncilsPage"));
const CouncilScoringPage = lazy(() => import("@/pages/CouncilScoringPage"));
const CouncilEvaluationsPage = lazy(() => import("@/pages/CouncilEvaluationsPage"));

// ─── Spinner hiển thị trong lúc tải một chunk lười ───────────────────────────────

function PageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <Loader2 className="h-8 w-8 animate-spin text-[#21409A]" />
    </div>
  );
}

// ─── Ứng dụng ────────────────────────────────────────────────────────────────────────────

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
            <Route path="/form-attachments/:token" element={<FormAttachmentPage />} />

            {/* ── Protected routes — DashboardLayout guards the outlet ── */}
            <Route element={<DashboardLayout />}>
              {/* Core */}
              <Route path="/dashboard" element={<DashboardStatisticsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/change-password" element={<ChangePasswordPage />} />

              {/* Innovations */}
              <Route path="/innovations" element={<MyInnovationsPage />} />
              <Route path="/innovations/create" element={<CreateInnovationPage />} />
              <Route path="/innovations/:id" element={<InnovationDetailPage />} />

              {/* Legacy redirect from old route */}
              <Route path="/my-initiatives" element={<Navigate to="/innovations" replace />} />
              <Route path="/create" element={<Navigate to="/innovations/create" replace />} />

              {/* Council Member Specific */}
              <Route path="/council/scoring" element={<CouncilScoringPage />} />
              <Route path="/council/evaluations" element={<CouncilEvaluationsPage />} />

              {/* Faculty Admin Specific */}
              <Route
                path="/faculty/innovations"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/faculty/innovations"]}>
                    <FacultyInnovationsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/innovations/unit-minutes"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/innovations/unit-minutes"]}>
                    <UnitMinutesPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/innovations/unit-minutes/new"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/innovations/unit-minutes/new"]}>
                    <UnitMinutesPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/faculty/councils"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/faculty/councils"]}>
                    <FacultyCouncilsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/faculty/schedule"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/faculty/schedule"]}>
                    <FacultySchedulePage />
                  </RoleRoute>
                }
              />
              <Route
                path="/faculty/signatures"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/faculty/signatures"]}>
                    <UnitSignaturesPage />
                  </RoleRoute>
                }
              />

              {/* University Admin Specific */}
              <Route
                path="/admin/innovations"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/admin/innovations"]}>
                    <AllInnovationsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/university/councils"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/university/councils"]}>
                    <UniversityCouncilsPage />
                  </RoleRoute>
                }
              />

              {/* Councils (General / Legacy) */}
              <Route
                path="/councils"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/councils"]}>
                    <CouncilsPage />
                  </RoleRoute>
                }
              />
              <Route path="/councils/create" element={<RedirectToPlan />} />
              <Route
                path="/councils/plan"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/councils/create"]}>
                    <CouncilPlanPage />
                  </RoleRoute>
                }
              />
              <Route path="/councils/:id" element={<CouncilDetailPage />} />
              <Route path="/councils/:id/innovations/:innovationId/scores" element={<CouncilScoreSheetsPage />} />

              {/* Innovation Rounds & Templates */}
              <Route
                path="/innovation-rounds"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/innovation-rounds"]}>
                    <InnovationRoundsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/innovation-rounds/duplicate-scan"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/innovation-rounds/duplicate-scan"]}>
                    <DuplicateScanPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/innovation-rounds/scoring-rules"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/innovation-rounds/scoring-rules"]}>
                    <ScoringRuleSetsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/innovation-rounds/recognition"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/innovation-rounds/recognition"]}>
                    <RecognitionDecisionsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/innovation-rounds/:subpage"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/innovation-rounds/:subpage"]}>
                    <InnovationRoundsPage />
                  </RoleRoute>
                }
              />
              <Route path="/templates" element={<Navigate to="/innovation-rounds?tab=templates" replace />} />
              <Route
                path="/templates/:id/visual-editor"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/templates/:id/visual-editor"]}>
                    <TemplateFieldEditor />
                  </RoleRoute>
                }
              />
              <Route
                path="/templates/new"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/templates/new"]}>
                    <TemplateDocxEditorPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/templates/:id/test-form"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/templates/:id/test-form"]}>
                    <TemplateTestFormPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/templates/:id/form"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/templates/:id/form"]}>
                    <TemplateTestFormPage />
                  </RoleRoute>
                }
              />
              {/* Biểu mẫu Word v3 (SuperDoc editor, content controls) */}
              <Route
                path="/templates-v3"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/templates-v3"]}>
                    <TemplateV3WorkspacePage />
                  </RoleRoute>
                }
              />
              <Route
                path="/templates-v3/new"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/templates-v3/new"]}>
                    <TemplateDocxEditorPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/templates-v3/:id"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/templates-v3/:id"]}>
                    <TemplateDocxEditorPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/templates-v3/:id/fill"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/templates-v3/:id/fill"]}>
                    <TemplateTestFormPage />
                  </RoleRoute>
                }
              />
              <Route path="/documents/generate" element={<Navigate to="/innovation-rounds?tab=templates" replace />} />

              {/* Users & System Admin */}
              <Route
                path="/users"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/users"]}>
                    <UsersPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/departments"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/departments"]}>
                    <DepartmentManagementPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/system-backup"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/system-backup"]}>
                    <SystemBackupPage />
                  </RoleRoute>
                }
              />
            </Route>

            {/* ── Default redirect ───────────────────────────────────── */}
            <Route path="/" element={<HomeRedirect />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
        <Toaster position="top-center" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
