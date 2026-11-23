import type { UserResponse } from "@/services/user.types";

// ─── Role name constants ───────────────────────────────────────────────────────
// These match the exact role name strings returned by the backend API

export const ROLES = {
  /** Giảng viên — standard staff, can create/submit innovations */
  GIANG_VIEN: "GIANG_VIEN",
  /** Quản trị viên Khoa — dept admin */
  QUAN_TRI_VIEN_KHOA: "QUAN_TRI_VIEN_KHOA",
  /** Trưởng Khoa — dept head */
  TRUONG_KHOA: "TRUONG_KHOA",
  /** Thành viên Hội đồng (khoa level) */
  TV_HOI_DONG: "TV_HOI_DONG",
  /** Thư ký Hội đồng */
  THU_KY: "THU_KY",
  /** Quản trị viên QLKH & HTQT — manages university-level rounds/councils */
  QUAN_TRI_VIEN_QLKH_HTQT: "QUAN_TRI_VIEN_QLKH_HTQT",
  /** Thành viên Hội đồng Trường */
  TV_HOI_DONG_TRUONG: "TV_HOI_DONG_TRUONG",
  /** Chủ tịch Hội đồng Trường */
  CHU_TICH_HD_TRUONG: "CHU_TICH_HD_TRUONG",
  /** Quản trị viên hệ thống — super admin */
  QUAN_TRI_VIEN_HE_THONG: "QUAN_TRI_VIEN_HE_THONG",
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Extract the list of role name strings from a UserResponse */
export function getUserRoleNames(user: UserResponse | null | undefined): string[] {
  if (!user?.roles) return [];
  return user.roles.map((r) => r.name);
}

/** Check if a user has at least one of the provided roles */
export function hasRole(
  user: UserResponse | null | undefined,
  ...roles: string[]
): boolean {
  const userRoles = getUserRoleNames(user);
  return roles.some((r) => userRoles.includes(r));
}

/** Check if the user has ALL of the provided roles */
export function hasAllRoles(
  user: UserResponse | null | undefined,
  ...roles: string[]
): boolean {
  const userRoles = getUserRoleNames(user);
  return roles.every((r) => userRoles.includes(r));
}

// ─── Convenience predicates ────────────────────────────────────────────────────

export const isAdmin = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_HE_THONG, "ADMIN");

export const isStaff = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.GIANG_VIEN) || isAdmin(user);

export const isDeptAdmin = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA) || isAdmin(user);

export const isDeptHead = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.TRUONG_KHOA) || isAdmin(user);

export const isCouncilMember = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.TV_HOI_DONG, ROLES.TV_HOI_DONG_TRUONG, ROLES.CHU_TICH_HD_TRUONG, ROLES.THU_KY) || isAdmin(user);

export const isUniversityAdmin = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/** Can manage innovation rounds (create, edit) */
export const canManageRounds = (user: UserResponse | null | undefined) =>
  hasRole(
    user,
    ROLES.QUAN_TRI_VIEN_QLKH_HTQT,
    ROLES.QUAN_TRI_VIEN_HE_THONG,
    "ADMIN"
  ) || isAdmin(user);

/** Can manage document templates */
export const canManageTemplates = (user: UserResponse | null | undefined) =>
  hasRole(
    user,
    ROLES.QUAN_TRI_VIEN_QLKH_HTQT,
    ROLES.QUAN_TRI_VIEN_HE_THONG,
    "ADMIN"
  ) || isAdmin(user);

/** Can manage councils */
export const canManageCouncils = (user: UserResponse | null | undefined) =>
  hasRole(
    user,
    ROLES.QUAN_TRI_VIEN_KHOA,
    ROLES.QUAN_TRI_VIEN_QLKH_HTQT,
    ROLES.QUAN_TRI_VIEN_HE_THONG,
    "ADMIN"
  ) || isAdmin(user);

/** Global council managers on the backend (manage any council). */
const isGlobalCouncilManager = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_HE_THONG, ROLES.QUAN_TRI_VIEN_QLKH_HTQT, "ADMIN");

