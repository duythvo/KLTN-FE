import { useState, useEffect } from "react";
import { User, Mail, Phone, IdCard, Save, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useUpdateProfile } from "@/features/profile/hooks/useUpdateProfile";

function FieldRow({ id, label, icon, children }: { id: string; label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
        <span className="text-gray-400">{icon}</span>
        {label}
      </Label>
      {children}
    </div>
  );
}

export function ProfileForm() {
  const { data: profile, isLoading } = useProfile();
  const { mutate: updateProfile, isPending, isSuccess, error } = useUpdateProfile();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName ?? "");
      setEmail(profile.email ?? "");
      setPhoneNumber(profile.phoneNumber ?? "");
    }
  }, [profile]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-3 py-8 text-sm text-gray-400">
        <Loader2 className="h-4 w-4 animate-spin" />
        Đang tải thông tin…
      </div>
    );
  }

  const errorMessage = error instanceof Error ? error.message : error ? "Cập nhật thất bại" : null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateProfile({ fullName, email, phoneNumber });
  }

  return (
    <form id="profile-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
      {isSuccess && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Thông tin đã được cập nhật thành công.
        </div>
      )}
      {errorMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMessage}
        </div>
      )}

      <FieldRow id="personalId" label="Mã số cá nhân" icon={<IdCard className="h-4 w-4" />}>
        <Input id="personalId" readOnly value={profile?.personalId ?? ""} className="cursor-not-allowed bg-gray-100 text-gray-500" />
      </FieldRow>

      <FieldRow id="fullName" label="Họ và tên" icon={<User className="h-4 w-4" />}>
        <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nguyễn Văn A"
          className="focus-visible:ring-[#21409A]/30 focus-visible:border-[#21409A]" />
      </FieldRow>

      <FieldRow id="email" label="Email" icon={<Mail className="h-4 w-4" />}>
        <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="example@iuh.edu.vn"
          className="focus-visible:ring-[#21409A]/30 focus-visible:border-[#21409A]" />
      </FieldRow>

      <FieldRow id="phoneNumber" label="Số điện thoại" icon={<Phone className="h-4 w-4" />}>
        <Input id="phoneNumber" type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="0901 234 567"
          className="focus-visible:ring-[#21409A]/30 focus-visible:border-[#21409A]" />
      </FieldRow>

      {(profile?.roles?.length ?? 0) > 0 && (
        <Card className="border-gray-100 bg-gray-50">
          <CardContent className="flex flex-wrap gap-2 pt-4">
            {profile!.roles.map((role) => (
              <Badge key={role.name} className="bg-[#21409A]/10 text-[#21409A] hover:bg-[#21409A]/15">
                {role.name}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end pt-2">
        <Button
          id="profile-save"
          type="submit"
          disabled={isPending}
          className="bg-[#21409A] hover:bg-[#1a3480] focus-visible:ring-[#21409A]/50"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {isPending ? "Đang lưu…" : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  );
}
