import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLogin } from "@/features/auth/hooks/useLogin";
import { loginTarget } from "@/lib/sessionGuard";
import { AlertCircle, Eye, EyeOff, IdCard, Loader2 } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

/** Form đăng nhập bằng mã nhân sự và mật khẩu; xong thì quay lại trang trước đó (nếu có). */
export function LoginForm() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { mutate: login, isPending, error } = useLogin();

  const [personalId, setPersonalId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const errorMessage = error ? getErrorMessage(error, COMMON_UI_MESSAGES.loginFailed) : null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    login(
      { personalId, password },
      // quay lại trang của phiên vừa hết hạn, nếu có
      { onSuccess: () => navigate(loginTarget(search), { replace: true }) },
    );
  }

  return (
    <form id="login-form" onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {/* Error alert */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* PersonalID */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="personalId" className="text-sm font-medium text-slate-700">
          Mã số cá nhân
        </Label>
        <div className="relative">
          <IdCard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <Input
            id="personalId"
            type="text"
            autoComplete="username"
            required
            value={personalId}
            onChange={(e) => setPersonalId(e.target.value)}
            placeholder="Nhập mã số nhân viên"
            className="pl-9 focus-visible:ring-[#21409A]/30 focus-visible:border-[#21409A]"
          />
        </div>
      </div>

      {/* Password */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password" className="text-sm font-medium text-slate-700">
          Mật khẩu
        </Label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu"
            className="pr-10 focus-visible:ring-[#21409A]/30 focus-visible:border-[#21409A]"
          />
          <button
            type="button"
            id="toggle-password"
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            onClick={() => setShowPassword((p) => !p)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Submit */}
      <Button
        id="login-submit"
        type="submit"
        disabled={isPending || !personalId || !password}
        className="w-full bg-[#21409A] hover:bg-[#1a3480] focus-visible:ring-[#21409A]/50"
      >
        {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        {isPending ? "Đang đăng nhập…" : "Đăng nhập"}
      </Button>
    </form>
  );
}
