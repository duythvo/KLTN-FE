import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChangePassword } from "@/features/changePassword/hooks/useChangePassword";
import { cn } from "@/lib/utils";
import { AlertCircle,Check,CheckCircle2,Eye,EyeOff,KeyRound,Loader2,X } from "lucide-react";
import { useState } from "react";

function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  show,
  onToggleShow,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  show: boolean;
  onToggleShow: () => void;
  autoComplete?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
        <KeyRound className="h-4 w-4 text-slate-400" />
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="pr-10 focus-visible:ring-[#21409A]/30 focus-visible:border-[#21409A]"
        />
        <button
          type="button"
          aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          onClick={onToggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export function ChangePasswordForm() {
  const { mutate: changePassword, isPending, isSuccess, error, reset } = useChangePassword();

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [validationError, setValidationError] = useState<string | null>(null);

  // Criteria validation checks for new password
  const hasMinLength = newPassword.length >= 8;
  const hasUpperLower = /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword);
  const hasNumber = /\d/.test(newPassword);
  const hasSpecial = /[^a-zA-Z0-9\s]/.test(newPassword);
  const isAllValid = hasMinLength && hasUpperLower && hasNumber && hasSpecial;

  // Extract server error message if available
  const serverErrorMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
  const errorMessage =
    validationError ??
    (serverErrorMessage ||
      (error instanceof Error ? error.message : error ? "Đổi mật khẩu thất bại" : null));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setValidationError(null);
    reset();

    if (!oldPassword.trim()) {
      setValidationError("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    if (!hasMinLength) {
      setValidationError("Mật khẩu mới phải có ít nhất 8 ký tự.");
      return;
    }
    if (!isAllValid) {
      setValidationError("Mật khẩu mới phải bao gồm ít nhất 1 chữ hoa, 1 chữ thường, 1 chữ số và 1 ký tự đặc biệt.");
      return;
    }
    if (newPassword === oldPassword) {
      setValidationError("Mật khẩu mới không được trùng với mật khẩu hiện tại.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setValidationError("Mật khẩu xác nhận không khớp.");
      return;
    }

    changePassword(
      { oldPassword, newPassword },
      {
        onSuccess: () => {
          setOldPassword("");
          setNewPassword("");
          setConfirmPassword("");
        },
      }
    );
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

      {/* Field: Current password */}
      <PasswordField
        id="old-password"
        label="Mật khẩu hiện tại"
        value={oldPassword}
        onChange={(v) => {
          setOldPassword(v);
          setValidationError(null);
        }}
        placeholder="Nhập mật khẩu hiện tại của bạn"
        show={showOld}
        onToggleShow={() => setShowOld((p) => !p)}
        autoComplete="current-password"
      />

      {/* Field: New password */}
      <PasswordField
        id="new-password"
        label="Mật khẩu mới"
        value={newPassword}
        onChange={(v) => {
          setNewPassword(v);
          setValidationError(null);
        }}
        placeholder="Nhập mật khẩu mới"
        show={showNew}
        onToggleShow={() => setShowNew((p) => !p)}
        autoComplete="new-password"
      />

      {/* Realtime password requirements checklist */}
      {newPassword && (
        <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1.5 border border-slate-100">
          <p className="font-semibold text-slate-700 mb-1">Yêu cầu mật khẩu mới:</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <div className={cn("flex items-center gap-1.5", hasMinLength ? "text-green-600" : "text-slate-500")}>
              {hasMinLength ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5 text-slate-400" />}
              <span>Tối thiểu 8 ký tự</span>
            </div>
            <div className={cn("flex items-center gap-1.5", hasUpperLower ? "text-green-600" : "text-slate-500")}>
              {hasUpperLower ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5 text-slate-400" />}
              <span>Chữ hoa và chữ thường</span>
            </div>
            <div className={cn("flex items-center gap-1.5", hasNumber ? "text-green-600" : "text-slate-500")}>
              {hasNumber ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5 text-slate-400" />}
              <span>Ít nhất 1 chữ số</span>
            </div>
            <div className={cn("flex items-center gap-1.5", hasSpecial ? "text-green-600" : "text-slate-500")}>
              {hasSpecial ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5 text-slate-400" />}
              <span>Ít nhất 1 ký tự đặc biệt (@, #, $...)</span>
            </div>
          </div>
        </div>
      )}

      {/* Field: Confirm password */}
      <PasswordField
        id="confirm-password"
        label="Xác nhận mật khẩu mới"
        value={confirmPassword}
        onChange={(v) => {
          setConfirmPassword(v);
          setValidationError(null);
        }}
        placeholder="Nhập lại mật khẩu mới"
        show={showConfirm}
        onToggleShow={() => setShowConfirm((p) => !p)}
        autoComplete="new-password"
      />

      {confirmPassword && (
        <p
          className={cn(
            "text-xs font-medium",
            newPassword === confirmPassword ? "text-green-600" : "text-red-500"
          )}
        >
          {newPassword === confirmPassword ? "✓ Mật khẩu xác nhận khớp" : "✗ Mật khẩu xác nhận không khớp"}
        </p>
      )}

      <div className="flex justify-end pt-2">
        <Button
          id="change-password-submit"
          type="submit"
          disabled={isPending || !oldPassword || !newPassword || !confirmPassword}
          className="bg-[#21409A] hover:bg-[#1a3480] focus-visible:ring-[#21409A]/50"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPending ? "Đang lưu…" : "Đổi mật khẩu"}
        </Button>
      </div>
    </form>
  );
}
