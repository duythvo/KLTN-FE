import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { InnovationRoundResponse } from "@/services/innovationRound.types";

/** Round filter of every list (UI_RULES §9): "Tất cả đợt" + the rounds; pair it with useRoundFilter. */
export function RoundFilterSelect({
  value,
  onChange,
  rounds,
  allValue = "ALL",
}: {
  value: string;
  onChange: (value: string) => void;
  rounds: InnovationRoundResponse[];
  allValue?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-full bg-white text-xs sm:w-48" aria-label="Đợt">
        <SelectValue placeholder="Đợt" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={allValue} className="text-xs">
          Tất cả đợt
        </SelectItem>
        {rounds.map((r) => (
          <SelectItem key={r.id} value={r.id} className="text-xs">
            {r.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
