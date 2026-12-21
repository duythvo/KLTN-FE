import type { UserResponse } from "@/services/user.types";

// ─── Role name constants ───────────────────────────────────────────────────────
// Khớp tên vai trò backend trả về (thống nhất 2026-11-27: mô hình 11 vai trò, xem docs/NGHIEP-VU.md)

export const ROLES = {
  /** Giảng viên — nộp sáng kiến */
  GIANG_VIEN: "GIANG_VIEN",
  /** Quản trị viên Khoa (đã gộp Trưởng khoa) — mỗi khoa 1 người, là trưởng đơn vị */
  QUAN_TRI_VIEN_KHOA: "QUAN_TRI_VIEN_KHOA",
  /** Thành viên Hội đồng sáng kiến cấp Khoa */
  TV_HOI_DONG: "TV_HOI_DONG",
  /** Thư ký — phân hệ Sáng kiến */
  THU_KY: "THU_KY",
  /** Quản trị viên QLKH & HTQT — quản lý đợt / hội đồng sáng kiến cấp trường */
  QUAN_TRI_VIEN_QLKH_HTQT: "QUAN_TRI_VIEN_QLKH_HTQT",
  /** Quản trị viên hệ thống — toàn quyền */
  ADMIN: "ADMIN",
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];

/** Vai trò vào được phân hệ Sáng kiến (khớp PredefinedRole.INNOVATION_ROLES ở BE). */
// 2026-11-27: TV_HOI_DONG không còn là vai trò tài khoản — thành viên / chủ tịch là tạm thời theo từng hội đồng (council_member).
const INNOVATION_ROLES: string[] = [
  ROLES.GIANG_VIEN,
  ROLES.QUAN_TRI_VIEN_KHOA,
  ROLES.QUAN_TRI_VIEN_QLKH_HTQT,
  ROLES.THU_KY,
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Mọi vai trò: ADMIN bao gồm tất cả (giống phân cấp vai trò ở BE). */
const ALL_ROLES: string[] = Object.values(ROLES);

/** Người đăng nhập là ADMIN: bổ sung mọi vai trò vào user (một chỗ, mọi kiểm tra quyền đều thấy). */
export function withImpliedRoles(user: UserResponse): UserResponse {
  const names = (user.roles ?? []).map((r) => r.name);
  if (!names.includes(ROLES.ADMIN)) return user;
  return {
    ...user,
    roles: [
      ...(user.roles ?? []),
      ...ALL_ROLES.filter((n) => !names.includes(n)).map((name) => ({ name, description: "", permissions: [] })),
    ],
  };
}

/** Extract the list of role name strings from a UserResponse */
export function getUserRoleNames(user: UserResponse | null | undefined): string[] {
  if (!user?.roles) return [];
  return user.roles.map((r) => r.name);
}

/** Check if a user has at least one of the provided roles */
export function hasRole(user: UserResponse | null | undefined, ...roles: string[]): boolean {
  const userRoles = getUserRoleNames(user);
  return roles.some((r) => userRoles.includes(r));
}

/** Check if the user has ALL of the provided roles */
export function hasAllRoles(user: UserResponse | null | undefined, ...roles: string[]): boolean {
  const userRoles = getUserRoleNames(user);
  return roles.every((r) => userRoles.includes(r));
}

// ─── Phân hệ ───────────────────────────────────────────────────────────────────

/** Vào được phân hệ Sáng kiến. */
export const canUseInnovation = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.ADMIN, ...INNOVATION_ROLES);

// ─── Convenience predicates ────────────────────────────────────────────────────

export const isAdmin = (user: UserResponse | null | undefined) => hasRole(user, ROLES.ADMIN);

export const isStaff = (user: UserResponse | null | undefined) => hasRole(user, ROLES.GIANG_VIEN) || isAdmin(user);

export const isDeptAdmin = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA) || isAdmin(user);

export const isCouncilMember = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.TV_HOI_DONG) || isAdmin(user);

