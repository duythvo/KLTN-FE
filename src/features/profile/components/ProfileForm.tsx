import { Badge } from "@/components/ui/badge";
import { useState, useEffect } from "react";
import { User, Mail, Phone, IdCard, Save, Loader2, CheckCircle2, AlertCircle, FileSignature, Pen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useUpdateProfile } from "@/features/profile/hooks/useUpdateProfile";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { toast } from "sonner";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

function FieldRow({
  id,
  label,
  icon,
  children,
}: {
  id: string;
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
        <span className="text-slate-400">{icon}</span>
        {label}
      </Label>
      {children}
    </div>
  );
}

/** Form sửa hồ sơ cá nhân. */
export function ProfileForm() {
  const { data: profile, isLoading } = useProfile();
  const { mutate: updateProfile, isPending, isSuccess, error } = useUpdateProfile();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [openSigModal, setOpenSigModal] = useState<boolean>(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName ?? "");
      setEmail(profile.email ?? "");
      setPhoneNumber(profile.phoneNumber ?? "");
      setSignatureUrl((profile as any).signatureUrl || null);
    }
  }, [profile]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-3 py-8 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" />
        Đang tải thông tin…
      </div>
    );
  }

  const errorMessage = error ? getErrorMessage(error, COMMON_UI_MESSAGES.profileUpdateFailed) : null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateProfile({ fullName, email, phoneNumber });
  }

  return (
    <form id="profile-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
      {isSuccess && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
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
        <Input
          id="personalId"
          readOnly
          value={profile?.personalId ?? ""}
          className="cursor-not-allowed bg-slate-100 text-slate-500"
        />
      </FieldRow>

      <FieldRow id="fullName" label="Họ và tên" icon={<User className="h-4 w-4" />}>
        <Input
          id="fullName"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Nguyễn Văn A"
          className="focus-visible:ring-[#21409A]/30 focus-visible:border-[#21409A]"
        />
      </FieldRow>

      <FieldRow id="email" label="Email" icon={<Mail className="h-4 w-4" />}>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="example@iuh.edu.vn"
          className="focus-visible:ring-[#21409A]/30 focus-visible:border-[#21409A]"
        />
      </FieldRow>

      <FieldRow id="phoneNumber" label="Số điện thoại" icon={<Phone className="h-4 w-4" />}>
        <Input
          id="phoneNumber"
          type="tel"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          placeholder="0901 234 567"
          className="focus-visible:ring-[#21409A]/30 focus-visible:border-[#21409A]"
        />
      </FieldRow>

      {/* Chữ ký cá nhân */}
      <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
        <Label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          <FileSignature className="h-4 w-4 text-[#21409A]" />
          Chữ ký cá nhân (Đóng dấu biểu mẫu Word tự động)
        </Label>
        <div className="flex items-center gap-4 p-3 bg-slate-50 border rounded-lg">
          {signatureUrl ? (
            <div className="bg-white p-2 rounded border shadow-xs max-h-20 flex items-center justify-center">
              <img src={signatureUrl} alt="Chữ ký cá nhân" className="max-h-16 object-contain" />
            </div>
          ) : (
            <div className="text-xs text-muted-foreground italic">Chưa thiết lập chữ ký cá nhân</div>
          )}
          <Button
            type="button"
            variant="soft"
            size="sm"
            onClick={() => setOpenSigModal(true)}
            className="ml-auto text-xs flex items-center gap-1"
          >
            <Pen className="w-3.5 h-3.5" />
            {signatureUrl ? "Thay đổi chữ ký" : "Cập nhật chữ ký"}
          </Button>
        </div>
      </div>

      <SignatureCaptureModal
        mode="profile"
        open={openSigModal}
        onOpenChange={setOpenSigModal}
        initialSignatureUrl={signatureUrl || undefined}
        onConfirm={(newSig) => {
          setSignatureUrl(newSig);
          toast.success(COMMON_UI_MESSAGES.signatureUpdated);
        }}
      />

      {(profile?.roles?.length ?? 0) > 0 && (
        <Card className="border-slate-100 bg-slate-50">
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
