import type { UserResponse } from "./user.types";

/**
 * Khung response chung của API, giống ApiResponse<T> ở backend.
 * Mọi endpoint trả về { code, message, result }.
 */
export interface ApiResponse<T> {
  code: number;
  message: string;
  result: T;
}

/**
 * Tham số phân trang.
 * Gắn vào request danh sách dưới dạng URL search params.
 * Hợp đồng chuẩn cho các request danh sách có phân trang.
 */
export interface PaginationParams {
  page: number;
  limit: number;
}

/**
 * Gói kết quả danh sách kèm metadata phân trang.
 * Dùng với ApiResponse<PaginatedResult<UserResponse>> v.v. khi
 * backend trả metadata trang cùng mảng dữ liệu.
 */
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ─── Request xác thực ────────────────────────────────────────────────────────────────────

/**
 * POST /auth/token
 * Xác thực người dùng và trả về access token.
 */
export interface AuthenticationRequest {
  /** Mã nhân sự / mã sinh viên */
  personalId: string;
  password: string;
}

/**
 * POST /auth/refresh
 * Gửi một JWT hợp lệ để lấy token mới.
 */
export interface RefreshRequest {
  token: string;
}

/**
 * POST /auth/logout
 * Thu hồi JWT ở phía server.
 */
export interface LogoutRequest {
  token: string;
}

/**
 * POST /auth/introspect
 * Kiểm tra JWT còn hiệu lực không.
 */
export interface IntrospectRequest {
  token: string;
}

// ─── Response xác thực ───────────────────────────────────────────────────────────────────

/**
 * Phần `result` của POST /auth/token và POST /auth/refresh.
 */
export interface AuthenticationResponse {
  token: string;
  authenticated: boolean;
  user?: UserResponse;
}

/**
 * Phần `result` của POST /auth/introspect.
 */
export interface IntrospectResponse {
  valid: boolean;
}

// ─── Kiểu response API đặt sẵn ─────────────────────────────────────────────────────

/** Response đầy đủ của POST /auth/token và POST /auth/refresh */
export type ApiAuthenticationResponse = ApiResponse<AuthenticationResponse>;

/** Response đầy đủ của POST /auth/introspect */
export type ApiIntrospectResponse = ApiResponse<IntrospectResponse>;

/** Response đầy đủ của POST /auth/logout (result là void/null) */
export type ApiVoidResponse = ApiResponse<null | undefined>;
