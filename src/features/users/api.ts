import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type { PageResponse } from "@/services/innovation.types";
import type { UserResponse, UserCreationRequest, UserUpdateRequest } from "@/services/user.types";

/** Kết quả nhập người dùng từ Excel (POST /admin/users/import). */
export interface UserImportResult {
  total: number;
  created: number;
  createdIds: string[];
  errors: { row: number; personalId: string; message: string }[];
}

/** API người dùng. */
export const userApi = {
  /** POST /admin/users/import — nhập nhanh tài khoản từ file Excel (.xlsx) */
  importExcel: (file: File, defaultPassword?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (defaultPassword) form.append("defaultPassword", defaultPassword);
    return apiClient.post<ApiResponse<UserImportResult>>("/admin/users/import", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  /** GET /admin/users/import/template — file Excel mẫu */
  importTemplate: () => apiClient.get<Blob>("/admin/users/import/template", { responseType: "blob" }),

  /** GET /users — có phân trang, lọc theo keyword/departmentId/roleName */
  getAll: (params?: { keyword?: string; departmentId?: string; roleName?: string; page?: number; size?: number }) =>
    apiClient.get<ApiResponse<PageResponse<UserResponse>>>("/users", { params }),

  /** GET /users/{userId} */
  getById: (userId: string) => apiClient.get<ApiResponse<UserResponse>>(`/users/${userId}`),

  /** GET /users/by-personal-id/{personalId} */
  getByPersonalId: (personalId: string) =>
    apiClient.get<ApiResponse<UserResponse>>(`/users/by-personal-id/${encodeURIComponent(personalId)}`),

  /** POST /users — tạo người dùng */
  create: (body: UserCreationRequest) => apiClient.post<ApiResponse<UserResponse>>("/users", body),

  /** PUT /users/{userId} — cập nhật người dùng */
  update: (userId: string, body: UserUpdateRequest) =>
    apiClient.put<ApiResponse<UserResponse>>(`/users/${userId}`, body),

  /** DELETE /users/{userId} */
  remove: (userId: string) => apiClient.delete<ApiResponse<string>>(`/users/${userId}`),

  /** GET /users/my-info */
  getMyInfo: () => apiClient.get<ApiResponse<UserResponse>>("/users/my-info"),

  /** PUT /users/my-signature */
  updateMySignature: (signatureUrl: string) =>
    apiClient.put<ApiResponse<UserResponse>>("/users/my-signature", { signatureUrl }),
};
