import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  QrCode,
  Copy,
  ExternalLink,
  ShieldCheck,
  Smartphone,
  Maximize2,
  Minimize2,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { UNIT_REVIEW_MESSAGES } from "@/constants/messages-unit-review";

interface VotingQrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  periodId?: string;
  departmentId?: string;
  periodName?: string;
  departmentName?: string;
  attendeeCount?: number;
  /** Mã phòng của vòng đang mở — người quét QR mới vào được phòng bỏ phiếu. */
  joinCode?: string | null;
}

export const VotingQrDialog: React.FC<VotingQrDialogProps> = ({
  open,
  onOpenChange,
  periodId,
  departmentId,
  periodName,
  departmentName,
  attendeeCount,
  joinCode,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [isProjectorMode, setIsProjectorMode] = useState<boolean>(false);

  // Xây dựng link bỏ phiếu trực tiếp
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const params = new URLSearchParams();
  if (periodId) params.set("periodId", periodId);
  if (departmentId) params.set("deptId", departmentId);
  if (joinCode) params.set("code", joinCode);
  const queryString = params.toString();
  const votingUrl = `${origin}/evaluation/unit-voting${queryString ? `?${queryString}` : ""}`;

  useEffect(() => {
    if (!open) return;
    import("qrcode").then(({ default: QRCode }) => QRCode.toDataURL(votingUrl, {
      width: isProjectorMode ? 460 : 300,
      margin: 2,
      color: {
        dark: "#1e3a8a", // IUH Navy Blue
        light: "#ffffff",
      },
      errorCorrectionLevel: "H",
    }))
      .then((url) => setQrDataUrl(url))
      // Không gửi link phiên họp ra dịch vụ bên ngoài; lỗi thì vẫn còn link để sao chép
      .catch((err) => console.error("Lỗi tạo mã QR:", err));
  }, [open, votingUrl, isProjectorMode]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(votingUrl);
    setCopied(true);
    toast.success(UNIT_REVIEW_MESSAGES.copyLinkSuccess);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`transition-all duration-300 max-h-[92vh] overflow-y-auto ${
          isProjectorMode
            ? "max-w-4xl w-[95vw] p-8 bg-slate-900 text-white border-blue-500 shadow-2xl"
            : "max-w-xl w-[95vw] p-6 bg-white border-slate-200"
        }`}
      >
        <DialogHeader className="space-y-1.5 text-center sm:text-left">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <DialogTitle
                className={`text-lg font-semibold flex items-center gap-2 ${
                  isProjectorMode ? "text-white" : "text-slate-900"
                }`}
              >
                <QrCode className={`h-5 w-5 ${isProjectorMode ? "text-blue-300" : "text-[#21409A]"}`} />
                Mã QR bỏ phiếu kín
              </DialogTitle>
              <DialogDescription
                className={`text-xs mt-0.5 ${
                  isProjectorMode ? "text-slate-300" : "text-slate-500"
                }`}
              >
                {[departmentName, periodName, attendeeCount ? `${attendeeCount} đại biểu tham dự` : ""]
                  .filter(Boolean)
                  .join(" • ")}
              </DialogDescription>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsProjectorMode(!isProjectorMode)}
              className={`h-8 text-xs font-medium flex items-center gap-1.5 ${
                isProjectorMode
                  ? "bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
              title={isProjectorMode ? "Thu nhỏ về bảng điều khiển" : "Phóng to chế độ máy chiếu hội trường"}
            >
              {isProjectorMode ? (
                <>
                  <Minimize2 className="h-4 w-4" />
                  <span>Thu nhỏ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4" />
                  <span>Toàn màn hình</span>
                </>
              )}
            </Button>
          </div>
        </DialogHeader>

        {/* Nội dung chính: Khung QR code */}
        <div className="flex flex-col items-center justify-center my-4 space-y-4">
          <div
            className={`p-5 rounded-lg border flex flex-col items-center justify-center transition-all shadow-xs ${
              isProjectorMode
                ? "bg-white border-slate-300"
                : "bg-white border-slate-200"
            }`}
          >
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR Code Bỏ Phiếu Kín"
                className={`transition-all duration-300 rounded-lg select-none ${
                  isProjectorMode ? "w-80 h-80 sm:w-96 sm:h-96" : "w-60 h-60"
                }`}
              />
            ) : (
              <div className="w-60 h-60 flex items-center justify-center bg-slate-50 rounded text-xs text-slate-400 animate-pulse">
                Đang tạo mã QR...
              </div>
            )}
            <div className="mt-3 flex items-center gap-2 text-slate-600 font-medium text-xs">
              <Smartphone className="h-4 w-4 text-[#21409A]" />
              <span>Quét bằng Camera hoặc Zalo</span>
            </div>
          </div>

          {/* Dòng hướng dẫn và URL */}
          <div
            className={`w-full text-center px-4 py-2.5 rounded-lg border text-xs ${
              isProjectorMode
                ? "bg-slate-800/80 border-slate-700 text-slate-200"
                : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <p className="text-xs leading-relaxed max-w-md mx-auto">
              Mở <strong>Camera điện thoại</strong> hoặc tính năng quét mã trong <strong>Zalo</strong> để vào thẳng hòm phiếu.
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <code
                className={`text-xs px-2.5 py-1 rounded max-w-xs sm:max-w-md truncate select-all font-mono border ${
                  isProjectorMode
                    ? "bg-slate-900 border-slate-700 text-blue-300"
                    : "bg-white border-slate-200 text-[#21409A]"
                }`}
              >
                {votingUrl}
              </code>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCopyLink}
                className="h-8 text-xs px-2.5 flex items-center gap-1.5 font-medium bg-white hover:bg-slate-100 text-slate-700 border-slate-300"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? "Đã chép" : "Sao chép"}</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.open(votingUrl, "_blank")}
                className="h-8 text-xs px-2.5 flex items-center gap-1.5 font-medium bg-white hover:bg-slate-100 text-[#21409A] border-slate-300"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Mở hòm phiếu</span>
              </Button>
            </div>
          </div>

          {/* Khối bảo mật danh tính & Chống mạo danh */}
          <div
            className={`w-full rounded-lg p-3.5 border text-xs ${
              isProjectorMode
                ? "bg-slate-800/80 border-slate-700 text-slate-200"
                : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <ul className="space-y-1 leading-relaxed">
              <li className="flex items-start gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Đăng nhập tài khoản cá nhân để bỏ phiếu, không bầu thay.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Chỉ hiển thị số phiếu tổng hợp, không lộ lựa chọn cá nhân.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Mỗi viên chức chỉ nộp phiếu 1 lần trong phiên họp.</span>
              </li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

