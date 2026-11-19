import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import { TableLockButton, TableKeyButton } from "@/components/common";
import type { UserResponse } from "@/services/user.types";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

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
    mutationFn: (): Promise<unknown> =>
      action === "password"
        ? systemAdminApi.resetPassword(account.id, password)
        : systemAdminApi.status(account.id, !account.isActive),
    onSuccess: () => {
      const isLocking = action === "status" && account.isActive;
      const isUnlocking = action === "status" && !account.isActive;
      close();
      void qc.invalidateQueries({ queryKey: ["users"] });
      if (action === "password") {
        toast.success(COMMON_UI_MESSAGES.passwordReset);
      } else if (isLocking) {
        toast.success(COMMON_UI_MESSAGES.accountLocked);
      } else if (isUnlocking) {
        toast.success(COMMON_UI_MESSAGES.accountUnlocked);
      } else {
        toast.success(COMMON_UI_MESSAGES.accountUpdated);
      }
    },
    onError: (e) => setError(adminError(e)),
  });

  return (
    <>
      <TableLockButton
        isLocked={!account.isActive}
        disabled={account.id === user?.id}
        title={account.isActive ? "Khóa tài khoản" : "Mở khóa tài khoản"}
        onClick={() => setAction("status")}
      />
      <TableKeyButton
        title="Cấp lại mật khẩu"
        onClick={() => setAction("password")}
      />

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
              {action === "password"
                ? `Cấp lại mật khẩu cho ${account.fullName}.`
                : account.isActive
                  ? `Khóa tài khoản ${account.fullName} (${account.personalId})? Các phiên đăng nhập sẽ hết hiệu lực.`
                  : `Mở khóa tài khoản ${account.fullName} (${account.personalId}) để cho phép đăng nhập lại?`}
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
              <Button
                type="submit"
                variant={action === "status" && account.isActive ? "destructive" : "default"}
                disabled={mutation.isPending}
                className={
                  action === "status" && !account.isActive
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : undefined
                }
              >
                {mutation.isPending
                  ? "Đang xử lý…"
                  : action === "password"
                    ? "Xác nhận cấp lại"
                    : account.isActive
                      ? "Khóa tài khoản"
                      : "Mở khóa tài khoản"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
