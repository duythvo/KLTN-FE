import type { InnovationStatus } from "@/services/innovation.types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface StatusConfig {
  label: string;
  className: string;
}

const STATUS_CONFIG: Record<InnovationStatus, StatusConfig> = {
  DRAFT: {
    label: "Nháp",
    className: "bg-gray-100 text-gray-600 hover:bg-gray-100",
  },
  SUBMITTED: {
    label: "Đã nộp",
    className: "bg-blue-50 text-blue-700 hover:bg-blue-50",
  },
  PENDING_KHOA_REVIEW: {
    label: "Chờ HĐ Khoa",
    className: "bg-amber-50 text-amber-700 hover:bg-amber-50",
  },
  KHOA_REVIEWED: {
    label: "HĐ Khoa đã xem",
    className: "bg-sky-50 text-sky-700 hover:bg-sky-50",
  },
  KHOA_APPROVED: {
    label: "HĐ Khoa duyệt",
    className: "bg-emerald-50 text-emerald-700 hover:bg-emerald-50",
  },
  KHOA_REJECTED: {
    label: "HĐ Khoa từ chối",
    className: "bg-red-50 text-red-600 hover:bg-red-50",
  },
  PENDING_TRUONG_REVIEW: {
    label: "Chờ HĐ Trường",
    className: "bg-purple-50 text-purple-700 hover:bg-purple-50",
  },
  TRUONG_REVIEWED: {
    label: "HĐ Trường đã xem",
    className: "bg-violet-50 text-violet-700 hover:bg-violet-50",
  },
  TRUONG_APPROVED: {
    label: "HĐ Trường duyệt",
    className: "bg-teal-50 text-teal-700 hover:bg-teal-50",
  },
  TRUONG_REJECTED: {
    label: "HĐ Trường từ chối",
    className: "bg-rose-50 text-rose-600 hover:bg-rose-50",
  },
  FINAL_APPROVED: {
    label: "Phê duyệt cuối",
    className: "bg-[#21409A]/10 text-[#21409A] font-semibold hover:bg-[#21409A]/10",
  },
};

interface InnovationStatusBadgeProps {
  status: InnovationStatus | string;
  className?: string;
}

export function InnovationStatusBadge({ status, className }: InnovationStatusBadgeProps) {
  const config = STATUS_CONFIG[status as InnovationStatus] ?? {
    label: status,
    className: "bg-gray-100 text-gray-500",
  };

  return (
    <Badge
      variant="secondary"
      className={cn("text-xs font-medium border-0", config.className, className)}
    >
      {config.label}
    </Badge>
  );
}
