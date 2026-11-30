import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import {
Dialog,
DialogContent,
DialogDescription,
DialogFooter,
DialogHeader,
DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs,TabsList,TabsTrigger } from "@/components/ui/tabs";
import {
Table,
TableBody,
TableCell,
TableHead,
TableHeader,
TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { adminError,PAGE_SIZE,systemAdminApi } from "@/features/systemAdmin/api";
import { StorageRestorePanel } from "@/features/systemAdmin/StorageRestorePanel";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { Pagination } from "@/components/common/Pagination";
import { Badge } from "@/components/ui/badge";
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from "@/components/ui/select";
import { isAdmin } from "@/lib/roleUtils";
import type { BackupType,SystemBackup } from "@/services/systemAdmin.types";
import { useMutation,useQuery,useQueryClient } from "@tanstack/react-query";
import { Download,RefreshCw,Trash2 } from "lucide-react";
import { useState } from "react";
import { Navigate } from "react-router-dom";
import { toast } from "sonner";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

const types: Record<BackupType, string> = {
  DATABASE: "Cơ sở dữ liệu",
  STORAGE: "Kho tệp",
  FULL: "CSDL và kho tệp",
};
const statuses: Record<SystemBackup["status"], string> = {
  IN_PROGRESS: "Đang sao lưu",
  COMPLETED: "Hoàn tất",
  FAILED: "Thất bại",
};
const statusTone: Record<SystemBackup["status"], string> = {
  IN_PROGRESS: "border-amber-200 bg-amber-50 text-amber-800",
  COMPLETED: "border-emerald-200 bg-emerald-50 text-emerald-700",
  FAILED: "border-red-200 bg-red-50 text-red-700",
};
const ALL = "ALL";
const filterSelect = (label: string, value: string, onChange: (value: string) => void, options: Record<string, string>, allLabel: string) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger className="h-9 w-full bg-white text-xs sm:w-48" aria-label={label}><SelectValue /></SelectTrigger>
    <SelectContent>
      <SelectItem value={ALL} className="text-xs">{allLabel}</SelectItem>
      {Object.entries(options).map(([key, text]) => <SelectItem key={key} value={key} className="text-xs">{text}</SelectItem>)}
    </SelectContent>
  </Select>
);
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
  STORAGE_RESTORE_STARTED: "Bắt đầu khôi phục kho tệp",
  STORAGE_RESTORE_COMPLETED: "Khôi phục kho tệp hoàn tất",
  STORAGE_RESTORE_FAILED: "Khôi phục kho tệp thất bại",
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
  const [backupFilter, setBackupFilter] = useState({ keyword: "", type: ALL, status: ALL });
  const [auditFilter, setAuditFilter] = useState({ keyword: "", action: ALL });
  const backups = useQuery({
    queryKey: ["admin-backups", page, backupFilter],
    queryFn: async () => (await systemAdminApi.backups(page, {
      keyword: backupFilter.keyword || undefined,
      type: backupFilter.type === ALL ? undefined : backupFilter.type as BackupType,
      status: backupFilter.status === ALL ? undefined : backupFilter.status as SystemBackup["status"],
    })).data.result,
    // poll only while a backup is still running; create/delete call refresh() themselves
    refetchInterval: (q) => (q.state.data?.content.some((b) => b.status === "IN_PROGRESS") ? 3000 : false),
  });
  const audit = useQuery({
    queryKey: ["admin-audit", auditPage, auditFilter],
    queryFn: async () => (await systemAdminApi.audit(auditPage, {
      keyword: auditFilter.keyword || undefined,
      action: auditFilter.action === ALL ? undefined : auditFilter.action,
    })).data.result,
    enabled: tab === "audit",
  });
  const setBackupFilterAndReset = (next: Partial<typeof backupFilter>) => { setBackupFilter(f => ({ ...f, ...next })); setPage(0); };
  const setAuditFilterAndReset = (next: Partial<typeof auditFilter>) => { setAuditFilter(f => ({ ...f, ...next })); setAuditPage(0); };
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
      toast.success(COMMON_UI_MESSAGES.backupRequested);
    },
    onError: (e) => setOperationError(adminError(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => systemAdminApi.remove(id),
    onSuccess: () => {
      setDeleting(null);
      setOperationError("");
      refresh();
      toast.success(COMMON_UI_MESSAGES.backupDeleted);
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
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-8">
      <PageHeader title={"Sao lưu và nhật ký hệ thống"} breadcrumbs={[{ label: "Sao lưu và nhật ký hệ thống" }]} actions={<><Button variant="outline" onClick={refresh}>
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
          Làm mới
        </Button></>} />
      <Tabs value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
        <TabsList aria-label="Quản trị hệ thống">
          <TabsTrigger value="backups">Bản sao lưu</TabsTrigger>
          <TabsTrigger value="audit">Nhật ký quản trị</TabsTrigger>
        </TabsList>
      </Tabs>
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
              Kho tệp (MinIO): dùng mục "Khôi phục kho tệp từ bản sao lưu" bên
              dưới trên máy chủ đích. CSDL: giải nén ZIP và dùng pg_restore để
              nạp database.dump vào CSDL mới. Kiểm tra kết quả trước khi chuyển
              ứng dụng sang dữ liệu đã khôi phục. Lệnh mẫu có trong README.txt
              của mỗi bản sao lưu.
            </p>
          </details>
        </section>
      )}
      {tab === "backups" && <StorageRestorePanel onDone={refresh} />}
      <section
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
        aria-label={
          tab === "backups" ? "Danh sách bản sao lưu" : "Nhật ký quản trị"
        }
      >
        {tab === "backups" ? (
          <DataTableToolbar searchPlaceholder="Tìm theo tên tệp, ghi chú, người tạo…"
            searchValue={backupFilter.keyword} onSearch={keyword => setBackupFilterAndReset({ keyword })}
            hasActiveFilters={!!backupFilter.keyword || backupFilter.type !== ALL || backupFilter.status !== ALL}
            onReset={() => setBackupFilterAndReset({ keyword: "", type: ALL, status: ALL })}
            filters={<>
              {filterSelect("Loại sao lưu", backupFilter.type, type => setBackupFilterAndReset({ type }), types, "Tất cả loại")}
              {filterSelect("Trạng thái sao lưu", backupFilter.status, status => setBackupFilterAndReset({ status }), statuses, "Tất cả trạng thái")}
            </>} />
        ) : (
          <DataTableToolbar searchPlaceholder="Tìm theo tài khoản, đối tượng…"
            searchValue={auditFilter.keyword} onSearch={keyword => setAuditFilterAndReset({ keyword })}
            hasActiveFilters={!!auditFilter.keyword || auditFilter.action !== ALL}
            onReset={() => setAuditFilterAndReset({ keyword: "", action: ALL })}
            filters={filterSelect("Thao tác", auditFilter.action, action => setAuditFilterAndReset({ action }), actions, "Tất cả thao tác")} />
        )}
        <div className="overflow-x-auto rounded-lg border border-slate-200">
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
                <TableHead className="bg-slate-50">Bản sao lưu</TableHead>
                <TableHead className="bg-slate-50">Người tạo / Thời gian</TableHead>
                <TableHead className="bg-slate-50">Trạng thái</TableHead>
                <TableHead className="bg-slate-50">Dung lượng</TableHead>
                <TableHead className="bg-slate-50 text-right">Thao tác</TableHead>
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
                      <Badge variant="outline" className={`text-xs ${statusTone[b.status]}`}>{statuses[b.status]}</Badge>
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
                      <div className="flex justify-end gap-2">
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
                <TableHead className="bg-slate-50">Thời gian</TableHead>
                <TableHead className="bg-slate-50">Tài khoản</TableHead>
                <TableHead className="bg-slate-50">Thao tác</TableHead>
                <TableHead className="bg-slate-50">Đối tượng</TableHead>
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
                    <TableCell><Badge variant="outline" className="border-blue-200 bg-blue-50 text-xs text-[#21409A]">{actions[e.action] ?? e.action}</Badge></TableCell>
                    <TableCell className="break-all">{e.target}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
        </div>
        {tab === "backups" ? (
          <Pagination page={page} pageSize={PAGE_SIZE} totalElements={backups.data?.totalElements ?? 0}
            totalPages={backups.data?.totalPages ?? 0} onPageChange={setPage} disabled={backups.isFetching && !backups.data} />
        ) : (
          <Pagination page={auditPage} pageSize={PAGE_SIZE} totalElements={audit.data?.totalElements ?? 0}
            totalPages={audit.data?.totalPages ?? 0} onPageChange={setAuditPage} disabled={audit.isFetching && !audit.data} />
        )}
      </section>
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
