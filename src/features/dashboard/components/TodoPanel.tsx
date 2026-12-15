import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ListChecks } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeader } from "@/components/common/SectionHeader";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import { currentRoundOf } from "@/features/innovationRounds/hooks/useRoundFilter";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { phaseStatus } from "@/features/innovationRounds/roundDisplay";

export interface TodoItem {
  label: string;
  /** undefined = đang tải */
  count?: number;
  to: string;
}

const viDate = (iso: string) => new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
const daysLeft = (iso: string) => {
  const end = new Date(iso.slice(0, 10) + "T23:59:59");
  return Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86_400_000));
};

/** Đợt đang mở và giai đoạn đang diễn ra — "hạn" là ngày kết thúc giai đoạn đó. */
function RoundDeadline() {
  const { rounds = [] } = useInnovationRounds({ page: 0, size: 100 });
  const round = currentRoundOf(rounds);
  const detail = useQuery({
    queryKey: ["innovation-round", round?.id, "dashboard"],
    queryFn: async () => (await innovationRoundApi.getById(round!.id)).data.result,
    enabled: !!round,
  });
  if (!round) return <p className="text-sm text-slate-500">Không có đợt nào đang mở.</p>;
  const phase = detail.data?.innovationPhases?.find((p) => phaseStatus(p.startDate, p.endDate) === "ACTIVE");
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-700">
      <span className="font-semibold text-slate-900">{round.name}</span>
      {phase && <>
        <span className="text-slate-300">·</span>
        <span>{phase.name}</span>
        {phase.endDate && <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
          Hạn {viDate(phase.endDate)} · còn {daysLeft(phase.endDate)} ngày
        </span>}
      </>}
    </p>
  );
}

/**
 * Đầu mỗi tab dashboard: đợt đang mở + hạn của giai đoạn hiện tại, rồi những việc đang chờ người dùng
 * (mỗi việc một dòng, bấm để tới trang xử lý). Việc có số 0 thì ẩn.
 */
export function TodoPanel({ items }: { items: TodoItem[] }) {
  const pending = items.filter((i) => i.count === undefined || i.count > 0);
  return (
    <Card className="border-slate-200 shadow-xs">
      <CardContent className="space-y-3 p-4">
        <SectionHeader icon={ListChecks} title="Việc cần làm" />
        <RoundDeadline />
        {pending.length === 0 ? <p className="text-sm text-slate-500">Không có việc đang chờ.</p> : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {pending.map((item) => (
              <li key={item.label}>
                <Link to={item.to} className="flex items-center gap-3 px-3 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-50">
                  <span className="flex-1">{item.label}</span>
                  <span className="min-w-8 rounded-full bg-amber-50 px-2 py-0.5 text-center text-xs font-semibold tabular-nums text-amber-700">
                    {item.count ?? "…"}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
