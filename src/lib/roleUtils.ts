import type { UserResponse } from "@/services/user.types";

// ─── Hằng tên vai trò ──────────────────────────────────────────────────────────────
// Khớp tên vai trò backend trả về (thống nhất 2026-11-27: mô hình 11 vai trò, xem docs/NGHIEP-VU.md)

/** Tên các vai trò tài khoản. */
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

/** Tên vai trò tài khoản. */
export type RoleName = (typeof ROLES)[keyof typeof ROLES];

/** Vai trò vào được phân hệ Sáng kiến (khớp PredefinedRole.INNOVATION_ROLES ở BE). */
// 2026-11-27: TV_HOI_DONG không còn là vai trò tài khoản — thành viên / chủ tịch là tạm thời theo từng hội đồng (council_member).
const INNOVATION_ROLES: string[] = [
  ROLES.GIANG_VIEN,
  ROLES.QUAN_TRI_VIEN_KHOA,
  ROLES.QUAN_TRI_VIEN_QLKH_HTQT,
  ROLES.THU_KY,
];

// ─── Hàm hỗ trợ ──────────────────────────────────────────────────────────────────────────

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

/** Lấy danh sách tên vai trò từ UserResponse */
export function getUserRoleNames(user: UserResponse | null | undefined): string[] {
  if (!user?.roles) return [];
  return user.roles.map((r) => r.name);
}

/** Người dùng có ít nhất một trong các vai trò */
export function hasRole(user: UserResponse | null | undefined, ...roles: string[]): boolean {
  const userRoles = getUserRoleNames(user);
  return roles.some((r) => userRoles.includes(r));
}

/** Người dùng có TẤT CẢ các vai trò */
export function hasAllRoles(user: UserResponse | null | undefined, ...roles: string[]): boolean {
  const userRoles = getUserRoleNames(user);
  return roles.every((r) => userRoles.includes(r));
}

// ─── Phân hệ ───────────────────────────────────────────────────────────────────

/** Vào được phân hệ Sáng kiến. */
export const canUseInnovation = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.ADMIN, ...INNOVATION_ROLES);

// ─── Hàm kiểm tra tiện dụng ──────────────────────────────────────────────────────────────

/** Là quản trị hệ thống. */
export const isAdmin = (user: UserResponse | null | undefined) => hasRole(user, ROLES.ADMIN);

/** Là giảng viên (hoặc admin). */
export const isStaff = (user: UserResponse | null | undefined) => hasRole(user, ROLES.GIANG_VIEN) || isAdmin(user);

/** Là quản trị viên khoa (hoặc admin). */
export const isDeptAdmin = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA) || isAdmin(user);

/** Có vai trò thành viên hội đồng cũ (hoặc admin). */
export const isCouncilMember = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.TV_HOI_DONG) || isAdmin(user);

/** Là Phòng QLKH (hoặc admin). */
export const isUniversityAdmin = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/** Được quản lý đợt sáng kiến (tạo, sửa) */
export const canManageRounds = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/** Được quản lý biểu mẫu */
export const canManageTemplates = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/** Được quản lý hội đồng */
export const canManageCouncils = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/** Người quản lý hội đồng toàn cục ở backend (quản lý mọi hội đồng). */
const isGlobalCouncilManager = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT) || isAdmin(user);

/**
 * Ai được lập hội đồng ở cấp cho trước (giống POST /api/councils/department|university).
 * Khoa: admin, hoặc QTV khoa (chỉ khoa mình). Trường: admin, QLKH, chủ tịch hội đồng Trường.
 */
export const canCreateCouncil = (user: UserResponse | null | undefined, level: "KHOA" | "TRUONG") =>
  level === "KHOA"
    ? hasRole(user, ROLES.ADMIN, ROLES.QUAN_TRI_VIEN_KHOA)
    : hasRole(user, ROLES.ADMIN, ROLES.QUAN_TRI_VIEN_QLKH_HTQT);

/** Lập được hội đồng ở ít nhất một cấp. */
export const canCreateAnyCouncil = (user: UserResponse | null | undefined) =>
  canCreateCouncil(user, "KHOA") || canCreateCouncil(user, "TRUONG");

/**
 * Ai được quản lý (thành viên, phân công, đóng) một hội đồng cụ thể — giống assertCanManage của backend.
 * Khoa: người quản lý toàn cục, hoặc QTV khoa cùng khoa. Trường: người quản lý toàn cục hoặc chủ tịch hội đồng Trường.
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

/** Được tạo / nộp sáng kiến */
export const canCreateInnovation = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.GIANG_VIEN, ROLES.QUAN_TRI_VIEN_KHOA) || isAdmin(user);

/** Được chấm sáng kiến trong hội đồng */
export const canScore = (user: UserResponse | null | undefined) => hasRole(user, ROLES.TV_HOI_DONG) || isAdmin(user);

/** Can manage users / departments — chỉ ADMIN */
export const canManageUsers = isAdmin;

// ─── Role display names (tiếng Việt) ─────────────────────────────────────────

/** Tên hiển thị các vai trò. */
export const ROLE_LABELS: Record<string, string> = {
  [ROLES.GIANG_VIEN]: "Giảng viên",
  [ROLES.QUAN_TRI_VIEN_KHOA]: "Quản trị viên Khoa",
  [ROLES.TV_HOI_DONG]: "Thành viên Hội đồng",
  [ROLES.THU_KY]: "Thư ký",
  [ROLES.QUAN_TRI_VIEN_QLKH_HTQT]: "Quản trị viên QLKH",
  [ROLES.ADMIN]: "Quản trị viên Hệ thống",
};

/** Tên hiển thị của một vai trò. */
export function getRoleLabel(roleName: string): string {
  return ROLE_LABELS[roleName] ?? roleName;
}

// Vai trò cao nhất trước — backend trả vai trò từ một Set nên thứ tự ngẫu nhiên.
const ROLE_PRIORITY: string[] = [
  ROLES.ADMIN,
  ROLES.QUAN_TRI_VIEN_QLKH_HTQT,
  ROLES.QUAN_TRI_VIEN_KHOA,
  ROLES.TV_HOI_DONG,
  ROLES.THU_KY,
  ROLES.GIANG_VIEN,
];

/** Tên vai trò cao nhất của người dùng. */
export function getPrimaryRoleLabel(user: UserResponse | null | undefined): string {
  const names = user?.roles?.map((r) => r.name) ?? [];
  const rank = (n: string) => ROLE_PRIORITY.indexOf(n) + 1 || ROLE_PRIORITY.length + 1;
  const top = [...names].sort((a, b) => rank(a) - rank(b))[0];
  return top ? getRoleLabel(top) : "";
}
