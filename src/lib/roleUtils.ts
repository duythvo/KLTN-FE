import type { UserResponse } from "@/services/user.types";

// ─── Role name constants ───────────────────────────────────────────────────────
// Khớp tên vai trò backend trả về (thống nhất 2026-11-27: mô hình 11 vai trò, xem docs/NGHIEP-VU.md)

export const ROLES = {
  /** Giảng viên — nộp sáng kiến, kê khai đánh giá (Mẫu 01) */
  GIANG_VIEN: "GIANG_VIEN",
  /** Quản trị viên Khoa (đã gộp Trưởng khoa) — mỗi khoa 1 người, là trưởng đơn vị */
  QUAN_TRI_VIEN_KHOA: "QUAN_TRI_VIEN_KHOA",
  /** Thành viên Hội đồng sáng kiến cấp Khoa */
  TV_HOI_DONG: "TV_HOI_DONG",
  /** Thư ký — phân hệ Sáng kiến */
  THU_KY: "THU_KY",
  /** Quản trị viên QLKH & HTQT — quản lý đợt / hội đồng sáng kiến cấp trường */
  QUAN_TRI_VIEN_QLKH_HTQT: "QUAN_TRI_VIEN_QLKH_HTQT",
  /** Phòng TC-HC — thường trực Thi đua - Khen thưởng */
  ADMIN_TCHC: "ADMIN_TCHC",
  /** Bí thư Chi bộ — nhận xét Đảng viên */
  BI_THU_CHI_BO: "BI_THU_CHI_BO",
  /** Thành viên Hội đồng Trường */
  TV_HOI_DONG_TRUONG: "TV_HOI_DONG_TRUONG",
  /** Chủ tịch Hội đồng Trường */
  CHU_TICH_HD_TRUONG: "CHU_TICH_HD_TRUONG",
  /** Quản trị viên hệ thống — toàn quyền hai phân hệ */
  ADMIN: "ADMIN",
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];

/** Vai trò vào được từng phân hệ (khớp PredefinedRole.INNOVATION_ROLES / EVALUATION_ROLES ở BE). */
// 2026-11-27: TV_HOI_DONG, TV_HOI_DONG_TRUONG, CHU_TICH_HD_TRUONG không còn là vai trò tài khoản — tư cách thành viên / chủ tịch
// là tạm thời theo từng hội đồng (BE kiểm theo council_member / ees_school_council_members). Giữ hằng số cho trang cũ.
const INNOVATION_ROLES: string[] = [ROLES.GIANG_VIEN, ROLES.QUAN_TRI_VIEN_KHOA, ROLES.QUAN_TRI_VIEN_QLKH_HTQT, ROLES.THU_KY];
const EVALUATION_ROLES: string[] = [ROLES.GIANG_VIEN, ROLES.QUAN_TRI_VIEN_KHOA, ROLES.ADMIN_TCHC,
  ROLES.BI_THU_CHI_BO];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Mọi vai trò: ADMIN bao gồm tất cả (giống phân cấp vai trò ở BE). */
const ALL_ROLES: string[] = Object.values(ROLES);

/** Người đăng nhập là ADMIN: bổ sung mọi vai trò vào user (một chỗ, mọi kiểm tra quyền đều thấy). */
export function withImpliedRoles(user: UserResponse): UserResponse {
  const names = (user.roles ?? []).map((r) => r.name);
  if (!names.includes(ROLES.ADMIN)) return user;
  return { ...user, roles: [...(user.roles ?? []), ...ALL_ROLES.filter((n) => !names.includes(n)).map((name) => ({ name, description: "", permissions: [] }))] };
}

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

// ─── Phân hệ ───────────────────────────────────────────────────────────────────

/** Vào được phân hệ Sáng kiến (một người nhiều vai trò thì vào được hợp các phân hệ). */
export const canUseInnovation = (user: UserResponse | null | undefined) => hasRole(user, ROLES.ADMIN, ...INNOVATION_ROLES);

/** Vào được phân hệ Đánh giá & Thi đua. */
export const canUseEvaluation = (user: UserResponse | null | undefined) => hasRole(user, ROLES.ADMIN, ...EVALUATION_ROLES);

// ─── Convenience predicates ────────────────────────────────────────────────────

export const isAdmin = (user: UserResponse | null | undefined) => hasRole(user, ROLES.ADMIN);

export const isStaff = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.GIANG_VIEN) || isAdmin(user);

export const isDeptAdmin = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA) || isAdmin(user);

export const isCouncilMember = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.TV_HOI_DONG, ROLES.TV_HOI_DONG_TRUONG, ROLES.CHU_TICH_HD_TRUONG) || isAdmin(user);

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
  council: { reviewCouncilLevel?: string | null; departmentName?: string | null; status?: string | null;
    members?: { userId?: string; personalId?: string; role?: string | null }[] | null } | null | undefined
) => {
  if (!user || !council) return false;
  if (isGlobalCouncilManager(user)) return true;
  // Chủ tịch là vai trò trong hội đồng (tạm thời), còn hiệu lực khi hội đồng chưa kết thúc / huỷ
  if (council.reviewCouncilLevel === "TRUONG") return !["COMPLETED", "CANCELLED"].includes(council.status ?? "")
    && !!council.members?.some((m) => m.role === "CHU_TICH" && (m.userId === user.id || (!!m.personalId && m.personalId === user.personalId)));
  return hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA)
    && !!user.departmentName && user.departmentName === council.departmentName;
};

