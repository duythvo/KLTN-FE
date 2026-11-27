import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type { PageResponse } from "@/services/innovation.types";
import type { PartyCell, PartyCellRequest, UserResponse, UserCreationRequest, UserUpdateRequest } from "@/services/user.types";

/** Kết quả nhập người dùng từ Excel (POST /admin/users/import). */
export interface UserImportResult {
  total: number;
  created: number;
  createdIds: string[];
  errors: { row: number; personalId: string; message: string }[];
}

export const userApi = {
  /** POST /admin/users/import — nhập nhanh tài khoản từ file Excel (.xlsx) */
  importExcel: (file: File, defaultPassword?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (defaultPassword) form.append("defaultPassword", defaultPassword);
    return apiClient.post<ApiResponse<UserImportResult>>("/admin/users/import", form, { headers: { "Content-Type": "multipart/form-data" } });
  },

  /** GET /admin/users/import/template — file Excel mẫu */
  importTemplate: () => apiClient.get<Blob>("/admin/users/import/template", { responseType: "blob" }),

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

export const partyCellApi = {
  list: () => apiClient.get<ApiResponse<PartyCell[]>>("/api/ees/v1/party-cells"),
  create: (body: PartyCellRequest) => apiClient.post<ApiResponse<PartyCell>>("/api/ees/v1/party-cells", body),
  update: (id: string, body: PartyCellRequest) => apiClient.put<ApiResponse<PartyCell>>(`/api/ees/v1/party-cells/${id}`, body),
};
