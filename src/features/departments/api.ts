import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type { PageResponse } from "@/services/innovation.types";
import type { DepartmentResponse, DepartmentRequest } from "@/services/department.types";

export const departmentApi = {
  /** GET /api/departments — paginated with keyword search */
  getAll: (params?: { keyword?: string; page?: number; size?: number }) =>
    apiClient.get<ApiResponse<PageResponse<DepartmentResponse>>>("/api/departments", { params }),

  /** GET /api/departments/{id} */
  getById: (id: string) =>
    apiClient.get<ApiResponse<DepartmentResponse>>(`/api/departments/${id}`),

  /** POST /api/departments */
  create: (body: DepartmentRequest) =>
    apiClient.post<ApiResponse<DepartmentResponse>>("/api/departments", body),

  /** PUT /api/departments/{id} */
  update: (id: string, body: DepartmentRequest) =>
    apiClient.put<ApiResponse<DepartmentResponse>>(`/api/departments/${id}`, body),

  /** PUT /api/departments/{id}/head — gán (userId) hoặc bỏ (null) trưởng đơn vị; chỉ quản trị / TC-HC. */
  setHead: (id: string, userId: string | null) =>
    apiClient.put<ApiResponse<DepartmentResponse>>(`/api/departments/${id}/head`, { userId }),

  /** DELETE /api/departments/{id} */
  delete: (id: string) =>
    apiClient.delete<ApiResponse<string>>(`/api/departments/${id}`),
};
