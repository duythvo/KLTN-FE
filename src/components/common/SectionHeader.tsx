import type { ComponentType, ReactNode } from "react";
import { HelpHint } from "./HelpHint";

/**
 * Header of a section inside a card or form step (UI_RULES §8): brand icon + text-base semibold title,
 * optional actions on the right, divider underneath. Use it instead of ad-hoc uppercase/coloured labels.
 */
export function SectionHeader({
  icon: Icon,
  title,
  actions,
  help,
}: {
  icon: ComponentType<{ className?: string }>;
  title: ReactNode;
  actions?: ReactNode;
  help?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
      <h3 className="flex items-center gap-2 text-base font-semibold text-primary">
        <Icon className="h-5 w-5 shrink-0 text-[#21409A]" aria-hidden />
        {title}
        {help && <HelpHint>{help}</HelpHint>}
      </h3>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
