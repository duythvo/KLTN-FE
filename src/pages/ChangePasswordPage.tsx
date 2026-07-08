import { ChangePasswordForm } from "@/features/changePassword/components/ChangePasswordForm";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldCheck } from "lucide-react";

function ChangePasswordPage() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Đổi mật khẩu</h1>
        <p className="mt-1 text-sm text-gray-500">Cập nhật mật khẩu để bảo vệ tài khoản của bạn</p>
      </div>

      <Card className="overflow-hidden border-gray-200 shadow-sm">
        {/* Card header banner */}
        <div className="flex items-center gap-3 bg-gradient-to-r from-[#21409A] to-[#1a3480] px-6 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="font-semibold text-white">Bảo mật tài khoản</p>
            <p className="text-xs text-white/60">Mật khẩu mạnh giúp bảo vệ dữ liệu của bạn</p>
          </div>
        </div>

        <CardContent className="px-6 py-6">
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </main>
  );
}

export default ChangePasswordPage;
