import type { ApiResponse } from "./auth.types";

// ─── Quyền ───────────────────────────────────────────────────────────────────────────────

/** Quyền như API trả về */
export interface PermissionResponse {
  name: string;
  description: string;
}

/** Body cho POST /permissions */
export interface PermissionRequest {
  name: string;
  description: string;
}

// ─── Vai trò ─────────────────────────────────────────────────────────────────────────────

/** Vai trò như API trả về (kèm các quyền) */
export interface RoleResponse {
  name: string;
  description: string;
  /** Ngữ nghĩa Set — các quyền không trùng */
  permissions: PermissionResponse[];
}

/** Body cho POST /roles */
export interface RoleRequest {
  name: string;
  description: string;
  /** Ngữ nghĩa Set — danh sách tên quyền */
  permissions: string[];
}

// ─── Người dùng ──────────────────────────────────────────────────────────────────────────

/** Người dùng đầy đủ như API trả về */
export interface UserResponse {
  id: string;
  personalId: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  /** true khi người dùng chưa đặt mật khẩu */
  noPassword: boolean;
  /** Khoa của người dùng */
  departmentName?: string;
  signatureUrl?: string;
  isActive: boolean;
  /** Ngữ nghĩa Set — các vai trò không trùng */
  roles: RoleResponse[];
}

/**
 * Body cho POST /users
 * Tạo tài khoản mới.
 */
export interface UserCreationRequest {
  personalId: string;
  password: string;
  /** Phải là địa chỉ email hợp lệ */
  email: string;
  fullName: string;
  phoneNumber: string;
  roles?: string[];
  departmentId?: string;
}

/**
 * Body cho PUT /users/{userId}
 * Cập nhật một phần — chỉ gửi các trường cần đổi.
 */
export interface UserUpdateRequest {
  fullName?: string;
  email?: string;
  phoneNumber?: string;
  /** Danh sách tên vai trò gán cho người dùng */
  roles?: string[];
}

/**
 * Body cho POST /users/create-password
 * Cho người dùng chưa có mật khẩu (noPassword === true) đặt mật khẩu.
 * Mật khẩu tối thiểu 6 ký tự.
 */
export interface PasswordCreationRequest {
  /** tối thiểu 6 ký tự */
  password: string;
}

/**
 * Body cho PUT /users/change-password
 * Cho người đã đăng nhập đổi mật khẩu hiện tại.
 */
export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
}

// ─── Kiểu response API đặt sẵn ─────────────────────────────────────────────────────

/** Response đầy đủ của GET /users/{userId}, PUT /users/{userId}, POST /users */
export type ApiUserResponse = ApiResponse<UserResponse>;

/** Response đầy đủ của GET /users (danh sách không phân trang) */
export type ApiUserListResponse = ApiResponse<UserResponse[]>;

/** Response đầy đủ của DELETE /users/{userId} */
export type ApiStringResponse = ApiResponse<string>;

/** Response đầy đủ của GET /roles */
export type ApiRoleListResponse = ApiResponse<RoleResponse[]>;

/** Response đầy đủ của POST /roles */
export type ApiRoleResponse = ApiResponse<RoleResponse>;

/** Response đầy đủ của GET /permissions */
export type ApiPermissionListResponse = ApiResponse<PermissionResponse[]>;

/** Response đầy đủ của POST /permissions */
export type ApiPermissionResponse = ApiResponse<PermissionResponse>;
