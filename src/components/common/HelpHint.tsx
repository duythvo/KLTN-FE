import type { ReactNode } from "react";
import { CircleHelp } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * "?" next to a title / column header (UI_RULES §11): guidance that is not needed on every visit lives here instead
 * of a paragraph on the page. Opens on click, so it also works on touch screens.
 */
export function HelpHint({ children, label = "Hướng dẫn" }: { children: ReactNode; label?: string }) {
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className="inline-flex shrink-0 rounded-full text-slate-400 transition-colors hover:text-[#21409A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21409A]/40"
      >
        <CircleHelp className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent className="max-w-xs font-normal" onClick={(e) => e.stopPropagation()}>
        {children}
      </PopoverContent>
    </Popover>
  );
}
