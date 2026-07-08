import { useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChangePassword } from "@/features/changePassword/hooks/useChangePassword";

function PasswordField({
  id, label, value, onChange, placeholder, show, onToggleShow,
}: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; show: boolean; onToggleShow: () => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
        <KeyRound className="h-4 w-4 text-gray-400" />
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="new-password"
          className="pr-10 focus-visible:ring-[#21409A]/30 focus-visible:border-[#21409A]"
        />
        <button type="button" aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={onToggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export function ChangePasswordForm() {
  const { mutate: changePassword, isPending, isSuccess, error, reset } = useChangePassword();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const errorMessage = validationError ?? (error instanceof Error ? error.message : error ? "Đổi mật khẩu thất bại" : null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setValidationError(null);
    reset();
    if (newPassword.length < 6) { setValidationError("Mật khẩu phải có ít nhất 6 ký tự."); return; }
    if (newPassword !== confirmPassword) { setValidationError("Mật khẩu xác nhận không khớp."); return; }
    changePassword({ password: newPassword }, { onSuccess: () => { setNewPassword(""); setConfirmPassword(""); } });
  }

  return (
    <form id="change-password-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
      {isSuccess && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Mật khẩu đã được cập nhật thành công.
        </div>
      )}
      {errorMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMessage}
        </div>
      )}

      <p className="rounded-lg bg-blue-50 px-4 py-3 text-xs text-[#21409A]">
        Mật khẩu phải có ít nhất <strong>6 ký tự</strong>. Nên kết hợp chữ hoa, chữ thường, số và ký tự đặc biệt.
      </p>

      <PasswordField id="new-password" label="Mật khẩu mới" value={newPassword} onChange={setNewPassword}
        placeholder="Nhập mật khẩu mới" show={showNew} onToggleShow={() => setShowNew((p) => !p)} />

      <PasswordField id="confirm-password" label="Xác nhận mật khẩu" value={confirmPassword} onChange={setConfirmPassword}
        placeholder="Nhập lại mật khẩu mới" show={showConfirm} onToggleShow={() => setShowConfirm((p) => !p)} />

      {confirmPassword && (
        <p className={cn("text-xs", newPassword === confirmPassword ? "text-green-600" : "text-red-500")}>
          {newPassword === confirmPassword ? "✓ Mật khẩu khớp" : "✗ Mật khẩu không khớp"}
        </p>
      )}

      <div className="flex justify-end pt-2">
        <Button id="change-password-submit" type="submit" disabled={isPending || !newPassword || !confirmPassword}
          className="bg-[#21409A] hover:bg-[#1a3480] focus-visible:ring-[#21409A]/50">
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPending ? "Đang lưu…" : "Đổi mật khẩu"}
        </Button>
      </div>
    </form>
  );
}
