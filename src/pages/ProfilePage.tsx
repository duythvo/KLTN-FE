import { PageHeader } from "@/components/common/PageHeader";
import { Card,CardContent } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { ProfileForm } from "@/features/profile/components/ProfileForm";
import { UserCircle } from "lucide-react";

function ProfilePage() {
  const { user } = useAuth();

  const displayName = user?.fullName ?? "—";
  const initials = displayName
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Tài khoản" },
          { label: "Thông tin cá nhân" },
        ]}
        title="Thông tin cá nhân"
        className="mb-6"
      />

      <Card className="overflow-hidden border-slate-200 shadow-sm">
        {/* Card header */}
        <div className="flex items-center gap-4 bg-[#21409A]   px-6 py-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FDB924] text-2xl font-bold text-[#21409A] shadow-lg">
            {displayName !== "—" ? initials : <UserCircle className="h-8 w-8" />}
          </div>
          <div>
            <p className="text-lg font-bold text-white">{displayName}</p>
            <p className="text-sm text-white/80">{user?.email ?? ""}</p>
          </div>
        </div>

        <CardContent className="px-6 py-6">
          <ProfileForm />
        </CardContent>
      </Card>
    </main>
  );
}

export default ProfilePage;
