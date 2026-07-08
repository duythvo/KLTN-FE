import { useAuth } from "@/context/AuthContext";
import { ProfileForm } from "@/features/profile/components/ProfileForm";
import { UserCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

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
    <main className="mx-auto max-w-2xl p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Thông tin cá nhân</h1>
        <p className="mt-1 text-sm text-gray-500">Xem và cập nhật thông tin tài khoản của bạn</p>
      </div>

      <Card className="overflow-hidden border-gray-200 shadow-sm">
        {/* Card header */}
        <div className="flex items-center gap-4 bg-gradient-to-r from-[#21409A] to-[#1a3480] px-6 py-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FDB924] text-2xl font-bold text-[#21409A] shadow-lg">
            {displayName !== "—" ? initials : <UserCircle className="h-8 w-8" />}
          </div>
          <div>
            <p className="text-lg font-bold text-white">{displayName}</p>
            <p className="text-sm text-white/60">{user?.email ?? ""}</p>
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
