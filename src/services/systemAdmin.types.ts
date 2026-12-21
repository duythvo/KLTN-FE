/** Loại sao lưu. */
export type BackupType = "DATABASE" | "STORAGE" | "FULL";
/** Một bản sao lưu. */
export interface SystemBackup {
  id: string;
  type: BackupType;
  status: "IN_PROGRESS" | "COMPLETED" | "FAILED";
  name: string;
  sizeBytes: number;
  sha256: string | null;
  createdBy: string;
  createdAt: string;
  description: string | null;
  error: string | null;
}
/** Chế độ khôi phục kho file: chỉ file thiếu / ghi đè / đồng bộ y hệt. */
export type StorageRestoreMode = "MISSING_ONLY" | "OVERWRITE" | "MIRROR";
/** Tiến độ khôi phục kho file. */
export interface StorageRestoreStatus {
  mode: StorageRestoreMode;
  dryRun: boolean;
  state: "RUNNING" | "COMPLETED" | "FAILED";
  startedBy: string;
  startedAt: string;
  finishedAt: string | null;
  total: number;
  processed: number;
  added: number;
  overwritten: number;
  identical: number;
  skipped: number;
  deleted: number;
  failed: number;
  failedKeys: string[];
  error: string | null;
}
/** Một dòng nhật ký thao tác. */
export interface AdminAuditEvent {
  id: string;
  createdAt: string;
  actor: string;
  action: string;
  target: string;
}
