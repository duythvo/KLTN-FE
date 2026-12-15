import { PageHeader } from "@/components/common/PageHeader";
import { pageHeading } from "@/constants/navigation";
import { Card,CardContent } from "@/components/ui/card";
import { ChangePasswordForm } from "@/features/changePassword/components/ChangePasswordForm";

function ChangePasswordPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        {...pageHeading("changePassword")}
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
