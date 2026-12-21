import React, { useRef, useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Pen, Upload, RotateCcw, Check, FileSignature, UserCheck, Save, Info, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { userApi } from "@/features/users/api";
import { getErrorMessage } from "@/lib/utils";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

/** Ảnh chữ ký tải lên: PNG / JPEG, tối đa 300 KB (backend kiểm tra lại cùng giới hạn). */
const MAX_UPLOAD_BYTES = 300 * 1024;
const ALLOWED_TYPES = ["image/png", "image/jpeg"];

type SigTab = "profile" | "draw" | "upload";

interface SignatureCaptureModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Chữ ký được chọn để áp vào biểu mẫu (hoặc chữ ký Profile mới khi mode = "profile"). */
  onConfirm: (signatureDataUrl: string) => void;
  /**
   * "form" (mặc định): ký trên một biểu mẫu — chọn "Dùng chữ ký Profile" hoặc "Ký mới";
   * ký mới thì chỉ dùng cho biểu mẫu này, hoặc bấm "Lưu vào Profile" để thay chữ ký Profile.
   * "profile": trang Hồ sơ cá nhân — chữ ký mới được lưu thẳng vào Profile.
   */
  mode?: "form" | "profile";
  initialSignatureUrl?: string;
  title?: string;
  description?: string;
}

/** Hộp thoại lấy chữ ký: vẽ tay, tải ảnh lên hoặc dùng chữ ký đã lưu trong hồ sơ. */
export default function SignatureCaptureModal(props: SignatureCaptureModalProps) {
  // Nội dung chỉ mount khi mở: mỗi lần mở là một trạng thái mới (chưa vẽ, chưa tải ảnh, tải lại chữ ký Profile)
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <SignatureCaptureBody {...props} />}
    </Dialog>
  );
}

