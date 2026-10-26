import type { UserResponse } from "./user.types";

/**
 * Generic API response wrapper matching the backend's ApiResponse<T> shape.
 * Every endpoint returns { code, message, result }.
 */
export interface ApiResponse<T> {
  code: number;
  message: string;
  result: T;
}

/**
 * Pagination query parameters.
 * Attach to any list request as URL search params.
 * The backend /users endpoint does not yet expose page/limit params,
 * but this interface is the standard contract for all future paginated calls.
 */
export interface PaginationParams {
  page: number;
  limit: number;
}

/**
 * Wraps paginated list results alongside pagination metadata.
 * Use with ApiResponse<PaginatedResult<UserResponse>> etc. when
 * the backend returns page-level metadata alongside the data array.
 */
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ─── Authentication Requests ────────────────────────────────────────────────

/**
 * POST /auth/token
 * Authenticates the user and returns an access token.
 */
export interface AuthenticationRequest {
  /** Employee/student personal ID */
  personalId: string;
  password: string;
}

/**
 * POST /auth/refresh
 * Provides a valid JWT to obtain a fresh token.
 */
export interface RefreshRequest {
  token: string;
}

/**
 * POST /auth/logout
 * Invalidates the provided JWT on the server side.
 */
export interface LogoutRequest {
  token: string;
}

/**
 * POST /auth/introspect
 * Checks whether a given JWT is still valid.
 */
export interface IntrospectRequest {
  token: string;
}

// ─── Authentication Responses ────────────────────────────────────────────────

/**
 * The `result` payload returned by POST /auth/token and POST /auth/refresh.
 */
export interface AuthenticationResponse {
  token: string;
  authenticated: boolean;
  user?: UserResponse;
}

/**
 * The `result` payload returned by POST /auth/introspect.
 */
export interface IntrospectResponse {
  valid: boolean;
}

// ─── Typed API Response aliases ──────────────────────────────────────────────

/** Full response shape for POST /auth/token and POST /auth/refresh */
export type ApiAuthenticationResponse = ApiResponse<AuthenticationResponse>;

/** Full response shape for POST /auth/introspect */
export type ApiIntrospectResponse = ApiResponse<IntrospectResponse>;

/** Full response shape for POST /auth/logout (result is void/null) */
export type ApiVoidResponse = ApiResponse<null | undefined>;
