import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { INNOVATION_STATUS_CONFIG } from "../status";
import type { InnovationStatus } from "@/services/innovation.types";

interface InnovationStatusBadgeProps {
  status: InnovationStatus | string;
  className?: string;
}

/** Badge trạng thái sáng kiến. */
export function InnovationStatusBadge({ status, className }: InnovationStatusBadgeProps) {
  const config = INNOVATION_STATUS_CONFIG[status as InnovationStatus] ?? {
    label: status,
    className: "bg-slate-100 text-slate-500",
  };

  return (
    <Badge variant="secondary" className={cn("text-xs font-medium border-0", config.className, className)}>
      {config.label}
    </Badge>
  );
}
