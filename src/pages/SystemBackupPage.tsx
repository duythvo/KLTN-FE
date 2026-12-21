import { RefreshButton } from "@/components/common/RefreshButton";
import { TableDeleteButton } from "@/components/common/TableActions";
import { pageHeading } from "@/constants/navigation";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { adminError, PAGE_SIZE, systemAdminApi } from "@/features/systemAdmin/api";
import { StorageRestorePanel } from "@/features/systemAdmin/StorageRestorePanel";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { Pagination } from "@/components/common/Pagination";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isAdmin } from "@/lib/roleUtils";
import type { BackupType, SystemBackup } from "@/services/systemAdmin.types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DatabaseBackup, Download } from "lucide-react";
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
const filterSelect = (
  label: string,
  value: string,
  onChange: (value: string) => void,
  options: Record<string, string>,
  allLabel: string,
) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger className="h-9 w-full bg-white text-xs sm:w-48" aria-label={label}>
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value={ALL} className="text-xs">
        {allLabel}
      </SelectItem>
      {Object.entries(options).map(([key, text]) => (
        <SelectItem key={key} value={key} className="text-xs">
          {text}
        </SelectItem>
      ))}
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
  const [confirm, confirmDialog] = useConfirmDialog();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [operationError, setOperationError] = useState("");
  const [tab, setTab] = useState<"backups" | "audit">("backups");
  const [backupFilter, setBackupFilter] = useState({ keyword: "", type: ALL, status: ALL });
  const [auditFilter, setAuditFilter] = useState({ keyword: "", action: ALL });
  const backups = useQuery({
    queryKey: ["admin-backups", page, backupFilter],
    queryFn: async () =>
      (
        await systemAdminApi.backups(page, {
          keyword: backupFilter.keyword || undefined,
          type: backupFilter.type === ALL ? undefined : (backupFilter.type as BackupType),
          status: backupFilter.status === ALL ? undefined : (backupFilter.status as SystemBackup["status"]),
        })
      ).data.result,
    // chỉ hỏi lại khi còn bản sao lưu đang chạy; tạo/xóa tự gọi refresh()
    refetchInterval: (q) => (q.state.data?.content.some((b) => b.status === "IN_PROGRESS") ? 3000 : false),
  });
  // bản gần nhất (không theo bộ lọc của bảng) — hiển thị dưới khung "Tạo bản sao lưu"
  const latestBackup = useQuery({
    queryKey: ["admin-backups", "latest"],
    queryFn: async () => (await systemAdminApi.backups(0)).data.result.content[0] ?? null,
    refetchInterval: (q) => (q.state.data?.status === "IN_PROGRESS" ? 3000 : false),
  });
  const audit = useQuery({
    queryKey: ["admin-audit", auditPage, auditFilter],
    queryFn: async () =>
      (
        await systemAdminApi.audit(auditPage, {
          keyword: auditFilter.keyword || undefined,
          action: auditFilter.action === ALL ? undefined : auditFilter.action,
        })
      ).data.result,
    enabled: tab === "audit",
  });
  const setBackupFilterAndReset = (next: Partial<typeof backupFilter>) => {
    setBackupFilter((f) => ({ ...f, ...next }));
    setPage(0);
  };
  const setAuditFilterAndReset = (next: Partial<typeof auditFilter>) => {
    setAuditFilter((f) => ({ ...f, ...next }));
    setAuditPage(0);
  };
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
      setOperationError("");
      refresh();
      toast.success(COMMON_UI_MESSAGES.backupDeleted);
    },
    onError: (e) => setOperationError(adminError(e)),
  });
  const askDelete = async (backup: SystemBackup) => {
    if (
      await confirm({
        title: "Xóa bản sao lưu?",
        description: (
          <>
            <b className="break-all">{backup.name}</b> sẽ bị xóa khỏi máy chủ.
          </>
        ),
      })
    ) {
      remove.mutate(backup.id);
    }
  };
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
  const busy = create.isPending || backups.data?.content.some((b) => b.status === "IN_PROGRESS");
  const data = tab === "backups" ? backups : audit;
  const latest = latestBackup.data;

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-8">
      <PageHeader {...pageHeading("backup")} actions={<RefreshButton onClick={refresh} />} />
      <Tabs value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
        <TabsList aria-label="Quản trị hệ thống">
          <TabsTrigger value="backups">Bản sao lưu</TabsTrigger>
          <TabsTrigger value="audit">Nhật ký quản trị</TabsTrigger>
        </TabsList>
      </Tabs>
      {operationError && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {operationError}
        </p>
      )}
      {tab === "backups" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="h-full border border-slate-200 bg-white shadow-xs">
            <CardContent className="flex h-full flex-col gap-4 p-5">
              <SectionHeader
                icon={DatabaseBackup}
                title="Tạo bản sao lưu"
                help="Chỉ gồm dữ liệu và file Sáng kiến; không gồm Đánh giá viên chức."
              />
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  create.mutate();
                }}
                className="space-y-4"
              >
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="backup-type">Dữ liệu</Label>
                    <Select value={type} onValueChange={(value) => setType(value as BackupType)}>
                      <SelectTrigger id="backup-type" className="bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(types).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="backup-note">Ghi chú</Label>
                    <Input id="backup-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={busy || backups.isPending || backups.isError}
                    className="bg-primary text-white"
                  >
                    {busy ? "Đang sao lưu…" : "Tạo"}
                  </Button>
                </div>
              </form>
              {latest && (
                <div className="mt-auto space-y-2 border-t border-slate-200 pt-3 text-sm" role="status">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className={`text-xs ${statusTone[latest.status]}`}>
                      {statuses[latest.status]}
                    </Badge>
                    <span className="text-slate-700">
                      {types[latest.type]}
                      {latest.status === "COMPLETED" && ` · ${(latest.sizeBytes / 1024 / 1024).toFixed(2)} MB`}
                    </span>
                    <span className="text-xs text-slate-500">{new Date(latest.createdAt).toLocaleString("vi-VN")}</span>
                  </div>
                  <p className="break-all font-mono text-xs text-slate-500">{latest.name}</p>
                </div>
              )}
            </CardContent>
          </Card>
          <StorageRestorePanel onDone={refresh} />
        </div>
      )}
      <section
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
        aria-label={tab === "backups" ? "Danh sách bản sao lưu" : "Nhật ký quản trị"}
      >
        {tab === "backups" ? (
          <DataTableToolbar
            searchPlaceholder="Tìm theo tên tệp, ghi chú, người tạo…"
            searchValue={backupFilter.keyword}
            onSearch={(keyword) => setBackupFilterAndReset({ keyword })}
            hasActiveFilters={!!backupFilter.keyword || backupFilter.type !== ALL || backupFilter.status !== ALL}
            onReset={() => setBackupFilterAndReset({ keyword: "", type: ALL, status: ALL })}
            filters={
              <>
                {filterSelect(
                  "Loại sao lưu",
                  backupFilter.type,
                  (type) => setBackupFilterAndReset({ type }),
                  types,
                  "Tất cả loại",
                )}
                {filterSelect(
                  "Trạng thái sao lưu",
                  backupFilter.status,
                  (status) => setBackupFilterAndReset({ status }),
                  statuses,
                  "Tất cả trạng thái",
                )}
              </>
            }
          />
        ) : (
          <DataTableToolbar
            searchPlaceholder="Tìm theo tài khoản, đối tượng…"
            searchValue={auditFilter.keyword}
            onSearch={(keyword) => setAuditFilterAndReset({ keyword })}
            hasActiveFilters={!!auditFilter.keyword || auditFilter.action !== ALL}
            onReset={() => setAuditFilterAndReset({ keyword: "", action: ALL })}
            filters={filterSelect(
              "Thao tác",
              auditFilter.action,
              (action) => setAuditFilterAndReset({ action }),
              actions,
              "Tất cả thao tác",
            )}
          />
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
                        <p className="text-sm font-medium text-slate-900">{types[b.type]}</p>
                        <p
                          className="break-all font-mono text-xs text-slate-500"
                          title={b.sha256 ? `SHA-256: ${b.sha256}` : undefined}
                        >
                          {b.name}
                        </p>
                        {b.description && <p className="text-xs text-slate-600">{b.description}</p>}
                      </TableCell>
                      <TableCell className="text-sm">
                        <p className="text-slate-900">{b.createdBy}</p>
                        <time dateTime={b.createdAt} className="text-xs text-slate-500">
                          {new Date(b.createdAt).toLocaleString("vi-VN")}
                        </time>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs ${statusTone[b.status]}`}>
                          {statuses[b.status]}
                        </Badge>
                        {b.error && <p className="mt-1 max-w-xs text-xs text-red-600">{b.error}</p>}
                      </TableCell>
                      <TableCell>
                        {b.status === "COMPLETED" ? `${(b.sizeBytes / 1024 / 1024).toFixed(2)} MB` : "—"}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="soft"
                            size="icon"
                            disabled={b.status !== "COMPLETED" || downloading !== null}
                            aria-label={`Tải ${b.name}`}
                            onClick={() => void download(b)}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          <TableDeleteButton
                            title={`Xóa ${b.name}`}
                            disabled={b.status === "IN_PROGRESS" || remove.isPending}
                            onClick={() => void askDelete(b)}
                          />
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
                      <TableCell>{new Date(e.createdAt).toLocaleString("vi-VN")}</TableCell>
                      <TableCell>{e.actor}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-blue-200 bg-blue-50 text-xs text-[#21409A]">
                          {actions[e.action] ?? e.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="break-all">{e.target}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </div>
        {tab === "backups" ? (
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            totalElements={backups.data?.totalElements ?? 0}
            totalPages={backups.data?.totalPages ?? 0}
            onPageChange={setPage}
            disabled={backups.isFetching && !backups.data}
          />
        ) : (
          <Pagination
            page={auditPage}
            pageSize={PAGE_SIZE}
            totalElements={audit.data?.totalElements ?? 0}
            totalPages={audit.data?.totalPages ?? 0}
            onPageChange={setAuditPage}
            disabled={audit.isFetching && !audit.data}
          />
        )}
      </section>
      {confirmDialog}
    </div>
  );
}

/** Trang sao lưu hệ thống (chỉ admin). */
export default function SystemBackupPage() {
  const { user } = useAuth();
  return isAdmin(user) ? <BackupWorkspace /> : <Navigate to="/dashboard" replace />;
}
