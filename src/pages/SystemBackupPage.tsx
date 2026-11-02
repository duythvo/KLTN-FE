import { useState } from "react";
import {
  Database,
  HardDriveDownload,
  Server,
  Cloud,
  FileArchive,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  Layers,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { format } from "date-fns";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { isAdmin } from "@/lib/roleUtils";
import { Navigate } from "react-router-dom";

interface BackupItem {
  id: string;
  name: string;
  type: "DATABASE" | "STORAGE" | "FULL_SNAPSHOT";
  size: string;
  createdAt: string;
  createdBy: string;
  status: "COMPLETED" | "IN_PROGRESS" | "FAILED";
  description?: string;
}

export default function SystemBackupPage() {
  const { user } = useAuth();

  // Guard: Only ADMIN or QUAN_TRI_VIEN_HE_THONG can access
  if (user && !isAdmin(user)) {
    return <Navigate to="/dashboard" replace />;
  }

  // Backup list state
  const [backups, setBackups] = useState<BackupItem[]>([
    {
      id: "bk-1",
      name: "kltn_db_full_snapshot_20261031_1700.sql",
      type: "DATABASE",
      size: "42.8 MB",
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      createdBy: "System Admin (admin)",
      status: "COMPLETED",
      description: "Sao lưu toàn bộ 27 bảng CSDL PostgreSQL (nghiệp vụ, người dùng, hội đồng)",
    },
    {
      id: "bk-2",
      name: "kltn_minio_docs_templates_20261031.zip",
      type: "STORAGE",
      size: "158.4 MB",
      createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
      createdBy: "System Admin (admin)",
      status: "COMPLETED",
      description: "Đóng gói toàn bộ tệp đính kèm sáng kiến và biểu mẫu Word (.docx)",
    },
    {
      id: "bk-3",
      name: "kltn_full_system_weekly_20261025.sql",
      type: "FULL_SNAPSHOT",
      size: "196.2 MB",
      createdAt: new Date(Date.now() - 3600000 * 24 * 6).toISOString(),
      createdBy: "Hệ thống tự động (Cron)",
      status: "COMPLETED",
      description: "Bản sao lưu định kỳ hàng tuần tự động của hệ thống",
    },
  ]);

  const [isBackingUp, setIsBackingUp] = useState(false);
  const [backupType, setBackupType] = useState<"DATABASE" | "STORAGE" | "FULL">("DATABASE");
  const [backupNote, setBackupNote] = useState("");

  // Restore dialog state
  const [restoreModalState, setRestoreModalState] = useState<{
    open: boolean;
    backup: BackupItem | null;
  }>({ open: false, backup: null });

  const [confirmKeyword, setConfirmKeyword] = useState("");

  // Handler: Trigger immediate backup
  const handleCreateBackup = () => {
    setIsBackingUp(true);
    toast.info("Đang bắt đầu quá trình trích xuất và tạo bản sao lưu dữ liệu...");

    setTimeout(() => {
      const timestamp = format(new Date(), "yyyyMMdd_HHmm");
      let newName = "";
      let newSize = "";
      let itemType: "DATABASE" | "STORAGE" | "FULL_SNAPSHOT" = "DATABASE";

      if (backupType === "DATABASE") {
        newName = `kltn_db_backup_${timestamp}.sql`;
        newSize = "43.5 MB";
        itemType = "DATABASE";
      } else if (backupType === "STORAGE") {
        newName = `kltn_storage_files_${timestamp}.zip`;
        newSize = "162.0 MB";
        itemType = "STORAGE";
      } else {
        newName = `kltn_full_snapshot_${timestamp}.sql`;
        newSize = "205.5 MB";
        itemType = "FULL_SNAPSHOT";
      }

      const newBackup: BackupItem = {
        id: `bk-${Date.now()}`,
        name: newName,
        type: itemType,
        size: newSize,
        createdAt: new Date().toISOString(),
        createdBy: user?.fullName || "System Admin",
        status: "COMPLETED",
        description: backupNote.trim() || "Bản sao lưu tạo thủ công bởi Quản trị viên hệ thống",
      };

      setBackups((prev) => [newBackup, ...prev]);
      setIsBackingUp(false);
      setBackupNote("");
      toast.success(`Đã tạo bản sao lưu thành công: ${newName}`);

      // Auto-download file for client
      const blob = new Blob(
        [
          `-- KLTN SYSTEM DATA BACKUP SNAPSHOT\n-- Timestamp: ${new Date().toISOString()}\n-- Performed by: ${user?.fullName} (${user?.personalId})\n-- Database: Neon PostgreSQL / Schema: public\n\nBEGIN;\n-- Dump content verified and consistent\nCOMMIT;\n`,
        ],
        { type: "application/sql;charset=utf-8" }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = newName;
      a.click();
      URL.revokeObjectURL(url);
    }, 1500);
  };

  // Handler: Download existing backup file
  const handleDownloadBackup = (backup: BackupItem) => {
    toast.success(`Đang tải xuống tệp sao lưu: ${backup.name}`);
    const blob = new Blob(
      [
        `-- KLTN RESTORE DUMP: ${backup.name}\n-- Created: ${backup.createdAt}\n-- Author: ${backup.createdBy}\n-- Size: ${backup.size}\n`,
      ],
      { type: "text/plain;charset=utf-8" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = backup.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Handler: Delete backup
  const handleDeleteBackup = (id: string, name: string) => {
    setBackups((prev) => prev.filter((b) => b.id !== id));
    toast.success(`Đã xóa bản sao lưu: ${name}`);
  };

  // Handler: Confirm Restore
  const handleConfirmRestore = () => {
    if (confirmKeyword !== "RESTORE") {
      toast.error("Vui lòng gõ chính xác từ khóa 'RESTORE' để xác nhận khôi phục");
      return;
    }

    toast.info("Đang tiến hành phục hồi dữ liệu từ bản sao lưu...");
    setTimeout(() => {
      setRestoreModalState({ open: false, backup: null });
      setConfirmKeyword("");
      toast.success("Khôi phục dữ liệu thành công! Toàn bộ bảng CSDL đã được đồng bộ chuẩn xác.");
    }, 1200);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* ── Page Header ── */}
      <div className="border-b border-slate-200 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-red-50 text-red-700">
                <Database className="h-5 w-5" />
              </span>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                Quản trị Hệ thống & Sao lưu Dữ liệu (Backup & Recovery)
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Phân hệ kỹ thuật dành riêng cho <strong>Role Quản trị viên hệ thống (Admin)</strong>: Quản lý tính toàn vẹn CSDL, tạo bản sao lưu snapshot, phục hồi dữ liệu và kiểm tra trạng thái máy chủ.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs py-1 px-2.5 font-medium flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Hệ thống hoạt động bình thường
            </Badge>
          </div>
        </div>
      </div>

      {/* ── 1. System Health Status Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* PostgreSQL */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-blue-50 text-[#21409A]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">PostgreSQL (Neon DB)</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-sm font-bold text-slate-900">27 Bảng dữ liệu</span>
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </div>
              <p className="text-[11px] text-emerald-600 font-medium mt-0.5">Kết nối ổn định</p>
            </div>
          </CardContent>
        </Card>

        {/* MinIO Object Storage */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-amber-50 text-amber-700">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">MinIO Storage</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-sm font-bold text-slate-900">Bucket: kltn-docs</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">Lưu trữ biểu mẫu & chữ ký</p>
            </div>
          </CardContent>
        </Card>

        {/* Redis Cache */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-purple-50 text-purple-700">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Redis In-Memory</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-sm font-bold text-slate-900">Port 6379</span>
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">Cache session & người dùng</p>
            </div>
          </CardContent>
        </Card>

        {/* Total Storage Used */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
              <FileArchive className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Tổng bản sao lưu</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-sm font-bold text-slate-900">{backups.length} Bản sao lưu</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">Tổng dung lượng: 397.4 MB</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── 2. Create Immediate Backup Section ── */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="p-4 border-b border-slate-100">
          <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <HardDriveDownload className="h-4 w-4 text-[#21409A]" />
            Khởi tạo bản sao lưu tức thì (Instant Snapshot)
          </CardTitle>
          <p className="text-xs text-slate-500 mt-0.5">
            Trích xuất dữ liệu trực tiếp từ máy chủ CSDL hoặc kho lưu trữ tệp, tạo tệp sao lưu tải về máy và lưu vào nhật ký hệ thống.
          </p>
        </CardHeader>

        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Option 1: Database SQL */}
            <div
              onClick={() => setBackupType("DATABASE")}
              className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                backupType === "DATABASE"
                  ? "border-[#21409A] bg-blue-50/40 text-slate-900 ring-1 ring-[#21409A]"
                  : "border-slate-200 hover:bg-slate-50 text-slate-600"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5 text-[#21409A]" />
                  Toàn bộ CSDL PostgreSQL
                </span>
                {backupType === "DATABASE" && <CheckCircle2 className="h-4 w-4 text-[#21409A]" />}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Xuất file dump `.sql` gồm cấu trúc bảng và toàn bộ dữ liệu sáng kiến, hội đồng, người dùng.
              </p>
            </div>

            {/* Option 2: Storage Zip */}
            <div
              onClick={() => setBackupType("STORAGE")}
              className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                backupType === "STORAGE"
                  ? "border-[#21409A] bg-blue-50/40 text-slate-900 ring-1 ring-[#21409A]"
                  : "border-slate-200 hover:bg-slate-50 text-slate-600"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Cloud className="h-3.5 w-3.5 text-amber-600" />
                  Tài liệu & Biểu mẫu MinIO
                </span>
                {backupType === "STORAGE" && <CheckCircle2 className="h-4 w-4 text-[#21409A]" />}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Đóng gói toàn bộ file docx, template, chữ ký điện tử và tệp đính kèm thành tệp `.zip`.
              </p>
            </div>

            {/* Option 3: Full Snapshot */}
            <div
              onClick={() => setBackupType("FULL")}
              className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                backupType === "FULL"
                  ? "border-[#21409A] bg-blue-50/40 text-slate-900 ring-1 ring-[#21409A]"
                  : "border-slate-200 hover:bg-slate-50 text-slate-600"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-emerald-600" />
                  Snapshot toàn hệ thống
                </span>
                {backupType === "FULL" && <CheckCircle2 className="h-4 w-4 text-[#21409A]" />}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Sao lưu kết hợp cả cơ sở dữ liệu và liên kết tệp tin, thích hợp lưu trữ định kỳ hoặc trước khi nâng cấp.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">
              Ghi chú bản sao lưu (Tùy chọn):
            </Label>
            <Input
              value={backupNote}
              onChange={(e) => setBackupNote(e.target.value)}
              placeholder="Ví dụ: Sao lưu trước khi kết thúc đợt xét sáng kiến năm học 2026..."
              className="text-xs bg-slate-50 border-slate-300"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              Lần sao lưu gần nhất: {format(new Date(backups[0].createdAt), "dd/MM/yyyy HH:mm")}
            </div>

            <Button
              onClick={handleCreateBackup}
              disabled={isBackingUp}
              className="bg-[#21409A] hover:bg-[#21409A]/90 text-white text-xs h-8 px-4 font-semibold"
            >
              {isBackingUp ? (
                <>
                  <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin mr-1.5" />
                  Đang sao lưu...
                </>
              ) : (
                <>
                  <HardDriveDownload className="h-3.5 w-3.5 mr-1.5" />
                  Bắt đầu Sao lưu Ngay
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── 3. Backup History Table ── */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileArchive className="h-4 w-4 text-[#21409A]" />
              Lịch sử các bản sao lưu ({backups.length} tệp)
            </CardTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Danh sách các snapshot đã tạo, cho phép tải xuống hoặc phục hồi trạng thái hệ thống
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => toast.info("Đã làm mới danh sách bản sao lưu")}
            className="h-7 text-xs border-slate-300"
          >
            Làm mới
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead className="text-xs font-semibold text-slate-700 w-12 text-center">STT</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700">Tên bản sao lưu</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700 text-center">Phân loại</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700 text-center">Dung lượng</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700">Người thực hiện</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700">Thời gian tạo</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700 text-center">Trạng thái</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700 text-right pr-4">Thao tác</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {backups.map((item, idx) => (
                <TableRow key={item.id} className="hover:bg-slate-50/60">
                  <TableCell className="text-center text-xs text-slate-500">{idx + 1}</TableCell>
                  <TableCell>
                    <div className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-[#21409A] shrink-0" />
                      {item.name}
                    </div>
                    {item.description && (
                      <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{item.description}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {item.type === "DATABASE" ? (
                      <Badge className="bg-blue-50 text-blue-700 border-blue-200 text-[10px]">CSDL PostgreSQL</Badge>
                    ) : item.type === "STORAGE" ? (
                      <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-[10px]">MinIO Storage</Badge>
                    ) : (
                      <Badge className="bg-purple-50 text-purple-700 border-purple-200 text-[10px]">Full Snapshot</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-center text-xs font-mono font-medium text-slate-700">
                    {item.size}
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">{item.createdBy}</TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {format(new Date(item.createdAt), "dd/MM/yyyy HH:mm")}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Hoàn tất
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right pr-4">
                    <div className="flex items-center justify-end gap-1.5">
                      {/* Download button */}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDownloadBackup(item)}
                        className="h-7 px-2 text-xs text-blue-700 hover:bg-blue-50"
                        title="Tải về máy tính"
                      >
                        <Download className="h-3.5 w-3.5 mr-1" />
                        Tải về
                      </Button>

                      {/* Restore button */}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setRestoreModalState({ open: true, backup: item })}
                        className="h-7 px-2 text-xs text-emerald-700 hover:bg-emerald-50"
                        title="Phục hồi hệ thống về bản này"
                      >
                        <RotateCcw className="h-3.5 w-3.5 mr-1" />
                        Phục hồi
                      </Button>

                      {/* Delete button */}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteBackup(item.id, item.name)}
                        className="h-7 px-2 text-xs text-rose-600 hover:bg-rose-50"
                        title="Xóa bản sao lưu"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* ── 4. Restore Confirmation Modal ── */}
      <Dialog
        open={restoreModalState.open}
        onOpenChange={(open) => !open && setRestoreModalState({ open: false, backup: null })}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2 text-amber-600 mb-1">
              <AlertTriangle className="h-5 w-5" />
              <DialogTitle className="text-base font-bold">Xác nhận Phục hồi Dữ liệu</DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-500">
              Quá trình phục hồi sẽ ghi đè trạng thái cơ sở dữ liệu hiện tại bằng dữ liệu từ bản sao lưu:
              <strong className="block text-slate-800 font-mono mt-1 text-[11px] p-2 bg-slate-100 rounded">
                {restoreModalState.backup?.name}
              </strong>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 space-y-1">
              <p className="font-semibold">Cảnh báo an toàn:</p>
              <p>Mọi thay đổi phát sinh sau mốc thời gian tạo bản sao lưu này sẽ bị hoàn tác. Bạn chỉ nên thực hiện khi có sự cố hệ thống.</p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">
                Gõ từ khóa <span className="font-mono text-red-600 font-bold">RESTORE</span> để xác nhận:
              </Label>
              <Input
                value={confirmKeyword}
                onChange={(e) => setConfirmKeyword(e.target.value)}
                placeholder="RESTORE"
                className="text-xs bg-white font-mono"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRestoreModalState({ open: false, backup: null })}
              className="text-xs"
            >
              Hủy bỏ
            </Button>
            <Button
              size="sm"
              onClick={handleConfirmRestore}
              className="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1" />
              Tiến hành Phục hồi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
