import React, { useRef, useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Pen, Upload, RotateCcw, Check, FileSignature } from "lucide-react";
import { toast } from "sonner";
import { userApi } from "@/features/users/api";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

interface SignatureCaptureModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (signatureDataUrl: string) => void;
  initialSignatureUrl?: string;
  title?: string;
  description?: string;
}

export default function SignatureCaptureModal({
  open,
  onOpenChange,
  onConfirm,
  initialSignatureUrl,
  title = "Ký xác nhận điện tử",
  description = "Vẽ hoặc tải lên chữ ký tay của bạn để đóng dấu vào hồ sơ đánh giá & xuất biểu mẫu Word.",
}: SignatureCaptureModalProps) {
  const [activeTab, setActiveTab] = useState<"draw" | "upload">("draw");
  const [penColor, setPenColor] = useState<string>("#003399"); // Blue by default
  const lineWidth = 2.5;
  const [saveToProfile, setSaveToProfile] = useState<boolean>(true);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [hasDrawn, setHasDrawn] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawing = useRef<boolean>(false);

  // Initialize canvas
  useEffect(() => {
    if (open && activeTab === "draw") {
      setTimeout(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Set dimensions based on client bounding rect
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * 2;
        canvas.height = rect.height * 2;
        ctx.scale(2, 2);

        ctx.strokeStyle = penColor;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // If initialSignatureUrl exists and not already drawn, we can show it or leave fresh
      }, 100);
    }
  }, [open, activeTab, penColor, lineWidth]);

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
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Vui lòng tải lên định dạng file ảnh (PNG, JPG)");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setUploadedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleConfirm = async () => {
    let finalSignatureUrl = "";

    if (activeTab === "draw") {
      const canvas = canvasRef.current;
      if (!canvas || !hasDrawn) {
        if (initialSignatureUrl) {
          finalSignatureUrl = initialSignatureUrl;
        } else {
          toast.error("Vui lòng ký tên vào khung vẽ trước khi xác nhận");
          return;
        }
      } else {
        finalSignatureUrl = canvas.toDataURL("image/png");
      }
    } else {
      if (!uploadedImage) {
        if (initialSignatureUrl) {
          finalSignatureUrl = initialSignatureUrl;
        } else {
          toast.error("Vui lòng tải lên ảnh chữ ký của bạn");
          return;
        }
      } else {
        finalSignatureUrl = uploadedImage;
      }
    }

    if (saveToProfile && finalSignatureUrl) {
      try {
        await userApi.updateMySignature(finalSignatureUrl);
        toast.success(COMMON_UI_MESSAGES.signatureSaved);
      } catch (err) {
        console.warn("Could not save signature to profile:", err);
      }
    }

    onConfirm(finalSignatureUrl);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-primary font-bold text-lg">
            <FileSignature className="w-5 h-5" />
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="draw" className="flex items-center gap-2">
              <Pen className="w-4 h-4" />
              Vẽ trực tiếp
            </TabsTrigger>
            <TabsTrigger value="upload" className="flex items-center gap-2">
              <Upload className="w-4 h-4" />
              Tải ảnh chữ ký
            </TabsTrigger>
          </TabsList>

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
                />
                <button
                  type="button"
                  onClick={() => setPenColor("#111827")}
                  className={`w-5 h-5 rounded-full bg-gray-900 border-2 ${
                    penColor === "#111827" ? "border-primary ring-2 ring-slate-400" : "border-white"
                  }`}
                  title="Mực đen"
                />
              </div>

              <Button variant="ghost" size="sm" onClick={clearCanvas} className="h-7 text-xs flex items-center gap-1 text-destructive">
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
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2 py-4">
                  <Upload className="w-8 h-8 text-muted-foreground mx-auto" />
                  <div className="text-sm font-medium">Tải lên file ảnh chữ ký (PNG nền trong suốt hoặc trắng)</div>
                  <Label
                    htmlFor="sig-upload"
                    className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-primary rounded-md cursor-pointer hover:bg-primary/90"
                  >
                    Chọn file từ máy
                  </Label>
                  <input
                    id="sig-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex items-center space-x-2 pt-2">
          <input
            type="checkbox"
            id="save-profile"
            checked={saveToProfile}
            onChange={(e) => setSaveToProfile(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-primary cursor-pointer"
          />
          <Label htmlFor="save-profile" className="text-xs font-normal cursor-pointer">
            Lưu chữ ký này vào hồ sơ cá nhân để sử dụng tự động cho các lần sau
          </Label>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={handleConfirm} className="flex items-center gap-1.5 font-bold">
            <Check className="w-4 h-4" />
            Xác nhận chữ ký
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
