import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate } from "react-router-dom";
import { Download, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { isAdmin } from "@/lib/roleUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { systemAdminApi, adminError } from "@/features/systemAdmin/api";
import type { BackupType, SystemBackup } from "@/services/systemAdmin.types";

const types: Record<BackupType, string> = {
  DATABASE: "Cơ sở dữ liệu",
  STORAGE: "Kho tệp",
  FULL: "CSDL và kho tệp",
};
const statuses = {
  IN_PROGRESS: "Đang sao lưu",
  COMPLETED: "Hoàn tất",
  FAILED: "Thất bại",
};
const actions: Record<string, string> = {
  ACCOUNT_CREATED: "Cấp tài khoản",
  ACCOUNT_UPDATED: "Sửa tài khoản",
  ACCOUNT_ROLES_UPDATED: "Cập nhật quyền",
  ACCOUNT_ENABLED: "Mở khóa tài khoản",
  ACCOUNT_DISABLED: "Khóa tài khoản",
  PASSWORD_RESET: "Cấp lại mật khẩu",
  BACKUP_STARTED: "Bắt đầu sao lưu",
  BACKUP_COMPLETED: "Sao lưu hoàn tất",
  BACKUP_FAILED: "Sao lưu thất bại",
  BACKUP_DOWNLOADED: "Tải bản sao lưu",
  BACKUP_DELETED: "Xóa bản sao lưu",
};

function BackupWorkspace() {
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [auditPage, setAuditPage] = useState(0);
  const [type, setType] = useState<BackupType>("DATABASE");
  const [note, setNote] = useState("");
  const [deleting, setDeleting] = useState<SystemBackup | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [operationError, setOperationError] = useState("");
  const [tab, setTab] = useState<"backups" | "audit">("backups");
  const backups = useQuery({
    queryKey: ["admin-backups", page],
    queryFn: async () => (await systemAdminApi.backups(page)).data.result,
    refetchInterval: 3000,
  });
  const audit = useQuery({
    queryKey: ["admin-audit", auditPage],
    queryFn: async () => (await systemAdminApi.audit(auditPage)).data.result,
    enabled: tab === "audit",
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin-backups"] });
    void qc.invalidateQueries({ queryKey: ["admin-audit"] });
  };
  const create = useMutation({
    mutationFn: () => systemAdminApi.create(type, note),
    onSuccess: () => {
      setPage(0);
      setNote("");
      setOperationError("");
      refresh();
      toast.success("Đã tiếp nhận yêu cầu sao lưu");
    },
    onError: (e) => setOperationError(adminError(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => systemAdminApi.remove(id),
    onSuccess: () => {
      setDeleting(null);
      setOperationError("");
      refresh();
      toast.success("Đã xóa bản sao lưu");
    },
    onError: (e) => {
      setOperationError(adminError(e));
      setDeleting(null);
    },
  });
  const download = async (backup: SystemBackup) => {
    setDownloading(backup.id);
    setOperationError("");
    try {
      const result = await systemAdminApi.download(backup.id);
      const url = URL.createObjectURL(result.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = backup.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      refresh();
    } catch (e) {
      setOperationError(adminError(e));
    } finally {
      setDownloading(null);
    }
  };
  const busy =
    create.isPending ||
    backups.data?.content.some((b) => b.status === "IN_PROGRESS");
  const data = tab === "backups" ? backups : audit;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">
          Sao lưu và nhật ký hệ thống
        </h1>
        <Button variant="outline" onClick={refresh}>
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
          Làm mới
        </Button>
      </div>
      <nav className="flex gap-2 border-b pb-3" aria-label="Quản trị hệ thống">
        <Button
          variant={tab === "backups" ? "default" : "outline"}
          onClick={() => setTab("backups")}
          aria-pressed={tab === "backups"}
        >
          Bản sao lưu
        </Button>
        <Button
          variant={tab === "audit" ? "default" : "outline"}
          onClick={() => setTab("audit")}
          aria-pressed={tab === "audit"}
        >
          Nhật ký quản trị
        </Button>
      </nav>
      {operationError && (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {operationError}
        </p>
      )}
      {tab === "backups" && (
        <section
          className="space-y-4 rounded-lg border bg-white p-5"
          aria-labelledby="create-backup"
        >
          <h2 id="create-backup" className="text-lg font-semibold">
            Tạo bản sao lưu
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
            className="flex flex-wrap items-end gap-4"
          >
            <div className="space-y-2">
              <Label htmlFor="backup-type">Dữ liệu cần sao lưu</Label>
              <select
                id="backup-type"
                value={type}
                onChange={(e) => setType(e.target.value as BackupType)}
                className="h-10 rounded-md border bg-white px-3 text-sm"
              >
                {Object.entries(types).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-48 flex-1 space-y-2">
              <Label htmlFor="backup-note">Ghi chú</Label>
              <Input
                id="backup-note"
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              disabled={busy || backups.isPending || backups.isError}
              className="bg-[#21409A] text-white"
            >
              {busy ? "Đang sao lưu…" : "Tạo bản sao lưu"}
            </Button>
          </form>
          <p className="text-sm text-slate-600">
            File ZIP chứa bản dump PostgreSQL hoặc các tệp gốc. Khi sao lưu cả
            hai, hãy tạm dừng cập nhật dữ liệu để bảo đảm chúng đồng bộ.
          </p>
          <details className="text-sm text-slate-700">
            <summary className="cursor-pointer font-medium">
              Hướng dẫn khôi phục
            </summary>
            <p className="mt-2">
              Tải và giải nén ZIP. Dùng pg_restore để nạp database.dump vào CSDL
              mới; đưa nội dung storage/ về đúng khóa tệp trên MinIO hoặc thư
              mục lưu trữ. Kiểm tra kết quả trước khi chuyển ứng dụng sang dữ
              liệu đã khôi phục. Lệnh mẫu có trong README.txt của mỗi bản sao
              lưu.
            </p>
          </details>
        </section>
      )}
      <section
        className="overflow-x-auto rounded-lg border bg-white"
        aria-label={
          tab === "backups" ? "Danh sách bản sao lưu" : "Nhật ký quản trị"
        }
      >
        {data.isPending ? (
          <p role="status" className="p-6 text-sm">
            Đang tải…
          </p>
        ) : data.isError ? (
          <div role="alert" className="p-6 text-sm text-red-700">
            {adminError(data.error)}{" "}
            <Button variant="outline" onClick={() => void data.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : tab === "backups" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bản sao lưu</TableHead>
                <TableHead>Người tạo / Thời gian</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Dung lượng</TableHead>
                <TableHead>Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!backups.data?.content.length ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center">
                    Chưa có bản sao lưu
                  </TableCell>
                </TableRow>
              ) : (
                backups.data.content.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="max-w-xs">
                      <p className="font-medium">{types[b.type]}</p>
                      <p className="break-all text-sm text-slate-600">
                        {b.name}
                      </p>
                      {b.description && (
                        <p className="text-sm">{b.description}</p>
                      )}
                      {b.sha256 && (
                        <details className="text-sm">
                          <summary className="cursor-pointer">SHA-256</summary>
                          <code className="break-all">{b.sha256}</code>
                        </details>
                      )}
                    </TableCell>
                    <TableCell>
                      <p>{b.createdBy}</p>
                      <time dateTime={b.createdAt}>
                        {new Date(b.createdAt).toLocaleString("vi-VN")}
                      </time>
                    </TableCell>
                    <TableCell>
                      <span
                        className={
                          b.status === "FAILED"
                            ? "text-red-700"
                            : b.status === "COMPLETED"
                              ? "text-green-800"
                              : "text-amber-800"
                        }
                      >
                        {statuses[b.status]}
                      </span>
                      {b.error && (
                        <p className="mt-1 max-w-xs text-sm text-red-700">
                          {b.error}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      {b.status === "COMPLETED"
                        ? `${(b.sizeBytes / 1024 / 1024).toFixed(2)} MB`
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          disabled={
                            b.status !== "COMPLETED" || downloading !== null
                          }
                          aria-label={`Tải ${b.name}`}
                          onClick={() => void download(b)}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          disabled={
                            b.status === "IN_PROGRESS" || remove.isPending
                          }
                          aria-label={`Xóa ${b.name}`}
                          onClick={() => setDeleting(b)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thời gian</TableHead>
                <TableHead>Tài khoản</TableHead>
                <TableHead>Thao tác</TableHead>
                <TableHead>Đối tượng</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!audit.data?.content.length ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center">
                    Chưa có nhật ký
                  </TableCell>
                </TableRow>
              ) : (
                audit.data.content.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>
                      {new Date(e.createdAt).toLocaleString("vi-VN")}
                    </TableCell>
                    <TableCell>{e.actor}</TableCell>
                    <TableCell>{actions[e.action] ?? e.action}</TableCell>
                    <TableCell className="break-all">{e.target}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </section>
      <div className="flex items-center justify-end gap-3 text-sm">
        <Button
          variant="outline"
          disabled={(tab === "backups" ? page : auditPage) === 0}
          onClick={() =>
            tab === "backups"
              ? setPage((p) => p - 1)
              : setAuditPage((p) => p - 1)
          }
        >
          Trước
        </Button>
        <span>Trang {(tab === "backups" ? page : auditPage) + 1}</span>
        <Button
          variant="outline"
          disabled={!data.data?.hasNext}
          onClick={() =>
            tab === "backups"
              ? setPage((p) => p + 1)
              : setAuditPage((p) => p + 1)
          }
        >
          Sau
        </Button>
      </div>
      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => !open && !remove.isPending && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa bản sao lưu?</DialogTitle>
            <DialogDescription className="break-all">
              {deleting?.name} sẽ bị xóa khỏi máy chủ.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={remove.isPending}
              onClick={() => setDeleting(null)}
            >
              Hủy
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => deleting && remove.mutate(deleting.id)}
            >
              Xóa bản sao lưu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function SystemBackupPage() {
  const { user } = useAuth();
  return isAdmin(user) ? (
    <BackupWorkspace />
  ) : (
    <Navigate to="/dashboard" replace />
  );
}
