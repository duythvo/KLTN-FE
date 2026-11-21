import type { ApiResponse } from "./auth.types";

// ─── Permission ───────────────────────────────────────────────────────────────

/** Permission entity as returned by the API */
export interface PermissionResponse {
  name: string;
  description: string;
}

/** Request body for POST /permissions */
export interface PermissionRequest {
  name: string;
  description: string;
}

// ─── Role ─────────────────────────────────────────────────────────────────────

/** Role entity as returned by the API (includes its permissions) */
export interface RoleResponse {
  name: string;
  description: string;
  /** Set semantics — unique permission entries */
  permissions: PermissionResponse[];
}

/** Request body for POST /roles */
export interface RoleRequest {
  name: string;
  description: string;
  /** Set semantics — list of permission name strings */
  permissions: string[];
}

// ─── User ─────────────────────────────────────────────────────────────────────

/** Full user entity as returned by the API */
export interface UserResponse {
  id: string;
  personalId: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  /** true when the user has not yet set a password */
  noPassword: boolean;
  /** Department the user belongs to */
  departmentName?: string;
  signatureUrl?: string;
  isManager?: boolean;
  isPartyMember?: boolean;
  partyCellId?: string;
  /** Thuộc diện đánh giá viên chức (false = tài khoản hệ thống: không kê khai, không tính vào số liệu đơn vị). */
  isEvaluationSubject?: boolean;
  /** yyyy-MM-dd */
  hireDate?: string;
  isActive: boolean;
  /** Set semantics — unique role entries */
  roles: RoleResponse[];
}

/**
 * Request body for POST /users
 * Creates a new user account.
 */
export interface UserCreationRequest {
  personalId: string;
  password: string;
  /** Must be a valid email address */
  email: string;
  fullName: string;
  phoneNumber: string;
  roles?: string[];
  departmentId?: string;
}

/**
 * Request body for PUT /users/{userId}
 * Partial update — only send the fields that should change.
 */
export interface UserUpdateRequest {
  fullName?: string;
  email?: string;
  phoneNumber?: string;
  /** Array of role name strings to assign to the user */
  roles?: string[];
  /** Admin only (evaluation module). Omit to keep; partyCellId "" removes the party cell. */
  isManager?: boolean;
  isPartyMember?: boolean;
  partyCellId?: string;
  /** Thuộc diện đánh giá viên chức (false = tài khoản hệ thống: không kê khai, không tính vào số liệu đơn vị). */
  isEvaluationSubject?: boolean;
  /** yyyy-MM-dd */
  hireDate?: string;
}

/** A party cell (Chi bộ); members are assigned on the user account. */
export interface PartyCell {
  id: string;
  code: string;
  name: string;
  description?: string;
  secretaryId?: string;
}

export interface PartyCellRequest {
  code: string;
  name: string;
  description?: string;
  secretaryId?: string;
}

/**
 * Request body for POST /users/create-password
 * Allows a user who has no password (noPassword === true) to set one.
 * Password must be at least 6 characters.
 */
export interface PasswordCreationRequest {
  /** min: 6 characters */
  password: string;
}

/**
 * Request body for PUT /users/change-password
 * Allows an authenticated user to change their current password.
 */
export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
}

// ─── Typed API Response aliases ───────────────────────────────────────────────

/** Full response shape for GET /users/{userId}, PUT /users/{userId}, POST /users */
export type ApiUserResponse = ApiResponse<UserResponse>;

/** Full response shape for GET /users (non-paginated list) */
export type ApiUserListResponse = ApiResponse<UserResponse[]>;

/** Full response shape for DELETE /users/{userId} */
export type ApiStringResponse = ApiResponse<string>;

/** Full response shape for GET /roles */
export type ApiRoleListResponse = ApiResponse<RoleResponse[]>;

/** Full response shape for POST /roles */
export type ApiRoleResponse = ApiResponse<RoleResponse>;

/** Full response shape for GET /permissions */
export type ApiPermissionListResponse = ApiResponse<PermissionResponse[]>;

/** Full response shape for POST /permissions */
export type ApiPermissionResponse = ApiResponse<PermissionResponse>;
