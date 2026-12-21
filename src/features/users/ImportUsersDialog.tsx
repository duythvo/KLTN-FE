import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { adminError } from "@/features/systemAdmin/api";
import { saveDownload } from "@/features/formTemplates/download";
import { userApi, type UserImportResult } from "./api";
import { userKeys } from "./hooks/useUsers";

/**
 * Nhập nhanh tài khoản từ Excel: tải file mẫu, chọn file, (tuỳ chọn) mật khẩu mặc định cho dòng không ghi mật khẩu.
 * Dòng hợp lệ được tạo ngay; dòng lỗi được liệt kê để sửa rồi nhập lại. Không cấp được vai trò ADMIN.
 */
export function ImportUsersDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const cache = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<UserImportResult | null>(null);

  const reset = () => {
    setFile(null);
    setPassword("");
    setError("");
    setResult(null);
    if (input.current) input.current.value = "";
  };

  const downloadTemplate = async () => {
    try {
      saveDownload((await userApi.importTemplate()).data, "mau-nhap-nguoi-dung.xlsx");
    } catch (e) {
      toast.error(adminError(e));
    }
  };

  const submit = async () => {
    if (!file) {
      setError("Chọn file Excel (.xlsx) cần nhập.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const res = (await userApi.importExcel(file, password || undefined)).data.result;
      setResult(res);
      if (res.created > 0) {
        toast.success(`Đã tạo ${res.created} tài khoản`);
        void cache.invalidateQueries({ queryKey: userKeys.lists() });
      }
    } catch (e) {
      setError(adminError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#21409A]">
            <FileSpreadsheet className="h-5 w-5" />
            Nhập người dùng từ Excel
          </DialogTitle>
          <DialogDescription>
            Mỗi dòng là một tài khoản. Vai trò để trống là Giảng viên; không cấp được vai trò Quản trị viên hệ thống
            (ADMIN).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-sm">
            <span className="text-slate-700">
              Bước 1: tải file mẫu, điền theo sheet "Hướng dẫn" (mã vai trò, mã khoa).
            </span>
            <Button type="button" variant="soft" size="sm" onClick={() => void downloadTemplate()}>
              <Download className="h-4 w-4" />
              Tải file mẫu
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="import-file">Bước 2: chọn file (.xlsx)</Label>
              <input
                ref={input}
                id="import-file"
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-slate-200 file:bg-white file:px-3 file:py-1.5 file:text-sm"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setResult(null);
                  setError("");
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="import-password">Mật khẩu mặc định</Label>
              <Input
                id="import-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Dùng cho dòng không ghi mật khẩu"
              />
              <p className="text-xs text-slate-500">Tối thiểu 8 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt.</p>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}

          {result && (
            <div className="space-y-2" role="status">
              <p className="text-sm">
                Đã đọc <strong>{result.total}</strong> dòng: tạo mới{" "}
                <strong className="text-emerald-700">{result.created}</strong>, lỗi{" "}
                <strong className={result.errors.length ? "text-red-700" : ""}>{result.errors.length}</strong>.
              </p>
              {result.errors.length > 0 && (
                <Table containerClassName="max-h-64 rounded-md border">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-20">Dòng</TableHead>
                      <TableHead className="w-32">Mã cá nhân</TableHead>
                      <TableHead>Lỗi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.errors.map((e) => (
                      <TableRow key={e.row}>
                        <TableCell>{e.row}</TableCell>
                        <TableCell>{e.personalId || "—"}</TableCell>
                        <TableCell className="text-red-700">{e.message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset();
                onOpenChange(false);
              }}
            >
              Đóng
            </Button>
            <Button
              type="button"
              disabled={busy || !file}
              onClick={() => void submit()}
              className="bg-[#21409A] text-white hover:bg-[#1b347d]"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}Nhập người dùng
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
