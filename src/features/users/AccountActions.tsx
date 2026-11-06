import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound, LockKeyhole, UnlockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { systemAdminApi, adminError } from "@/features/systemAdmin/api";
import { useAuth } from "@/context/AuthContext";
import type { UserResponse } from "@/services/user.types";

export function AccountActions({ account }: { account: UserResponse }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [action, setAction] = useState<"status" | "password" | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const close = () => {
    setAction(null);
    setPassword("");
    setConfirmPassword("");
    setError("");
  };
  const mutation = useMutation({
    mutationFn: () =>
      action === "password"
        ? systemAdminApi.resetPassword(account.id, password)
        : systemAdminApi.status(account.id, !account.isActive),
    onSuccess: () => {
      close();
      void qc.invalidateQueries({ queryKey: ["users"] });
      toast.success("Đã cập nhật tài khoản");
    },
    onError: (e) => setError(adminError(e)),
  });
  return (
    <>
      <span
        className={`whitespace-nowrap text-sm ${account.isActive ? "text-green-800" : "text-red-700"}`}
      >
        {account.isActive ? "Hoạt động" : "Đã khóa"}
      </span>
      <Button
        size="icon"
        variant="ghost"
        disabled={account.id === user?.id}
        aria-label={`${account.isActive ? "Khóa" : "Mở khóa"} ${account.personalId}`}
        onClick={() => setAction("status")}
      >
        {account.isActive ? (
          <LockKeyhole className="h-4 w-4" />
        ) : (
          <UnlockKeyhole className="h-4 w-4" />
        )}
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label={`Cấp lại mật khẩu ${account.personalId}`}
        onClick={() => setAction("password")}
      >
        <KeyRound className="h-4 w-4" />
      </Button>
      <Dialog
        open={action !== null}
        onOpenChange={(open) => !open && !mutation.isPending && close()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action === "password"
                ? "Cấp lại mật khẩu"
                : account.isActive
                  ? "Khóa tài khoản"
                  : "Mở khóa tài khoản"}
            </DialogTitle>
            <DialogDescription>
              {account.fullName} ({account.personalId}). Các phiên đăng nhập
              hiện tại sẽ hết hiệu lực.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (action === "password" && password !== confirmPassword) {
                setError("Mật khẩu xác nhận chưa khớp");
                return;
              }
              mutation.mutate();
            }}
            className="space-y-4"
          >
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            {action === "password" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor={`password-${account.id}`}>Mật khẩu mới</Label>
                  <Input
                    id={`password-${account.id}`}
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={72}
                    pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^a-zA-Z0-9\s]).{8,}"
                    title="Ít nhất 8 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`confirm-${account.id}`}>
                    Nhập lại mật khẩu
                  </Label>
                  <Input
                    id={`confirm-${account.id}`}
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <p className="text-sm text-slate-600">
                  Ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc
                  biệt. Cung cấp mật khẩu mới cho người dùng qua kênh riêng.
                </p>
              </>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={close}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Đang xử lý…" : "Xác nhận"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
