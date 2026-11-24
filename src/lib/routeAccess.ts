import type { UserResponse } from "@/services/user.types";

/**
 * Single source of truth for which roles may open a guarded page. App.tsx guards routes with it and the
 * Sidebar hides links with it, so the two can't drift. Each list mirrors the backend @PreAuthorize of the
 * APIs that page loads; ADMIN / QUAN_TRI_VIEN_HE_THONG always pass (see RoleRoute).
 */
const ROUND_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "QUAN_TRI_VIEN_QLKH_HTQT"];
const FACULTY_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "TRUONG_KHOA", "QUAN_TRI_VIEN_KHOA"];
const SCHOOL_COUNCIL_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "QUAN_TRI_VIEN_QLKH_HTQT", "CHU_TICH_HD_TRUONG"];
const COUNCIL_CREATORS = [...SCHOOL_COUNCIL_ADMINS, "TRUONG_KHOA", "QUAN_TRI_VIEN_KHOA"];
// GET /api/councils
const COUNCIL_VIEWERS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "TRUONG_KHOA", "TV_HOI_DONG", "THU_KY", "QUAN_TRI_VIEN_QLKH_HTQT",
  "TV_HOI_DONG_TRUONG", "CHU_TICH_HD_TRUONG", "QUAN_TRI_VIEN_KHOA"];
const EVALUATION_ADMINS = ["ADMIN", "ADMIN_TCHC", "QUAN_TRI_VIEN_HE_THONG"];
const UNIT_MANAGERS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "TRUONG_KHOA", "TRUONG_DON_VI", "QUAN_TRI_VIEN_KHOA", "THU_KY"];
// GET /api/ees/v1/council/appraisal-summary
const SCHOOL_APPRAISERS = ["ADMIN", "ADMIN_TCHC", "QUAN_TRI_VIEN_HE_THONG", "CHU_TICH_HD_TRUONG", "TV_HOI_DONG_TRUONG"];
const SYSTEM_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG"];

export const ROUTE_ROLES: Record<string, string[]> = {
  "/faculty/innovations": FACULTY_ADMINS,
  "/faculty/councils": FACULTY_ADMINS,
  "/admin/innovations": ROUND_ADMINS,
  "/university/councils": SCHOOL_COUNCIL_ADMINS,
  "/admin/evaluation-periods": EVALUATION_ADMINS,
  "/admin/evaluation-templates": EVALUATION_ADMINS,
  // POST /monthly-ratings/import, GET /batches: Trưởng khoa / Thư ký / QTV Khoa nạp cho đơn vị mình (chờ TC-HC ban hành)
  "/admin/monthly-ratings": [...EVALUATION_ADMINS, "TRUONG_KHOA", "TRUONG_DON_VI", "THU_KY", "QUAN_TRI_VIEN_KHOA"],
  // /achievement-history: lãnh đạo duyệt lịch sử cán bộ; lãnh đạo / thư ký / QTV Khoa nhập lịch sử tập thể
  // TC-HC xác thực mọi lịch sử cá nhân; lãnh đạo / thư ký đơn vị xem và nhập lịch sử tập thể
  "/unit/history-review": [...UNIT_MANAGERS, "ADMIN_TCHC"],
  "/unit/proxy-evaluation": UNIT_MANAGERS,
  "/unit/voting-room": UNIT_MANAGERS,
  // /evaluation/unit-voting: mọi người đăng nhập — phòng chỉ mở bằng mã của vòng (QR chiếu tại cuộc họp)
  "/party/evaluation-reviews": ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "BI_THU_CHI_BO", "CHI_UY_VIEN"],
  // Duyệt hồ sơ: chỉ trưởng đơn vị (backend cũng chỉ cho trưởng đơn vị duyệt / trả về); thư ký dùng trang Nộp hộ
  "/unit/staff-evaluations": ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "TRUONG_KHOA", "TRUONG_DON_VI"],
  "/unit/quality-evaluation": UNIT_MANAGERS,
  "/unit/emulation-proposal": UNIT_MANAGERS,
  // GET /submitted-dossiers/units: trưởng đơn vị (đơn vị mình), TC-HC (mọi đơn vị)
  "/evaluation/submitted-dossiers/unit": [...EVALUATION_ADMINS, "TRUONG_KHOA", "TRUONG_DON_VI"],
  "/council/appraisal-dashboard": SCHOOL_APPRAISERS,
  "/council/decision-issuance": SCHOOL_APPRAISERS,
  // phòng bỏ phiếu của HĐ TĐKT Trường — TV_HOI_DONG là hội đồng sáng kiến cấp Khoa, không thuộc HĐ này
  "/council/voting-room": SCHOOL_APPRAISERS,
  "/council/advanced-awards": [...SCHOOL_APPRAISERS, "TV_HOI_DONG"],
  "/councils": COUNCIL_VIEWERS,
  "/councils/create": COUNCIL_CREATORS,
  "/innovation-rounds": ROUND_ADMINS,
  "/innovation-rounds/scoring-rules": ["QUAN_TRI_VIEN_HE_THONG", "QUAN_TRI_VIEN_QLKH_HTQT"],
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

/** Whether the user may open `path` (query string ignored). Unguarded pages are open to every signed-in user. */
export function canAccessPath(user: UserResponse | null | undefined, path: string): boolean {
  const roles = user?.roles?.map((r) => r.name) ?? [];
  if (roles.includes("ADMIN") || roles.includes("QUAN_TRI_VIEN_HE_THONG")) return true;
  const clean = path.split("?")[0];
  // an exact pattern wins over a ":param" one (e.g. /innovation-rounds/scoring-rules vs /innovation-rounds/:subpage)
  const key = clean in ROUTE_ROLES ? clean : Object.keys(ROUTE_ROLES).find((p) => matches(p, clean));
  return !key || ROUTE_ROLES[key].some((r) => roles.includes(r));
}
