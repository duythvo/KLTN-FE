import type { UserResponse } from "@/services/user.types";
import { canUseInnovation } from "@/lib/roleUtils";

/**
 * Nguồn duy nhất quy định vai trò nào mở được trang có bảo vệ. App.tsx dùng nó để chặn route và Sidebar dùng nó
 * để ẩn link, nên hai nơi không lệch nhau. Mỗi danh sách giống @PreAuthorize ở backend của các API trang đó gọi;
 * ADMIN luôn qua (xem RoleRoute).
 */
const ROUND_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_QLKH_HTQT"];
const FACULTY_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_KHOA"];
// 2026-11-27: thành viên / chủ tịch hội đồng là tạm thời theo hội đồng — không còn vai trò TV_HOI_DONG*, CHU_TICH_HD_TRUONG
const SCHOOL_COUNCIL_ADMINS = ["ADMIN", "QUAN_TRI_VIEN_QLKH_HTQT"];
const COUNCIL_CREATORS = [...SCHOOL_COUNCIL_ADMINS, "QUAN_TRI_VIEN_KHOA"];
// GET /api/councils
const COUNCIL_VIEWERS = ["ADMIN", "QUAN_TRI_VIEN_KHOA", "QUAN_TRI_VIEN_QLKH_HTQT"];
const SYSTEM_ADMINS = ["ADMIN"];

/** Vai trò được mở từng trang có bảo vệ. */
export const ROUTE_ROLES: Record<string, string[]> = {
  "/faculty/innovations": FACULTY_ADMINS,
  "/innovations/unit-minutes": ["ADMIN", "QUAN_TRI_VIEN_KHOA", "QUAN_TRI_VIEN_QLKH_HTQT"],
  "/innovations/unit-minutes/new": ["ADMIN", "QUAN_TRI_VIEN_KHOA", "QUAN_TRI_VIEN_QLKH_HTQT"],
  "/faculty/councils": FACULTY_ADMINS,
  // API department-schedules: ADMIN, QLKH, QTV khoa
  "/faculty/schedule": ["ADMIN", "QUAN_TRI_VIEN_KHOA", "QUAN_TRI_VIEN_QLKH_HTQT"],
  // trưởng đơn vị (QTV khoa) ký Mẫu 2
  "/faculty/signatures": ["ADMIN", "QUAN_TRI_VIEN_KHOA"],
  "/admin/innovations": ROUND_ADMINS,
  "/university/councils": SCHOOL_COUNCIL_ADMINS,
  "/councils": COUNCIL_VIEWERS,
  "/councils/create": COUNCIL_CREATORS,
  "/councils/plan": COUNCIL_CREATORS,
  "/innovation-rounds": ROUND_ADMINS,
  "/innovation-rounds/scoring-rules": ["QUAN_TRI_VIEN_QLKH_HTQT"],
  "/innovation-rounds/recognition": ["QUAN_TRI_VIEN_QLKH_HTQT"],
  "/innovation-rounds/duplicate-scan": ROUND_ADMINS,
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
  const a = pattern.split("/"),
    b = path.split("/");
  return a.length === b.length && a.every((seg, i) => seg.startsWith(":") || seg === b[i]);
};

/** Trang thuộc phân hệ Sáng kiến. Trang còn lại (hồ sơ cá nhân, quản trị hệ thống…) dùng chung. */
export const isInnovationPath = (p: string): boolean =>
  p === "/dashboard" ||
  p.startsWith("/innovations") ||
  p.startsWith("/faculty/") ||
  p.startsWith("/innovation-rounds") ||
  p.startsWith("/templates") ||
  p.startsWith("/university/") ||
  p.startsWith("/councils") ||
  p === "/admin/innovations" ||
  p === "/council/scoring" ||
  p === "/council/evaluations";

/** Trang chủ sau đăng nhập. */
export const moduleHome = (): string => "/dashboard";

/** Người dùng có mở được `path` không (bỏ qua query string). Trang không bảo vệ thì mọi người đã đăng nhập của phân hệ đều mở được. */
export function canAccessPath(user: UserResponse | null | undefined, path: string): boolean {
  const roles = user?.roles?.map((r) => r.name) ?? [];
  const clean = path.split("?")[0];
  if (roles.includes("ADMIN")) return true;
  if (isInnovationPath(clean) && !canUseInnovation(user)) return false;
  // mẫu khớp chính xác thắng mẫu ":param" (vd. /innovation-rounds/scoring-rules so với /innovation-rounds/:subpage)
  const key = clean in ROUTE_ROLES ? clean : Object.keys(ROUTE_ROLES).find((p) => matches(p, clean));
  return !key || ROUTE_ROLES[key].some((r) => roles.includes(r));
}
