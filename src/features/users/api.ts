import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type { PageResponse } from "@/services/innovation.types";
import type { UserResponse, UserCreationRequest, UserUpdateRequest } from "@/services/user.types";

export const userApi = {
  /** GET /users — paginated with keyword/departmentId/roleName filters */
  getAll: (params?: {
    keyword?: string;
    departmentId?: string;
    roleName?: string;
    page?: number;
    size?: number;
  }) =>
    apiClient.get<ApiResponse<PageResponse<UserResponse>>>("/users", { params }),

  /** GET /users/{userId} */
  getById: (userId: string) =>
    apiClient.get<ApiResponse<UserResponse>>(`/users/${userId}`),

  /** GET /users/by-personal-id/{personalId} */
  getByPersonalId: (personalId: string) =>
    apiClient.get<ApiResponse<UserResponse>>(`/users/by-personal-id/${encodeURIComponent(personalId)}`),

  /** POST /users — create user */
  create: (body: UserCreationRequest) =>
    apiClient.post<ApiResponse<UserResponse>>("/users", body),

  /** PUT /users/{userId} — update user */
  update: (userId: string, body: UserUpdateRequest) =>
    apiClient.put<ApiResponse<UserResponse>>(`/users/${userId}`, body),

  /** DELETE /users/{userId} */
  remove: (userId: string) =>
    apiClient.delete<ApiResponse<string>>(`/users/${userId}`),

  /** GET /users/my-info */
  getMyInfo: () =>
    apiClient.get<ApiResponse<UserResponse>>("/users/my-info"),

  /** PUT /users/my-signature */
  updateMySignature: (signatureUrl: string) =>
    apiClient.put<ApiResponse<UserResponse>>("/users/my-signature", { signatureUrl }),
};
