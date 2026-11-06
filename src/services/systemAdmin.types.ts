export type BackupType = "DATABASE" | "STORAGE" | "FULL";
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
export interface AdminAuditEvent {
  id: string;
  createdAt: string;
  actor: string;
  action: string;
  target: string;
}
