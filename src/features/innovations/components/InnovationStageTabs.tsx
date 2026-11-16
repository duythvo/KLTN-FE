import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { stagesOf, type ListScope } from "../listStages";

/** One tab per list stage, with its count; each innovation of the page is in exactly one tab. */
export function InnovationStageTabs({ scope, value, counts, onChange }: {
  scope: ListScope; value: string; counts?: Record<string, number>; onChange: (stage: string) => void;
}) {
  return (
    <Tabs value={value} onValueChange={onChange}>
      <TabsList className="h-auto flex-wrap justify-start">
        {stagesOf(scope).map(stage => (
          <TabsTrigger key={stage.key} value={stage.key} className="gap-1.5">
            {stage.label}
            <span className="rounded-full bg-slate-200/70 px-1.5 text-xs font-medium tabular-nums text-slate-700">
              {counts?.[stage.key] ?? "–"}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
