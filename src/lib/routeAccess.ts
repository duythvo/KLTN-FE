import type { UserResponse } from "@/services/user.types";
import { canUseEvaluation, canUseInnovation } from "@/lib/roleUtils";

/**
 * Single source of truth for which roles may open a guarded page. App.tsx guards routes with it and the
 * Sidebar hides links with it, so the two can't drift. Each list mirrors the backend @PreAuthorize of the
 * APIs that page loads; ADMIN always passes (see RoleRoute).
 */
const ROUND_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_QLKH_HTQT"];
const FACULTY_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_KHOA"];
const SCHOOL_COUNCIL_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_QLKH_HTQT", "CHU_TICH_HD_TRUONG"];
const COUNCIL_CREATORS = [...SCHOOL_COUNCIL_ADMINS, "QUAN_TRI_VIEN_KHOA"];
// GET /api/councils
const COUNCIL_VIEWERS = ["ADMIN", "QUAN_TRI_VIEN_KHOA", "TV_HOI_DONG", "QUAN_TRI_VIEN_QLKH_HTQT",
  "TV_HOI_DONG_TRUONG", "CHU_TICH_HD_TRUONG", "QUAN_TRI_VIEN_KHOA"];
const EVALUATION_ADMINS = ["ADMIN", "ADMIN_TCHC"];
const UNIT_MANAGERS = ["ADMIN", "QUAN_TRI_VIEN_KHOA"];
// GET /api/ees/v1/council/appraisal-summary
const SCHOOL_APPRAISERS = ["ADMIN", "ADMIN_TCHC", "CHU_TICH_HD_TRUONG", "TV_HOI_DONG_TRUONG"];
const SYSTEM_ADMINS = ["ADMIN"];

export const ROUTE_ROLES: Record<string, string[]> = {
  "/faculty/innovations": FACULTY_ADMINS,
  "/faculty/councils": FACULTY_ADMINS,
  "/admin/innovations": ROUND_ADMINS,
  "/university/councils": SCHOOL_COUNCIL_ADMINS,
  "/admin/evaluation-periods": EVALUATION_ADMINS,
  "/admin/evaluation-templates": EVALUATION_ADMINS,
  // POST /monthly-ratings/import, GET /batches: Trưởng khoa / Thư ký / QTV Khoa nạp cho đơn vị mình (chờ TC-HC ban hành)
  "/admin/monthly-ratings": [...EVALUATION_ADMINS, "QUAN_TRI_VIEN_KHOA"],
  // /achievement-history: lãnh đạo duyệt lịch sử cán bộ; lãnh đạo / thư ký / QTV Khoa nhập lịch sử tập thể
  // TC-HC xác thực mọi lịch sử cá nhân; lãnh đạo / thư ký đơn vị xem và nhập lịch sử tập thể
  "/unit/history-review": [...UNIT_MANAGERS, "ADMIN_TCHC"],
  "/unit/proxy-evaluation": UNIT_MANAGERS,
  "/unit/voting-room": UNIT_MANAGERS,
  // /evaluation/unit-voting: mọi người đăng nhập — phòng chỉ mở bằng mã của vòng (QR chiếu tại cuộc họp)
  "/party/evaluation-reviews": ["ADMIN", "BI_THU_CHI_BO"],
  // Duyệt hồ sơ: chỉ trưởng đơn vị (backend cũng chỉ cho trưởng đơn vị duyệt / trả về); thư ký dùng trang Nộp hộ
  "/unit/staff-evaluations": ["ADMIN", "QUAN_TRI_VIEN_KHOA"],
  "/unit/quality-evaluation": UNIT_MANAGERS,
  "/unit/emulation-proposal": UNIT_MANAGERS,
  // GET /submitted-dossiers/units: trưởng đơn vị (đơn vị mình), TC-HC (mọi đơn vị)
  // GĐ4 Công bố: thành viên Hội đồng trường mở hồ sơ khoa từ trang Hội đồng trường
  "/evaluation/submitted-dossiers/unit": [...EVALUATION_ADMINS, "QUAN_TRI_VIEN_KHOA", "TV_HOI_DONG_TRUONG", "CHU_TICH_HD_TRUONG"],
  // GET /api/ees/v1/school-council/{periodId}
  "/evaluation/school-council": SCHOOL_APPRAISERS,
  "/council/appraisal-dashboard": SCHOOL_APPRAISERS,
  "/council/decision-issuance": SCHOOL_APPRAISERS,
  // phòng bỏ phiếu của HĐ TĐKT Trường — TV_HOI_DONG là hội đồng sáng kiến cấp Khoa, không thuộc HĐ này
  "/council/voting-room": SCHOOL_APPRAISERS,
  "/council/advanced-awards": SCHOOL_APPRAISERS,
  "/councils": COUNCIL_VIEWERS,
  "/councils/create": COUNCIL_CREATORS,
  "/innovation-rounds": ROUND_ADMINS,
  "/innovation-rounds/scoring-rules": ["QUAN_TRI_VIEN_QLKH_HTQT"],
  "/innovation-rounds/:subpage": ROUND_ADMINS,
  "/templates/:id/visual-editor": ROUND_ADMINS,
  "/templates/new": ROUND_ADMINS,
  "/templates/:id/test-form": ROUND_ADMINS,
  "/templates/:id/form": ROUND_ADMINS,
  "/templates-v3": ROUND_ADMINS,
  "/templates-v3/new": ROUND_ADMINS,
  "/templates-v3/:id": ROUND_ADMINS,
  "/templates-v3/:id/fill": ROUND_ADMINS,
  "/users": SYSTEM_ADMINS,
  "/departments": SYSTEM_ADMINS,
  "/system-backup": SYSTEM_ADMINS,
};

