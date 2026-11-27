import { ROUTE_ROLES } from "@/lib/routeAccess";
import { RoleRoute } from "@/components/auth/RoleRoute";
import { HomeRedirect } from "@/components/auth/HomeRedirect";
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
const CouncilScoreSheetsPage  = lazy(() => import("@/pages/CouncilScoreSheetsPage"));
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
const EvaluationDashboardPage        = lazy(() => import("@/pages/EvaluationDashboardPage"));
const EvaluationPeriodsPage          = lazy(() => import("@/pages/EvaluationPeriodsPage"));
const EvaluationFormTemplatesPage    = lazy(() => import("@/pages/EvaluationFormTemplatesPage"));
const MonthlyRatingsImportPage       = lazy(() => import("@/pages/MonthlyRatingsImportPage"));
const MyEmulationHistoryPage         = lazy(() => import("@/pages/MyEmulationHistoryPage"));
const SubmittedDossiersPage          = lazy(() => import("@/pages/SubmittedDossiersPage"));
const SchoolCouncilPage              = lazy(() => import("@/pages/SchoolCouncilPage"));
const SignRequestsPage              = lazy(() => import("@/pages/SignRequestsPage"));
const PersonalEvaluationDossierPage  = lazy(() => import("@/pages/PersonalEvaluationDossierPage"));
const CvSupplementPage              = lazy(() => import("@/pages/CvSupplementPage"));
// tạm ẩn nộp hộ (PHASE-16 E): const ProxyEvaluationPage = lazy(() => import("@/pages/ProxyEvaluationPage"));
const UnitHistoryPage                = lazy(() => import("@/pages/UnitHistoryPage"));
const PartyCellReviewPage            = lazy(() => import("@/pages/PartyCellReviewPage"));
const UnitStaffEvaluationsPage      = lazy(() => import("@/pages/UnitStaffEvaluationsPage"));
const UnitEvaluationProposalMasterPage = lazy(() => import("@/pages/UnitEvaluationProposalMasterPage"));
const CouncilAppraisalDashboardPage  = lazy(() => import("@/pages/CouncilAppraisalDashboardPage"));
const CouncilDecisionIssuancePage    = lazy(() => import("@/pages/CouncilDecisionIssuancePage"));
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
              <Route path="/faculty/innovations" element={<RoleRoute allowedRoles={ROUTE_ROLES["/faculty/innovations"]}><FacultyInnovationsPage /></RoleRoute>} />
              <Route path="/faculty/councils" element={<RoleRoute allowedRoles={ROUTE_ROLES["/faculty/councils"]}><FacultyCouncilsPage /></RoleRoute>} />

              {/* University Admin Specific */}
              <Route
                path="/admin/innovations"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/admin/innovations"]}>
                    <AllInnovationsPage />
                  </RoleRoute>
                }
              />
              <Route path="/university/councils" element={<RoleRoute allowedRoles={ROUTE_ROLES["/university/councils"]}><UniversityCouncilsPage /></RoleRoute>} />

              {/* Evaluation & Emulation (EES Phase 1, 2, 3, 4, 5) */}
              <Route
                path="/admin/evaluation-templates"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/admin/evaluation-templates"]}>
                    <EvaluationFormTemplatesPage />
                  </RoleRoute>
                }
              />
              {/* Trình soạn V3 dùng chung với sáng kiến — chế độ đánh giá viên chức theo đường dẫn (PHASE-13) */}
              <Route path="/admin/evaluation-templates/new" element={<RoleRoute allowedRoles={ROUTE_ROLES["/admin/evaluation-templates"]}><TemplateDocxEditorPage /></RoleRoute>} />
              <Route path="/admin/evaluation-templates/:id" element={<RoleRoute allowedRoles={ROUTE_ROLES["/admin/evaluation-templates"]}><TemplateDocxEditorPage /></RoleRoute>} />
              <Route path="/admin/evaluation-templates/:id/fill" element={<RoleRoute allowedRoles={ROUTE_ROLES["/admin/evaluation-templates"]}><TemplateTestFormPage /></RoleRoute>} />
              <Route
                path="/admin/evaluation-periods"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/admin/evaluation-periods"]}>
                    <EvaluationPeriodsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/admin/monthly-ratings"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/admin/monthly-ratings"]}>
                    <MonthlyRatingsImportPage />
                  </RoleRoute>
                }
              />

              {/* Friendly aliases for URL direct entry according to Manual Test */}
              <Route path="/admin/periods" element={<Navigate to="/admin/evaluation-periods" replace />} />

              {/* Evaluation workflow hub & stages */}
              <Route path="/evaluation/dashboard" element={<EvaluationDashboardPage />} />
              <Route path="/evaluation/workflow" element={<EvaluationWorkflowPage />} />
              <Route path="/evaluation/stages" element={<Navigate to="/evaluation/workflow" replace />} />
              <Route path="/evaluation/process" element={<Navigate to="/evaluation/workflow" replace />} />

              {/* Staff evaluation pages */}
              <Route path="/evaluation/my-eligibility" element={<Navigate to="/evaluation/my-dossier" replace />} />
              <Route path="/evaluation/my-history" element={<MyEmulationHistoryPage />} />
              <Route path="/evaluation/submitted-dossiers" element={<SubmittedDossiersPage />} />
              <Route
                path="/evaluation/school-council"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/evaluation/school-council"]}>
                    <SchoolCouncilPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/evaluation/submitted-dossiers/unit"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/evaluation/submitted-dossiers/unit"]}>
                    <UnitEvaluationProposalMasterPage />
                  </RoleRoute>
                }
              />
              <Route path="/evaluation/sign-requests" element={<SignRequestsPage />} />
              <Route path="/evaluation/sign-requests/:id" element={<SignRequestsPage />} />
              <Route path="/evaluation/my-dossier" element={<PersonalEvaluationDossierPage />} />
              <Route path="/evaluation/cv-supplement" element={<CvSupplementPage />} />
              <Route path="/evaluation/unit-voting" element={<UnitVotingPage />} />

              {/* Unit level evaluation pages */}
              {/* unit managers run the meeting rounds from "Họp & bình xét cá nhân" */}
              <Route path="/unit/voting-room" element={<Navigate to="/unit/quality-evaluation?tab=meeting_individual" replace />} />
              <Route
                path="/unit/history-review"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/unit/history-review"]}>
                    <UnitHistoryPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/unit/proxy-evaluation"
                element={
                  // tạm ẩn nộp hộ (PHASE-16 E): chuyển về hồ sơ đơn vị; bật lại thì đặt <ProxyEvaluationPage /> trong RoleRoute
                  <Navigate to="/unit/staff-evaluations" replace />
                }
              />
              <Route
                path="/party/evaluation-reviews"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/party/evaluation-reviews"]}>
                    <PartyCellReviewPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/unit/staff-evaluations"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/unit/staff-evaluations"]}>
                    <UnitStaffEvaluationsPage />
                  </RoleRoute>
                }
              />
              <Route path="/unit/dossier" element={<Navigate to="/unit/staff-evaluations" replace />} />
              <Route path="/unit/dossiers" element={<Navigate to="/unit/staff-evaluations" replace />} />
              <Route
                path="/unit/quality-evaluation"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/unit/quality-evaluation"]}>
                    <UnitEvaluationProposalMasterPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/unit/emulation-proposal"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/unit/emulation-proposal"]}>
                    <UnitEvaluationProposalMasterPage />
                  </RoleRoute>
                }
              />

              {/* Council appraisal & decision pages */}
              <Route
                path="/council/appraisal-dashboard"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/council/appraisal-dashboard"]}>
                    <CouncilAppraisalDashboardPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/council/decision-issuance"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/council/decision-issuance"]}>
                    <CouncilDecisionIssuancePage />
                  </RoleRoute>
                }
              />
              <Route
                path="/council/voting-room"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/council/voting-room"]}>
                    <VotingRoomPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/council/advanced-awards"
                element={
                  <RoleRoute allowedRoles={ROUTE_ROLES["/council/advanced-awards"]}>
                    <AdvancedAwardsPage />
                  </RoleRoute>
                }
              />

              {/* Councils (General / Legacy) */}
              <Route path="/councils" element={<RoleRoute allowedRoles={ROUTE_ROLES["/councils"]}><CouncilsPage /></RoleRoute>} />
              <Route path="/councils/create" element={<RoleRoute allowedRoles={ROUTE_ROLES["/councils/create"]}><CreateCouncilPage /></RoleRoute>} />
              <Route path="/councils/:id" element={<CouncilDetailPage />} />
              <Route path="/councils/:id/innovations/:innovationId/scores" element={<CouncilScoreSheetsPage />} />

              {/* Innovation Rounds & Templates */}
              <Route path="/innovation-rounds" element={<RoleRoute allowedRoles={ROUTE_ROLES["/innovation-rounds"]}><InnovationRoundsPage /></RoleRoute>} />
              <Route path="/innovation-rounds/scoring-rules" element={<RoleRoute allowedRoles={ROUTE_ROLES["/innovation-rounds/scoring-rules"]}><ScoringRuleSetsPage /></RoleRoute>} />
              <Route path="/innovation-rounds/:subpage" element={<RoleRoute allowedRoles={ROUTE_ROLES["/innovation-rounds/:subpage"]}><InnovationRoundsPage /></RoleRoute>} />
              <Route path="/templates" element={<Navigate to="/innovation-rounds?tab=templates" replace />} />
              <Route path="/templates/:id/visual-editor" element={<RoleRoute allowedRoles={ROUTE_ROLES["/templates/:id/visual-editor"]}><TemplateFieldEditor /></RoleRoute>} />
              <Route path="/templates/new" element={<RoleRoute allowedRoles={ROUTE_ROLES["/templates/new"]}><TemplateDocxEditorPage /></RoleRoute>} />
              <Route path="/templates/:id/test-form" element={<RoleRoute allowedRoles={ROUTE_ROLES["/templates/:id/test-form"]}><TemplateTestFormPage /></RoleRoute>} />
              <Route path="/templates/:id/form" element={<RoleRoute allowedRoles={ROUTE_ROLES["/templates/:id/form"]}><TemplateTestFormPage /></RoleRoute>} />
              {/* Biểu mẫu Word v3 (SuperDoc editor, content controls) */}
              <Route path="/templates-v3" element={<RoleRoute allowedRoles={ROUTE_ROLES["/templates-v3"]}><TemplateV3WorkspacePage /></RoleRoute>} />
              <Route path="/templates-v3/new" element={<RoleRoute allowedRoles={ROUTE_ROLES["/templates-v3/new"]}><TemplateDocxEditorPage /></RoleRoute>} />
              <Route path="/templates-v3/:id" element={<RoleRoute allowedRoles={ROUTE_ROLES["/templates-v3/:id"]}><TemplateDocxEditorPage /></RoleRoute>} />
              <Route path="/templates-v3/:id/fill" element={<RoleRoute allowedRoles={ROUTE_ROLES["/templates-v3/:id/fill"]}><TemplateTestFormPage /></RoleRoute>} />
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