/** Can create/submit innovations */
export const canCreateInnovation = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.GIANG_VIEN, ROLES.QUAN_TRI_VIEN_KHOA) || isAdmin(user);

/** Can score innovations in council */
export const canScore = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.TV_HOI_DONG, ROLES.TV_HOI_DONG_TRUONG, ROLES.CHU_TICH_HD_TRUONG) || isAdmin(user);

// ─── Phân hệ Đánh giá & Thi đua (mirror @PreAuthorize của /api/ees/v1/**) ─────

/** Lãnh đạo đơn vị (QTV khoa) — duyệt hồ sơ 01/02, ký nộp hồ sơ đơn vị */
export const isUnitLeader = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA) || isAdmin(user);

/** Nghiệp vụ đơn vị (QTV khoa) — nạp điểm tháng, theo dõi */
export const isUnitOperator = isUnitLeader;

/** Bí thư chi bộ — nhận xét Đảng viên */
export const isPartyCellMember = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.BI_THU_CHI_BO) || isAdmin(user);

/** Hội đồng Thi đua - Khen thưởng cấp Trường (TC-HC là thường trực hội đồng) */
/** Toàn trường bên Đánh giá (TC-HC, admin). Thành viên Hội đồng trường là tạm thời theo đợt — xem schoolCouncilApi.myHistory. */
export const isEmulationCouncilMember = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.ADMIN_TCHC) || isAdmin(user);

const STAFF_ROLES: string[] = [ROLES.GIANG_VIEN];
const NON_DECLARING_ROLES: string[] = [ROLES.BI_THU_CHI_BO, ROLES.ADMIN_TCHC];

/**
 * Thuộc diện kê khai đánh giá (cùng luật User.isEvaluatedStaff ở BE): có cờ isEvaluationSubject; Bí thư chi bộ và người
 * giữ vai trò cấp trường không kê khai, trừ khi kiêm Giảng viên. Tài khoản hệ thống không kê khai.
 */
export const declaresEvaluation = (user: UserResponse | null | undefined) => {
  if (!user || user.isEvaluationSubject === false) return false;
  if (hasRole(user, ...STAFF_ROLES)) return true;
  return !hasRole(user, ...NON_DECLARING_ROLES);
};

/** Phòng TC-HC — quản lý đợt, mẫu biểu, ban hành điểm tháng, xác thực lịch sử */
export const isTchcAdmin = (user: UserResponse | null | undefined) =>
  hasRole(user, ROLES.ADMIN_TCHC) || isAdmin(user);

/** Can manage users / departments — chỉ ADMIN */
export const canManageUsers = isAdmin;

// ─── Role display names (tiếng Việt) ─────────────────────────────────────────

export const ROLE_LABELS: Record<string, string> = {
  [ROLES.GIANG_VIEN]: "Giảng viên",
  [ROLES.QUAN_TRI_VIEN_KHOA]: "Quản trị viên Khoa",
  [ROLES.TV_HOI_DONG]: "Thành viên Hội đồng",
  [ROLES.THU_KY]: "Thư ký",
  [ROLES.QUAN_TRI_VIEN_QLKH_HTQT]: "Quản trị viên QLKH",
  [ROLES.TV_HOI_DONG_TRUONG]: "TV Hội đồng Trường",
  [ROLES.CHU_TICH_HD_TRUONG]: "Chủ tịch HĐ Trường",
  [ROLES.ADMIN]: "Quản trị viên Hệ thống",
  [ROLES.ADMIN_TCHC]: "Quản trị viên Phòng TCHC",
  [ROLES.BI_THU_CHI_BO]: "Bí thư Chi bộ",
};

export function getRoleLabel(roleName: string): string {
  return ROLE_LABELS[roleName] ?? roleName;
}

// Highest role first — roles come from a Set on the backend, so their order is random.
const ROLE_PRIORITY: string[] = [
  ROLES.ADMIN, ROLES.ADMIN_TCHC, ROLES.CHU_TICH_HD_TRUONG, ROLES.TV_HOI_DONG_TRUONG, ROLES.QUAN_TRI_VIEN_QLKH_HTQT,
  ROLES.QUAN_TRI_VIEN_KHOA, ROLES.BI_THU_CHI_BO, ROLES.TV_HOI_DONG, ROLES.THU_KY, ROLES.GIANG_VIEN,
];

export function getPrimaryRoleLabel(user: UserResponse | null | undefined): string {
  const names = user?.roles?.map((r) => r.name) ?? [];
  const rank = (n: string) => (ROLE_PRIORITY.indexOf(n) + 1 || ROLE_PRIORITY.length + 1);
  const top = [...names].sort((a, b) => rank(a) - rank(b))[0];
  return top ? getRoleLabel(top) : "";
}
