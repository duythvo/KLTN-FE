import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ALL_STAGE, stagesOf, type ListScope } from "../listStages";

/**
 * Stage filter of the faculty/school innovation lists ("Tất cả" by default), with each stage's count.
 * The chosen stage is sent to the API; nothing is filtered in the browser.
 */
export function InnovationStageSelect({
  scope,
  value,
  counts,
  onChange,
}: {
  scope: ListScope;
  value: string;
  counts?: Record<string, number>;
  onChange: (stage: string) => void;
}) {
  const stages = stagesOf(scope);
  const total = counts ? stages.reduce((sum, s) => sum + (counts[s.key] ?? 0), 0) : undefined;
  const label = (text: string, n?: number) => `${text}${n === undefined ? "" : ` (${n})`}`;
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-full bg-white text-xs sm:w-52" aria-label="Giai đoạn">
        <SelectValue placeholder="Giai đoạn" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_STAGE} className="text-xs">
          {label("Tất cả giai đoạn", total)}
        </SelectItem>
        {stages.map((stage) => (
          <SelectItem key={stage.key} value={stage.key} className="text-xs">
            {label(stage.label, counts?.[stage.key])}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