/**
 * Who may create a council of the given level (mirrors POST /api/councils/department|university).
 * Khoa: system admin, or faculty head/admin (own department only). Trường: system admin, QLKH, school council chair.
 */
export const canCreateCouncil = (user: UserResponse | null | undefined, level: "KHOA" | "TRUONG") =>
  level === "KHOA"
    ? hasRole(user, ROLES.QUAN_TRI_VIEN_HE_THONG, "ADMIN", ROLES.TRUONG_KHOA, ROLES.QUAN_TRI_VIEN_KHOA)
    : hasRole(user, ROLES.QUAN_TRI_VIEN_HE_THONG, "ADMIN", ROLES.QUAN_TRI_VIEN_QLKH_HTQT, ROLES.CHU_TICH_HD_TRUONG);

/** Can create a council of at least one level. */
export const canCreateAnyCouncil = (user: UserResponse | null | undefined) =>
  canCreateCouncil(user, "KHOA") || canCreateCouncil(user, "TRUONG");

/**
 * Who may manage (members, assignments, completion) a specific council — mirrors the backend's assertCanManage.
 * Khoa: global managers, or faculty head/admin of the same department. Trường: global managers or the school council chair.
 */
export const canManageCouncil = (
  user: UserResponse | null | undefined,
  council: { reviewCouncilLevel?: string | null; departmentName?: string | null } | null | undefined
) => {
  if (!user || !council) return false;
  if (isGlobalCouncilManager(user)) return true;
  if (council.reviewCouncilLevel === "TRUONG") return hasRole(user, ROLES.CHU_TICH_HD_TRUONG);
  return hasRole(user, ROLES.TRUONG_KHOA, ROLES.QUAN_TRI_VIEN_KHOA)
    && !!user.departmentName && user.departmentName === council.departmentName;
};

/** Can create/submit innovations */
export const canCreateInnovation = (user: UserResponse | null | undefined) =>
  hasRole(
    user,
    ROLES.GIANG_VIEN,
    ROLES.QUAN_TRI_VIEN_KHOA,
    ROLES.TRUONG_KHOA,
    ROLES.QUAN_TRI_VIEN_HE_THONG,
    "ADMIN"
  ) || isAdmin(user);

/** Can score innovations in council */
export const canScore = (user: UserResponse | null | undefined) =>
  hasRole(
    user,
    ROLES.TV_HOI_DONG,
    ROLES.TV_HOI_DONG_TRUONG,
    ROLES.CHU_TICH_HD_TRUONG,
    ROLES.THU_KY,
    ROLES.QUAN_TRI_VIEN_HE_THONG,
    "ADMIN"
  ) || isAdmin(user);

// ─── Phân hệ Đánh giá & Thi đua (mirror @PreAuthorize của /api/ees/v1/**) ─────

/** Lãnh đạo đơn vị — duyệt hồ sơ 01/02, ký nộp hồ sơ đơn vị */
export const isUnitLeader = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.TRUONG_KHOA, "TRUONG_DON_VI") || isAdmin(user);

/** Nghiệp vụ đơn vị — lãnh đạo + thư ký / QTV Khoa (nhập hộ, họp bình xét, nạp điểm tháng) */
export const isUnitOperator = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.TRUONG_KHOA, "TRUONG_DON_VI", ROLES.QUAN_TRI_VIEN_KHOA, ROLES.THU_KY) || isAdmin(user);

/** Bí thư / Chi ủy viên — nhận xét Đảng viên */
export const isPartyCellMember = (user: UserResponse | null | undefined) =>
  hasRole(user, "BI_THU_CHI_BO", "CHI_UY_VIEN") || isAdmin(user);

/** Hội đồng Thi đua - Khen thưởng cấp Trường (TC-HC là thường trực hội đồng) */
export const isEmulationCouncilMember = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.CHU_TICH_HD_TRUONG, ROLES.TV_HOI_DONG_TRUONG, "ADMIN_TCHC") || isAdmin(user);