const matches = (pattern: string, path: string) => {
  const a = pattern.split("/"), b = path.split("/");
  return a.length === b.length && a.every((seg, i) => seg.startsWith(":") || seg === b[i]);
};

/** Trang thuộc phân hệ Đánh giá & Thi đua (cũng dùng để Sidebar tự chuyển phân hệ). */
export const isEvaluationPath = (p: string): boolean =>
  p.startsWith("/evaluation") || p.startsWith("/unit") || p.startsWith("/party") || p === "/admin/evaluation-periods"
  || p === "/admin/monthly-ratings" || p.startsWith("/admin/evaluation-templates") || p.startsWith("/council/appraisal-dashboard")
  || p.startsWith("/council/decision-issuance") || p.startsWith("/council/voting-room") || p.startsWith("/council/advanced-awards");

/** Trang thuộc phân hệ Sáng kiến. Trang còn lại (hồ sơ cá nhân, quản trị hệ thống…) dùng chung. */
export const isInnovationPath = (p: string): boolean =>
  p === "/dashboard" || p.startsWith("/innovations") || p.startsWith("/faculty/") || p.startsWith("/innovation-rounds")
  || p.startsWith("/templates") || p.startsWith("/university/") || p.startsWith("/councils") || p === "/admin/innovations"
  || p === "/council/scoring" || p === "/council/evaluations";

/** Trang chủ của phân hệ người dùng vào được (Sáng kiến ưu tiên như trước). */
export const moduleHome = (user: UserResponse | null | undefined): string =>
  canUseInnovation(user) || !canUseEvaluation(user) ? "/dashboard" : "/evaluation/dashboard";

/** Whether the user may open `path` (query string ignored). Unguarded pages are open to every signed-in user of that module. */
export function canAccessPath(user: UserResponse | null | undefined, path: string): boolean {
  const roles = user?.roles?.map((r) => r.name) ?? [];
  if (roles.includes("ADMIN")) return true;
  const clean = path.split("?")[0];
  // tách phân hệ theo vai trò (BE chặn tương ứng ở SecurityConfig)
  if (isEvaluationPath(clean) && !canUseEvaluation(user)) return false;
  if (isInnovationPath(clean) && !canUseInnovation(user)) return false;
  // an exact pattern wins over a ":param" one (e.g. /innovation-rounds/scoring-rules vs /innovation-rounds/:subpage)
  const key = clean in ROUTE_ROLES ? clean : Object.keys(ROUTE_ROLES).find((p) => matches(p, clean));
  return !key || ROUTE_ROLES[key].some((r) => roles.includes(r));
}