export const isUniversityAdmin = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/** Can manage innovation rounds (create, edit) */
export const canManageRounds = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/** Can manage document templates */
export const canManageTemplates = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/** Can manage councils */
export const canManageCouncils = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/** Global council managers on the backend (manage any council). */
const isGlobalCouncilManager = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/**
 * Who may create a council of the given level (mirrors POST /api/councils/department|university).
 * Khoa: admin, or QTV khoa (own department only). Trường: admin, QLKH, school council chair.
 */
export const canCreateCouncil = (user: UserResponse | null | undefined, level: "KHOA" | "TRUONG") =>
  level === "KHOA"
    ? hasRole(user, ROLES.ADMIN, ROLES.QUAN_TRI_VIEN_KHOA)
    : hasRole(user, ROLES.ADMIN, ROLES.QUAN_TRI_VIEN_QLKH_HTQT);

/** Can create a council of at least one level. */
export const canCreateAnyCouncil = (user: UserResponse | null | undefined) =>
  canCreateCouncil(user, "KHOA") || canCreateCouncil(user, "TRUONG");

/**
 * Who may manage (members, assignments, completion) a specific council — mirrors the backend's assertCanManage.
 * Khoa: global managers, or QTV khoa of the same department. Trường: global managers or the school council chair.
 */
export const canManageCouncil = (
  user: UserResponse | null | undefined,
  council:
    | {
        reviewCouncilLevel?: string | null;
        departmentName?: string | null;
        status?: string | null;
        members?: { userId?: string; personalId?: string; role?: string | null }[] | null;
      }
    | null
    | undefined,
) => {
  if (!user || !council) return false;
  if (isGlobalCouncilManager(user)) return true;
  // Chủ tịch là vai trò trong hội đồng (tạm thời), còn hiệu lực khi hội đồng chưa kết thúc / huỷ
  if (council.reviewCouncilLevel === "TRUONG")
    return (
      !["COMPLETED", "CANCELLED"].includes(council.status ?? "") &&
      !!council.members?.some(
        (m) => m.role === "CHU_TICH" && (m.userId === user.id || (!!m.personalId && m.personalId === user.personalId)),
      )
    );
  return (
    hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA) && !!user.departmentName && user.departmentName === council.departmentName
  );
};

/** Can create/submit innovations */
export const canCreateInnovation = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.GIANG_VIEN, ROLES.QUAN_TRI_VIEN_KHOA) || isAdmin(user);

/** Can score innovations in council */
export const canScore = (user: UserResponse | null | undefined) => hasRole(user, ROLES.TV_HOI_DONG) || isAdmin(user);

/** Can manage users / departments — chỉ ADMIN */
export const canManageUsers = isAdmin;

// ─── Role display names (tiếng Việt) ─────────────────────────────────────────

export const ROLE_LABELS: Record<string, string> = {
  [ROLES.GIANG_VIEN]: "Giảng viên",
  [ROLES.QUAN_TRI_VIEN_KHOA]: "Quản trị viên Khoa",
  [ROLES.TV_HOI_DONG]: "Thành viên Hội đồng",
  [ROLES.THU_KY]: "Thư ký",
  [ROLES.QUAN_TRI_VIEN_QLKH_HTQT]: "Quản trị viên QLKH",
  [ROLES.ADMIN]: "Quản trị viên Hệ thống",
};

export function getRoleLabel(roleName: string): string {
  return ROLE_LABELS[roleName] ?? roleName;
}

// Highest role first — roles come from a Set on the backend, so their order is random.
const ROLE_PRIORITY: string[] = [
  ROLES.ADMIN,
  ROLES.QUAN_TRI_VIEN_QLKH_HTQT,
  ROLES.QUAN_TRI_VIEN_KHOA,
  ROLES.TV_HOI_DONG,
  ROLES.THU_KY,
  ROLES.GIANG_VIEN,
];

export function getPrimaryRoleLabel(user: UserResponse | null | undefined): string {
  const names = user?.roles?.map((r) => r.name) ?? [];
  const rank = (n: string) => ROLE_PRIORITY.indexOf(n) + 1 || ROLE_PRIORITY.length + 1;
  const top = [...names].sort((a, b) => rank(a) - rank(b))[0];
  return top ? getRoleLabel(top) : "";
}
