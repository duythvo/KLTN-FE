import { apiClient } from "@/lib/axios";
import { isAxiosError } from "axios";
import type { ApiResponse } from "@/services/auth.types";
import type { PageResponse } from "@/services/innovation.types";
import type {
  AdminAuditEvent,
  BackupType,
  StorageRestoreMode,
  StorageRestoreStatus,
  SystemBackup,
} from "@/services/systemAdmin.types";

/** Số dòng mỗi trang của các bảng quản trị hệ thống. */
export const PAGE_SIZE = 10;

/** API quản trị hệ thống: sao lưu, khôi phục kho file, nhật ký. */
export const systemAdminApi = {
  backups: (page: number, filters: { keyword?: string; type?: BackupType; status?: SystemBackup["status"] } = {}) =>
    apiClient.get<ApiResponse<PageResponse<SystemBackup>>>("/admin/backups", {
      params: { page, size: PAGE_SIZE, ...filters },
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
  restoreChunk: (uploadId: string, offset: number, chunk: Blob) =>
    apiClient.post<ApiResponse<number>>("/admin/storage-restore/chunks", chunk, {
      params: { uploadId, offset },
      headers: { "Content-Type": "application/octet-stream" },
      timeout: 120_000,
    }),
  startRestore: (uploadId: string, mode: StorageRestoreMode, dryRun: boolean) =>
    apiClient.post<ApiResponse<StorageRestoreStatus>>("/admin/storage-restore", { uploadId, mode, dryRun }),
  restoreStatus: () => apiClient.get<ApiResponse<StorageRestoreStatus | null>>("/admin/storage-restore"),
  audit: (page: number, filters: { keyword?: string; action?: string } = {}) =>
    apiClient.get<ApiResponse<PageResponse<AdminAuditEvent>>>("/admin/audit", {
      params: { page, size: PAGE_SIZE, ...filters },
    }),
  status: (id: string, active: boolean) => apiClient.put(`/admin/users/${id}/status`, { active }),
  resetPassword: (id: string, password: string) => apiClient.put(`/admin/users/${id}/password`, { password }),
};

/** Thông báo lỗi dễ hiểu cho thao tác quản trị. */
export function adminError(error: unknown): string {
  if (isAxiosError<{ message?: string }>(error))
    return error.response?.data?.message ?? "Không thể kết nối máy chủ. Vui lòng thử lại.";
  return "Thao tác thất bại. Vui lòng thử lại.";
}
