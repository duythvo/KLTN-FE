import { PageHeader } from "@/components/common/PageHeader";
import { Card,CardContent } from "@/components/ui/card";
import { ChangePasswordForm } from "@/features/changePassword/components/ChangePasswordForm";

function ChangePasswordPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Tài khoản" },
          { label: "Đổi mật khẩu" },
        ]}
        title="Đổi mật khẩu"
        className="mb-6"
      />

      <Card className="overflow-hidden border-slate-200 shadow-sm">
        {/* Card header banner */}
        

        <CardContent className="px-6 py-6">
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </main>
  );
}

export default ChangePasswordPage;