/** Phòng TC-HC — quản lý đợt, mẫu biểu, ban hành điểm tháng, xác thực lịch sử */
/**
 * Thuộc diện kê khai đánh giá (cùng luật User.isEvaluatedStaff ở BE): không phải người chỉ giữ vai trò cấp trường
 * (TC-HC / Hội đồng trường, trừ khi kiêm Giảng viên) và không phải Bí thư chi bộ (tạm thời không kê khai — 2026-11-23).
 */
export const declaresEvaluation = (user: UserResponse | null | undefined) => {
  if (!user) return false;
  if (hasRole(user, "BI_THU_CHI_BO")) return false;
  return !(hasRole(user, "ADMIN_TCHC", ROLES.TV_HOI_DONG_TRUONG, ROLES.CHU_TICH_HD_TRUONG, "HOI_DONG_THI_DUA_TRUONG") && !hasRole(user, ROLES.GIANG_VIEN));
};

export const isTchcAdmin = (user: UserResponse | null | undefined) =>
  hasRole(user, "ADMIN_TCHC") || isAdmin(user);

/** Can manage users */
export const canManageUsers = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_HE_THONG, "ADMIN") || isAdmin(user);

// ─── Role display names (tiếng Việt) ─────────────────────────────────────────

export const ROLE_LABELS: Record<string, string> = {
  [ROLES.GIANG_VIEN]: "Giảng viên",
  [ROLES.QUAN_TRI_VIEN_KHOA]: "Quản trị viên Khoa",
  [ROLES.TRUONG_KHOA]: "Trưởng Khoa",
  [ROLES.TV_HOI_DONG]: "Thành viên Hội đồng",
  [ROLES.THU_KY]: "Thư ký Hội đồng",
  [ROLES.QUAN_TRI_VIEN_QLKH_HTQT]: "Quản trị viên QLKH",
  [ROLES.TV_HOI_DONG_TRUONG]: "TV Hội đồng Trường",
  [ROLES.CHU_TICH_HD_TRUONG]: "Chủ tịch HĐ Trường",
  [ROLES.QUAN_TRI_VIEN_HE_THONG]: "Quản trị viên Hệ thống",
  ADMIN: "Quản trị viên Hệ thống",
  ADMIN_TCHC: "Quản trị viên Phòng TCHC",
  TRUONG_DON_VI: "Trưởng đơn vị",
  THU_KY_DON_VI: "Thư ký đơn vị",
  BI_THU_CHI_BO: "Bí thư Chi bộ",
  CHI_UY_VIEN: "Chi ủy viên",
  USER: "Người dùng",
};

export function getRoleLabel(roleName: string): string {
  return ROLE_LABELS[roleName] ?? roleName;
}

// Highest role first — roles come from a Set on the backend, so their order is random.
const ROLE_PRIORITY = [
  "ADMIN", ROLES.QUAN_TRI_VIEN_HE_THONG, "ADMIN_TCHC", ROLES.CHU_TICH_HD_TRUONG, ROLES.TV_HOI_DONG_TRUONG,
  ROLES.QUAN_TRI_VIEN_QLKH_HTQT, ROLES.TRUONG_KHOA, "TRUONG_DON_VI", ROLES.QUAN_TRI_VIEN_KHOA, "BI_THU_CHI_BO",
  "CHI_UY_VIEN", ROLES.THU_KY, "THU_KY_DON_VI", ROLES.TV_HOI_DONG, ROLES.GIANG_VIEN, "USER",
];

export function getPrimaryRoleLabel(user: UserResponse | null | undefined): string {
  const names = user?.roles?.map((r) => r.name) ?? [];
  const rank = (n: string) => (ROLE_PRIORITY.indexOf(n) + 1 || ROLE_PRIORITY.length + 1);
  const top = [...names].sort((a, b) => rank(a) - rank(b))[0];
  return top ? getRoleLabel(top) : "";
}
