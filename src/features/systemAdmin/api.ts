import { apiClient } from "@/lib/axios";
import { isAxiosError } from "axios";
import type { ApiResponse } from "@/services/auth.types";
import type { PageResponse } from "@/services/innovation.types";
import type {
  AdminAuditEvent,
  BackupType,
  SystemBackup,
} from "@/services/systemAdmin.types";

export const systemAdminApi = {
  backups: (page: number) =>
    apiClient.get<ApiResponse<PageResponse<SystemBackup>>>("/admin/backups", {
      params: { page, size: 20 },
    }),
  create: (type: BackupType, description: string) =>
    apiClient.post<ApiResponse<SystemBackup>>("/admin/backups", {
      type,
      description,
    }),
  remove: (id: string) => apiClient.delete(`/admin/backups/${id}`),
  download: (id: string) =>
    apiClient.get<Blob>(`/admin/backups/${id}/download`, {
      responseType: "blob",
      timeout: 300_000,
    }),
  audit: (page: number) =>
    apiClient.get<ApiResponse<PageResponse<AdminAuditEvent>>>("/admin/audit", {
      params: { page, size: 20 },
    }),
  status: (id: string, active: boolean) =>
    apiClient.put(`/admin/users/${id}/status`, { active }),
  resetPassword: (id: string, password: string) =>
    apiClient.put(`/admin/users/${id}/password`, { password }),
};

export function adminError(error: unknown): string {
  if (isAxiosError<{ message?: string }>(error))
    return (
      error.response?.data?.message ??
      "Không thể kết nối máy chủ. Vui lòng thử lại."
    );
  return "Thao tác thất bại. Vui lòng thử lại.";
}