function SignatureCaptureBody({
  open,
  onOpenChange,
  onConfirm,
  mode = "form",
  title = "Ký xác nhận điện tử",
  description = "Dùng chữ ký đã lưu trong Profile hoặc ký mới cho biểu mẫu này.",
}: SignatureCaptureModalProps) {
  const isFormMode = mode === "form";
  const [activeTab, setActiveTab] = useState<SigTab>("draw");
  const [penColor, setPenColor] = useState<string>("#003399"); // Blue by default
  const lineWidth = 2.5;
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [hasDrawn, setHasDrawn] = useState<boolean>(false);

  // Chữ ký đang lưu trong Profile (tải mỗi lần mở hộp ký ở chế độ biểu mẫu)
  const [profileSig, setProfileSig] = useState<string | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(isFormMode);
  // Bước xác nhận thay chữ ký Profile cũ bằng chữ ký mới
  const [pendingReplace, setPendingReplace] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawing = useRef<boolean>(false);

  // Mở hộp ký: làm mới trạng thái, tải chữ ký Profile; có chữ ký Profile thì mở sẵn tab "Dùng chữ ký Profile"
  useEffect(() => {
    if (!isFormMode) return;
    userApi
      .getMyInfo()
      .then((res) => {
        const sig = res.data.result?.signatureUrl || null;
        setProfileSig(sig);
        setActiveTab(sig ? "profile" : "draw");
      })
      .catch(() => {
        setProfileSig(null);
        setActiveTab("draw");
      })
      .finally(() => setLoadingProfile(false));
  }, [isFormMode]);

  // Initialize canvas
  useEffect(() => {
    if (open && activeTab === "draw" && !pendingReplace) {
      setTimeout(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Đặt kích thước theo bounding rect của phần tử
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * 2;
        canvas.height = rect.height * 2;
        ctx.scale(2, 2);

        ctx.strokeStyle = penColor;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
      }, 100);
    }
  }, [open, activeTab, penColor, lineWidth, pendingReplace]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    isDrawing.current = true;
    const rect = canvas.getBoundingClientRect();
    const x = "touches" in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = "touches" in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setHasDrawn(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = "touches" in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = "touches" in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    isDrawing.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error("Chỉ nhận ảnh chữ ký PNG hoặc JPG");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error("Ảnh chữ ký quá lớn (tối đa 300 KB)");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setUploadedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  /** Chữ ký mới vừa vẽ / tải lên; null (kèm thông báo) nếu chưa có. */
  const readNewSignature = (): string | null => {
    if (activeTab === "draw") {
      const canvas = canvasRef.current;
      if (!canvas || !hasDrawn) {
        toast.error("Vui lòng ký tên vào khung vẽ trước khi xác nhận");
        return null;
      }
      return canvas.toDataURL("image/png");
    }
    if (!uploadedImage) {
      toast.error("Vui lòng tải lên ảnh chữ ký của bạn");
      return null;
    }
    return uploadedImage;
  };

  const finish = (sig: string) => {
    onConfirm(sig);
    onOpenChange(false);
  };

  const saveToProfileAndUse = async (sig: string) => {
    setSaving(true);
    try {
      await userApi.updateMySignature(sig);
      setProfileSig(sig);
      toast.success(profileSig ? "Đã thay chữ ký Profile" : COMMON_UI_MESSAGES.signatureSaved);
      finish(sig);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không lưu được chữ ký vào Profile"));
    } finally {
      setSaving(false);
    }
  };

  // ── Hành động ──
  const handleUseProfile = () => {
    if (profileSig) finish(profileSig);
  };

  const handleUseOnlyHere = () => {
    const sig = readNewSignature();
    if (sig) finish(sig);
  };

  const handleSaveToProfile = () => {
    const sig = readNewSignature();
    if (!sig) return;
    // Profile đã có chữ ký → hỏi lại trước khi thay
    if (profileSig) {
      setPendingReplace(sig);
      return;
    }
    void saveToProfileAndUse(sig);
  };

  const isNewTab = activeTab === "draw" || activeTab === "upload";

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-primary font-bold text-lg">
          <FileSignature className="w-5 h-5" />
          {pendingReplace ? "Thay chữ ký Profile?" : title}
        </DialogTitle>
        <DialogDescription>
          {pendingReplace
            ? "Chữ ký Profile cũ sẽ được thay bằng chữ ký mới. Các biểu mẫu đã ký trước đây giữ nguyên chữ ký cũ."
            : isFormMode
              ? description
              : "Vẽ hoặc tải lên chữ ký tay. Chữ ký được lưu vào Profile để dùng cho các biểu mẫu."}
        </DialogDescription>
      </DialogHeader>

      {pendingReplace ? (
        <div className="grid grid-cols-2 gap-3 py-2">
          <figure className="space-y-1.5">
            <figcaption className="text-xs font-medium text-slate-500">Chữ ký Profile hiện tại</figcaption>
            <div className="flex h-28 items-center justify-center rounded-lg border bg-white p-2">
              {profileSig && <img src={profileSig} alt="Chữ ký Profile hiện tại" className="max-h-24 object-contain" />}
            </div>
          </figure>
          <figure className="space-y-1.5">
            <figcaption className="text-xs font-medium text-slate-500">Chữ ký mới</figcaption>
            <div className="flex h-28 items-center justify-center rounded-lg border-2 border-primary/40 bg-white p-2">
              <img src={pendingReplace} alt="Chữ ký mới" className="max-h-24 object-contain" />
            </div>
          </figure>
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as SigTab)} className="w-full">
          <TabsList className={`grid w-full ${isFormMode ? "grid-cols-3" : "grid-cols-2"}`}>
            {isFormMode && (
              <TabsTrigger
                value="profile"
                disabled={!profileSig}
                className="flex items-center gap-1.5 text-xs sm:text-sm"
              >
                <UserCheck className="w-4 h-4" />
                Chữ ký Profile
              </TabsTrigger>
            )}
            <TabsTrigger value="draw" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <Pen className="w-4 h-4" />
              {isFormMode ? "Ký mới" : "Vẽ trực tiếp"}
            </TabsTrigger>
            <TabsTrigger value="upload" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <Upload className="w-4 h-4" />
              Tải ảnh
            </TabsTrigger>
          </TabsList>

          {isFormMode && (
            <TabsContent value="profile" className="space-y-3 pt-2">
              <div className="flex h-44 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-white p-3">
                {loadingProfile ? (
                  <span className="text-sm text-slate-500">Đang tải chữ ký Profile...</span>
                ) : profileSig ? (
                  <img src={profileSig} alt="Chữ ký Profile" className="max-h-36 object-contain" />
                ) : (
                  <span className="text-sm text-slate-500">Bạn chưa có chữ ký Profile.</span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Chữ ký này được sao vào biểu mẫu. Đổi chữ ký Profile sau này không làm thay đổi biểu mẫu đã ký.
              </p>
            </TabsContent>
          )}

          <TabsContent value="draw" className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <span>Màu mực:</span>
                <button
                  type="button"
                  onClick={() => setPenColor("#003399")}
                  className={`w-5 h-5 rounded-full bg-blue-700 border-2 ${
                    penColor === "#003399" ? "border-primary ring-2 ring-blue-300" : "border-white"
                  }`}
                  title="Mực xanh truyền thống"
                  aria-label="Mực xanh"
                />
                <button
                  type="button"
                  onClick={() => setPenColor("#111827")}
                  className={`w-5 h-5 rounded-full bg-gray-900 border-2 ${
                    penColor === "#111827" ? "border-primary ring-2 ring-slate-400" : "border-white"
                  }`}
                  title="Mực đen"
                  aria-label="Mực đen"
                />
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={clearCanvas}
                className="h-7 text-xs flex items-center gap-1 text-destructive"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Xóa vẽ lại
              </Button>
            </div>

            <div className="border-2 border-dashed border-slate-300 rounded-lg p-1 bg-white dark:bg-zinc-950 relative">
              <canvas
                ref={canvasRef}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="w-full h-44 cursor-crosshair touch-none"
              />
              {!hasDrawn && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-muted-foreground/40 text-sm">
                  Ký vào vùng này bằng chuột hoặc ngón tay
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="upload" className="space-y-3 pt-2">
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center bg-slate-50 dark:bg-zinc-900">
              {uploadedImage ? (
                <div className="space-y-3">
                  <div className="bg-white p-3 rounded border inline-block shadow-xs max-h-40 overflow-hidden">
                    <img src={uploadedImage} alt="Chữ ký" className="max-h-32 object-contain mx-auto" />
                  </div>
                  <div>
                    <Label htmlFor="sig-reupload" className="cursor-pointer text-xs text-primary underline">
                      Chọn ảnh khác
                    </Label>
                    <input
                      id="sig-reupload"
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2 py-4">
                  <Upload className="w-8 h-8 text-muted-foreground mx-auto" />
                  <div className="text-sm font-medium">
                    Ảnh chữ ký PNG / JPG (nền trong suốt hoặc trắng, tối đa 300 KB)
                  </div>
                  <Label
                    htmlFor="sig-upload"
                    className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-primary rounded-md cursor-pointer hover:bg-primary/90"
                  >
                    Chọn file từ máy
                  </Label>
                  <input
                    id="sig-upload"
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      )}

      {/* Profile chưa có chữ ký: gợi ý lưu chữ ký mới để dùng lại */}
      {isFormMode && isNewTab && !pendingReplace && !loadingProfile && !profileSig && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-md border border-blue-200 bg-blue-50 p-2.5 text-xs text-[#21409A]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          Bạn chưa có chữ ký Profile. Bấm "Lưu vào Profile" để dùng lại chữ ký này cho các biểu mẫu sau.
        </p>
      )}

      <DialogFooter className="gap-2 sm:gap-0">
        {pendingReplace ? (
          <>
            <Button variant="outline" disabled={saving} onClick={() => setPendingReplace(null)} className="gap-1.5">
              <ArrowLeft className="w-4 h-4" />
              Quay lại
            </Button>
            <Button
              disabled={saving}
              onClick={() => void saveToProfileAndUse(pendingReplace)}
              className="gap-1.5 font-bold"
            >
              <Save className="w-4 h-4" />
              {saving ? "Đang lưu..." : "Thay chữ ký Profile"}
            </Button>
          </>
        ) : !isFormMode ? (
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button disabled={saving} onClick={handleSaveToProfile} className="gap-1.5 font-bold">
              <Check className="w-4 h-4" />
              {saving ? "Đang lưu..." : "Lưu chữ ký"}
            </Button>
          </>
        ) : activeTab === "profile" ? (
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button disabled={!profileSig} onClick={handleUseProfile} className="gap-1.5 font-bold">
              <UserCheck className="w-4 h-4" />
              Dùng chữ ký Profile
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button
              variant={profileSig ? "outline" : "default"}
              disabled={saving}
              onClick={handleSaveToProfile}
              className="gap-1.5"
            >
              <Save className="w-4 h-4" />
              {saving ? "Đang lưu..." : profileSig ? "Lưu vào Profile (thay chữ ký cũ)" : "Lưu vào Profile"}
            </Button>
            <Button disabled={saving} onClick={handleUseOnlyHere} className="gap-1.5 font-bold">
              <Check className="w-4 h-4" />
              Chỉ dùng cho mẫu này
            </Button>
          </>
        )}
      </DialogFooter>
    </DialogContent>
  );
}
