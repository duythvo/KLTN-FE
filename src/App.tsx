import { RoleRoute } from "@/components/auth/RoleRoute";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { Loader2 } from "lucide-react";
import { lazy,Suspense } from "react";
import { BrowserRouter,Navigate,Route,Routes } from "react-router-dom";

// ─── Lazy-loaded pages ────────────────────────────────────────────────────────
// Each page is code-split automatically — the bundle only loads what the user visits.

const LoginPage               = lazy(() => import("@/pages/LoginPage"));
const FormAttachmentPage      = lazy(() => import("@/pages/FormAttachmentPage"));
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
const ScoringRuleSetsPage = lazy(() => import("@/pages/ScoringRuleSetsPage"));
const InnovationRoundsPage    = lazy(() => import("@/pages/InnovationRoundsPage"));
const TemplateFieldEditor     = lazy(() => import("@/pages/TemplateEditorPage"));
const TemplateDocxEditorPage  = lazy(() => import("@/pages/TemplateDocxEditorPage"));
const TemplateTestFormPage    = lazy(() => import("@/pages/TemplateFormPage"));
const TemplateV3WorkspacePage = lazy(() => import("@/pages/TemplateV3WorkspacePage"));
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

// Evaluation & Emulation (EES Phase 1, 2, 3, 4, 5) feature pages
const EvaluationWorkflowPage         = lazy(() => import("@/pages/EvaluationWorkflowPage"));
const EvaluationPeriodsPage          = lazy(() => import("@/pages/EvaluationPeriodsPage"));
const MonthlyRatingsImportPage       = lazy(() => import("@/pages/MonthlyRatingsImportPage"));
const MyEligibilityPage              = lazy(() => import("@/pages/MyEligibilityPage"));
const PersonalEvaluationDossierPage  = lazy(() => import("@/pages/PersonalEvaluationDossierPage"));
const CvSupplementPage              = lazy(() => import("@/pages/CvSupplementPage"));
const ProxyEvaluationPage            = lazy(() => import("@/pages/ProxyEvaluationPage"));
const PartyCellReviewPage            = lazy(() => import("@/pages/PartyCellReviewPage"));
const UnitStaffEvaluationsPage      = lazy(() => import("@/pages/UnitStaffEvaluationsPage"));
const UnitEvaluationProposalMasterPage = lazy(() => import("@/pages/UnitEvaluationProposalMasterPage"));
const CouncilAppraisalDashboardPage  = lazy(() => import("@/pages/CouncilAppraisalDashboardPage"));
const CouncilDecisionIssuancePage    = lazy(() => import("@/pages/CouncilDecisionIssuancePage"));
const AuditLogsPage                  = lazy(() => import("@/pages/AuditLogsPage"));
const VotingRoomPage                 = lazy(() => import("@/pages/VotingRoomPage"));
const UnitVotingPage                 = lazy(() => import("@/pages/UnitVotingPage"));
const AdvancedAwardsPage             = lazy(() => import("@/pages/AdvancedAwardsPage"));

// ─── Fallback spinner shown while a lazy chunk loads ─────────────────────────

function PageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <Loader2 className="h-8 w-8 animate-spin text-[#21409A]" />
    </div>
  );
}

// ─── App ─────────────────────────────────────────────────────────────────────


