import { ClipboardCheck, ClipboardMinus, UsersRound } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
/** Các biểu tượng nhỏ của sáng kiến: có chấm điểm, số đồng tác giả, nộp trễ. */
export function InnovationIndicators({
  isScore,
  coAuthorCount = 0,
  lateSubmitted,
}: {
  isScore?: boolean;
  coAuthorCount?: number;
  lateSubmitted?: boolean;
}) {
  const indicators = [
    ...(coAuthorCount > 0
      ? [{ Icon: UsersRound, label: `Có ${coAuthorCount} đồng tác giả`, color: "text-[#21409A]" }]
      : []),
    {
      Icon: isScore ? ClipboardCheck : ClipboardMinus,
      label: isScore ? "Có chấm điểm" : "Không chấm điểm",
      color: isScore ? "text-emerald-700" : "text-slate-500",
    },
  ];
  return (
    <TooltipProvider>
      <span className="inline-flex shrink-0 items-center gap-2" data-innovation-indicators>
        {indicators.map(({ Icon, label, color }) => (
          <Tooltip key={label}>
            <TooltipTrigger asChild>
              <span
                tabIndex={0}
                role="img"
                aria-label={label}
                className={`inline-flex rounded-sm focus-visible:outline-2 focus-visible:outline-[#21409A] ${color}`}
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ))}
        {lateSubmitted && (
          <span className="rounded-full bg-amber-100 px-1.5 text-[11px] font-medium text-amber-800">Nộp trễ</span>
        )}
      </span>
    </TooltipProvider>
  );
}
