import React, { useState, useEffect } from "react";
import QRCode from "qrcode";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  QrCode,
  Copy,
  ExternalLink,
  ShieldCheck,
  Smartphone,
  Maximize2,
  Minimize2,
  Check,
  Users,
  Lock,
} from "lucide-react";
import { toast } from "sonner";

interface VotingQrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  periodId?: string;
  departmentId?: string;
  periodName?: string;
  departmentName?: string;
  attendeeCount?: number;
}

export const VotingQrDialog: React.FC<VotingQrDialogProps> = ({
  open,
  onOpenChange,
  periodId,
  departmentId,
  periodName,
  departmentName,
  attendeeCount,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [isProjectorMode, setIsProjectorMode] = useState<boolean>(false);

  // Xây dựng link bỏ phiếu trực tiếp
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const params = new URLSearchParams();
  if (periodId) params.set("periodId", periodId);
  if (departmentId) params.set("deptId", departmentId);
  const queryString = params.toString();
  const votingUrl = `${origin}/evaluation/unit-voting${queryString ? `?${queryString}` : ""}`;

  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(votingUrl, {
      width: isProjectorMode ? 460 : 300,
      margin: 2,
      color: {
        dark: "#1e3a8a", // IUH Navy Blue
        light: "#ffffff",
      },
      errorCorrectionLevel: "H",
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => {
        console.error("Lỗi tạo mã QR:", err);
        // Fallback sang API QR nếu thư viện gặp lỗi
        setQrDataUrl(
          `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(
            votingUrl
          )}`
        );
      });
  }, [open, votingUrl, isProjectorMode]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(votingUrl);
    setCopied(true);
    toast.success("Đã sao chép liên kết phòng bỏ phiếu vào bộ nhớ tạm!");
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
            <div className="flex items-center gap-2">
              <div
                className={`p-2 rounded-xl flex items-center justify-center ${
                  isProjectorMode
                    ? "bg-blue-600/30 text-blue-400 border border-blue-500/40"
                    : "bg-blue-50 text-[#21409A]"
                }`}
              >
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <DialogTitle
                  className={`text-lg font-bold flex items-center gap-2 ${
                    isProjectorMode ? "text-white" : "text-slate-900"
                  }`}
                >
                  Mã QR Bỏ Phiếu Kín Cuộc Họp
                  <Badge
                    variant="outline"
                    className={
                      isProjectorMode
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[11px]"
                        : "bg-emerald-50 text-emerald-700 border-emerald-300 text-[11px]"
                    }
                  >
                    Trực tiếp tại phòng
                  </Badge>
                </DialogTitle>
                <DialogDescription
                  className={`text-xs mt-0.5 ${
                    isProjectorMode ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {departmentName || "Khoa / Đơn vị"} • {periodName || "Đợt thi đua năm học"}
                  {attendeeCount ? ` • ${attendeeCount} đại biểu tham dự` : ""}
                </DialogDescription>
              </div>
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
                  <Minimize2 className="h-3.5 w-3.5 text-blue-400" />
                  <span>Thu nhỏ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5 text-blue-600" />
                  <span>Chiếu màn hình lớn</span>
                </>
              )}
            </Button>
          </div>
        </DialogHeader>

        {/* Nội dung chính: Khung QR code */}
        <div className="flex flex-col items-center justify-center my-4 space-y-4">
          <div
            className={`p-5 rounded-2xl border flex flex-col items-center justify-center transition-all shadow-md ${
              isProjectorMode
                ? "bg-white border-blue-400 ring-8 ring-blue-500/20"
                : "bg-white border-slate-200 ring-4 ring-blue-50"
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
            <div className="mt-3 flex items-center gap-2 text-slate-600 font-semibold text-xs tracking-wide uppercase">
              <Smartphone className="h-4 w-4 text-[#21409A]" />
              <span>Quét bằng Camera hoặc Zalo</span>
            </div>
          </div>

          {/* Dòng hướng dẫn và URL */}
          <div
            className={`w-full text-center px-4 py-2.5 rounded-xl border text-xs ${
              isProjectorMode
                ? "bg-slate-800/80 border-slate-700 text-slate-200"
                : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <p className="font-semibold text-sm mb-1">
              Dành cho toàn thể Cán bộ / Giảng viên tham dự cuộc họp
            </p>
            <p className="text-[11.5px] opacity-90 leading-relaxed max-w-md mx-auto">
              Mở <strong>Camera điện thoại</strong> hoặc tính năng quét mã trong <strong>Zalo</strong> để vào thẳng hòm phiếu.
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <code
                className={`text-[11px] px-2.5 py-1 rounded max-w-xs sm:max-w-md truncate select-all font-mono border ${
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
                className="h-7 text-xs px-2.5 flex items-center gap-1 font-medium bg-white hover:bg-slate-100 text-slate-700 border-slate-300"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? "Đã chép" : "Sao chép link"}</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.open(votingUrl, "_blank")}
                className="h-7 text-xs px-2.5 flex items-center gap-1 font-medium bg-blue-50 hover:bg-blue-100 text-[#21409A] border-blue-200"
              >
                <ExternalLink className="h-3 w-3" />
                <span>Mở hòm phiếu</span>
              </Button>
            </div>
          </div>

          {/* Khối bảo mật danh tính & Chống mạo danh */}
          <div
            className={`w-full rounded-xl p-3.5 border text-xs space-y-2 ${
              isProjectorMode
                ? "bg-blue-950/40 border-blue-800/60 text-blue-200"
                : "bg-blue-50/70 border-blue-200/80 text-blue-950"
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-[12.5px] text-[#21409A]">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Cơ chế kiểm soát an toàn & Chống mạo danh</span>
            </div>
            <ul className="space-y-1.5 text-[11px] leading-relaxed pl-1">
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-blue-600">•</span>
                <span>
                  <strong>Định danh chính chủ:</strong> Cử tri bỏ phiếu qua tài khoản cá nhân đang đăng nhập. Hệ thống tự động xác thực mã viên chức, không thể chọn người khác để bầu thay.
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-blue-600">•</span>
                <span>
                  <strong>Bỏ phiếu kín 100%:</strong> Sự lựa chọn cụ thể của từng cá nhân được mã hóa bí mật, hệ thống chỉ hiển thị số phiếu tổng hợp (Đồng ý / Không đồng ý) trên màn hình.
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-blue-600">•</span>
                <span>
                  <strong>Chặn bầu trùng lặp:</strong> Mỗi viên chức chỉ được nộp phiếu 1 lần duy nhất trong phiên họp.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