// Route role lists mirroring the backend permissions.
const ROUND_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "QUAN_TRI_VIEN_QLKH_HTQT"];
const FACULTY_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "TRUONG_KHOA", "QUAN_TRI_VIEN_KHOA"];
const SCHOOL_COUNCIL_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "QUAN_TRI_VIEN_QLKH_HTQT", "CHU_TICH_HD_TRUONG"];
const COUNCIL_CREATORS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "QUAN_TRI_VIEN_QLKH_HTQT", "TRUONG_KHOA", "QUAN_TRI_VIEN_KHOA", "CHU_TICH_HD_TRUONG"];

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
              <Route path="/faculty/innovations" element={<RoleRoute allowedRoles={FACULTY_ADMINS}><FacultyInnovationsPage /></RoleRoute>} />
              <Route path="/faculty/councils" element={<RoleRoute allowedRoles={FACULTY_ADMINS}><FacultyCouncilsPage /></RoleRoute>} />

              {/* University Admin Specific */}
              <Route
                path="/admin/innovations"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "QUAN_TRI_VIEN_QLKH_HTQT", "QUAN_TRI_VIEN_HE_THONG"]}>
                    <AllInnovationsPage />
                  </RoleRoute>
                }
              />
              <Route path="/university/councils" element={<RoleRoute allowedRoles={SCHOOL_COUNCIL_ADMINS}><UniversityCouncilsPage /></RoleRoute>} />

              {/* Evaluation & Emulation (EES Phase 1, 2, 3, 4, 5) */}
              <Route
                path="/admin/evaluation-periods"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "ADMIN_TCHC", "QUAN_TRI_VIEN_HE_THONG", "QUAN_TRI_VIEN_QLKH_HTQT"]}>
                    <EvaluationPeriodsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/admin/monthly-ratings"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "ADMIN_TCHC", "QUAN_TRI_VIEN_HE_THONG", "QUAN_TRI_VIEN_QLKH_HTQT"]}>
                    <MonthlyRatingsImportPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/admin/audit-logs"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "ADMIN_TCHC", "QUAN_TRI_VIEN_HE_THONG"]}>
                    <AuditLogsPage />
                  </RoleRoute>
                }
              />

              {/* Friendly aliases for URL direct entry according to Manual Test */}
              <Route path="/admin/periods" element={<Navigate to="/admin/evaluation-periods" replace />} />
              <Route path="/audit-logs" element={<Navigate to="/admin/audit-logs" replace />} />

              {/* Evaluation workflow hub & stages */}
              <Route path="/evaluation/workflow" element={<EvaluationWorkflowPage />} />
              <Route path="/evaluation/stages" element={<Navigate to="/evaluation/workflow" replace />} />
              <Route path="/evaluation/process" element={<Navigate to="/evaluation/workflow" replace />} />

              {/* Staff evaluation pages */}
              <Route path="/evaluation/my-eligibility" element={<MyEligibilityPage />} />
              <Route path="/evaluation/my-dossier" element={<PersonalEvaluationDossierPage />} />
              <Route path="/evaluation/cv-supplement" element={<CvSupplementPage />} />
              <Route path="/evaluation/unit-voting" element={<UnitVotingPage />} />

              {/* Unit level evaluation pages */}
              <Route path="/unit/voting-room" element={<UnitVotingPage />} />
              <Route
                path="/unit/proxy-evaluation"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "TRUONG_KHOA", "TRUONG_DON_VI", "QUAN_TRI_VIEN_KHOA", "THU_KY"]}>
                    <ProxyEvaluationPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/party/evaluation-reviews"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "BI_THU_CHI_BO", "CHI_UY_VIEN", "TRUONG_KHOA"]}>
                    <PartyCellReviewPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/unit/staff-evaluations"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "TRUONG_KHOA", "TRUONG_DON_VI", "QUAN_TRI_VIEN_KHOA", "THU_KY"]}>
                    <UnitStaffEvaluationsPage />
                  </RoleRoute>
                }
              />
              <Route path="/unit/dossier" element={<Navigate to="/unit/staff-evaluations" replace />} />
              <Route path="/unit/dossiers" element={<Navigate to="/unit/staff-evaluations" replace />} />
              <Route
                path="/unit/quality-evaluation"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "TRUONG_KHOA", "TRUONG_DON_VI", "QUAN_TRI_VIEN_KHOA", "THU_KY"]}>
                    <UnitEvaluationProposalMasterPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/unit/emulation-proposal"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "TRUONG_KHOA", "TRUONG_DON_VI", "QUAN_TRI_VIEN_KHOA", "THU_KY"]}>
                    <UnitEvaluationProposalMasterPage />
                  </RoleRoute>
                }
              />

              {/* Council appraisal & decision pages */}
              <Route
                path="/council/appraisal-dashboard"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "ADMIN_TCHC", "QUAN_TRI_VIEN_HE_THONG", "CHU_TICH_HD_TRUONG", "TV_HOI_DONG_TRUONG", "TV_HOI_DONG", "THU_KY"]}>
                    <CouncilAppraisalDashboardPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/council/decision-issuance"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "ADMIN_TCHC", "QUAN_TRI_VIEN_HE_THONG", "CHU_TICH_HD_TRUONG", "TV_HOI_DONG_TRUONG"]}>
                    <CouncilDecisionIssuancePage />
                  </RoleRoute>
                }
              />
              <Route
                path="/council/voting-room"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "ADMIN_TCHC", "QUAN_TRI_VIEN_HE_THONG", "CHU_TICH_HD_TRUONG", "TV_HOI_DONG_TRUONG", "TV_HOI_DONG"]}>
                    <VotingRoomPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/council/advanced-awards"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "ADMIN_TCHC", "QUAN_TRI_VIEN_HE_THONG", "CHU_TICH_HD_TRUONG", "TV_HOI_DONG_TRUONG", "TV_HOI_DONG"]}>
                    <AdvancedAwardsPage />
                  </RoleRoute>
                }
              />

              {/* Councils (General / Legacy) */}
              <Route path="/councils" element={<CouncilsPage />} />
              <Route path="/councils/create" element={<RoleRoute allowedRoles={COUNCIL_CREATORS}><CreateCouncilPage /></RoleRoute>} />
              <Route path="/councils/:id" element={<CouncilDetailPage />} />

              {/* Innovation Rounds & Templates */}
              <Route path="/innovation-rounds" element={<RoleRoute allowedRoles={ROUND_ADMINS}><InnovationRoundsPage /></RoleRoute>} />
              <Route path="/innovation-rounds/scoring-rules" element={<RoleRoute allowedRoles={["QUAN_TRI_VIEN_HE_THONG", "QUAN_TRI_VIEN_QLKH_HTQT"]}><ScoringRuleSetsPage /></RoleRoute>} />
              <Route path="/innovation-rounds/:subpage" element={<RoleRoute allowedRoles={ROUND_ADMINS}><InnovationRoundsPage /></RoleRoute>} />
              <Route path="/templates" element={<Navigate to="/innovation-rounds?tab=templates" replace />} />
              <Route path="/templates/:id/visual-editor" element={<RoleRoute allowedRoles={ROUND_ADMINS}><TemplateFieldEditor /></RoleRoute>} />
              <Route path="/templates/new" element={<RoleRoute allowedRoles={ROUND_ADMINS}><TemplateDocxEditorPage /></RoleRoute>} />
              <Route path="/templates/:id/test-form" element={<RoleRoute allowedRoles={ROUND_ADMINS}><TemplateTestFormPage /></RoleRoute>} />
              <Route path="/templates/:id/form" element={<RoleRoute allowedRoles={ROUND_ADMINS}><TemplateTestFormPage /></RoleRoute>} />
              {/* Biểu mẫu Word v3 (SuperDoc editor, content controls) */}
              <Route path="/templates-v3" element={<RoleRoute allowedRoles={ROUND_ADMINS}><TemplateV3WorkspacePage /></RoleRoute>} />
              <Route path="/templates-v3/new" element={<RoleRoute allowedRoles={ROUND_ADMINS}><TemplateDocxEditorPage /></RoleRoute>} />
              <Route path="/templates-v3/:id" element={<RoleRoute allowedRoles={ROUND_ADMINS}><TemplateDocxEditorPage /></RoleRoute>} />
              <Route path="/templates-v3/:id/fill" element={<RoleRoute allowedRoles={ROUND_ADMINS}><TemplateTestFormPage /></RoleRoute>} />
              <Route path="/documents/generate" element={<Navigate to="/innovation-rounds?tab=templates" replace />} />

              {/* Users & System Admin */}
              <Route
                path="/users"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "QUAN_TRI_VIEN_HE_THONG"]}>
                    <UsersPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/departments"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "QUAN_TRI_VIEN_HE_THONG"]}>
                    <DepartmentManagementPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/system-backup"
                element={
                  <RoleRoute allowedRoles={["ADMIN", "QUAN_TRI_VIEN_HE_THONG"]}>
                    <SystemBackupPage />
                  </RoleRoute>
                }
              />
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
