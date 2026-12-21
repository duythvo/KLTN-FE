import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type { PageResponse } from "@/services/innovation.types";
import type { DepartmentResponse, DepartmentRequest } from "@/services/department.types";

/** API danh mục khoa / đơn vị. */
export const departmentApi = {
  /** GET /api/departments — có phân trang và tìm theo từ khóa */
  getAll: (params?: { keyword?: string; page?: number; size?: number }) =>
    apiClient.get<ApiResponse<PageResponse<DepartmentResponse>>>("/api/departments", { params }),

  /** GET /api/departments/{id} */
  getById: (id: string) => apiClient.get<ApiResponse<DepartmentResponse>>(`/api/departments/${id}`),

  /** POST /api/departments */
  create: (body: DepartmentRequest) => apiClient.post<ApiResponse<DepartmentResponse>>("/api/departments", body),

  /** PUT /api/departments/{id} */
  update: (id: string, body: DepartmentRequest) =>
    apiClient.put<ApiResponse<DepartmentResponse>>(`/api/departments/${id}`, body),

  /** DELETE /api/departments/{id} */
  delete: (id: string) => apiClient.delete<ApiResponse<string>>(`/api/departments/${id}`),
};
