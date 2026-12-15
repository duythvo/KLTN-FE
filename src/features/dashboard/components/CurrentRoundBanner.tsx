import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { CalendarClock, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { DeadlineBadge } from "@/components/common/DeadlineBadge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { innovationApi } from "@/features/innovations/api";
import { apiClient } from "@/lib/axios";
import { canCreateInnovation } from "@/lib/roleUtils";
import { cn } from "@/lib/utils";

interface SchedulePhase {
  name: string; type?: string | null; level?: string | null;
  start?: string | null; end?: string | null;
  deadline: boolean; current: boolean; done: boolean; faculty: boolean;
}
interface RoundSchedule {
  roundId: string; roundName: string; departmentName?: string | null; facultySchedule: boolean;
  today: string; phases: SchedulePhase[];
  nextDeadline?: { label: string; date: string; daysLeft: number } | null;
  submissionOpen: boolean;
}

const myScheduleKey = ["my-schedule"] as const;

/** Hiện tối đa 2 đợt có hạn gần nhất; còn lại bấm "Xem thêm". */
const VISIBLE = 2;

const short = (d?: string | null) => (d ? format(parseISO(d), "dd/MM") : "?");

/** Trang chủ: đợt đang hoạt động, giai đoạn hiện tại, hạn gần nhất (theo lịch khoa của người dùng). */
export function CurrentRoundBanner() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const schedule = useQuery({
    queryKey: myScheduleKey,
    queryFn: async () => (await apiClient.get<{ result: RoundSchedule[] }>("/api/innovation-rounds/my-schedule")).data.result ?? [],
    staleTime: 60_000,
  });
  const creator = canCreateInnovation(user);
  const editable = useQuery({
    queryKey: ["innovations", "editable-submitted"],
    queryFn: async () => (await innovationApi.editableSubmitted()).data.result ?? [],
    enabled: creator,
  });
  const [showAll, setShowAll] = useState(false);
  const all = [...(schedule.data ?? [])].sort((a, b) =>
    (a.nextDeadline?.daysLeft ?? Number.MAX_SAFE_INTEGER) - (b.nextDeadline?.daysLeft ?? Number.MAX_SAFE_INTEGER));
  if (all.length === 0) return null;
  const rounds = showAll ? all : all.slice(0, VISIBLE);
  const editableCount = editable.data?.length ?? 0;

  return (
    <div className="space-y-3">
      {rounds.map((r) => (
        <section key={r.roundId} aria-label={`Lịch đợt ${r.roundName}`} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <CalendarClock className="h-5 w-5 shrink-0 text-[#21409A]" aria-hidden />
            <h2 className="text-base font-semibold text-slate-900">{r.roundName}</h2>
            {r.facultySchedule && r.departmentName && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Lịch riêng {r.departmentName}</span>
            )}
            {r.nextDeadline && <DeadlineBadge label={r.nextDeadline.label} date={r.nextDeadline.date} />}
            <div className="ml-auto flex flex-wrap gap-2">
              {creator && editableCount > 0 && (
                <Button size="sm" variant="outline" onClick={() => navigate("/innovations")}>Sửa bài đã nộp ({editableCount})</Button>
              )}
              {creator && r.submissionOpen && (
                <Button size="sm" className="bg-[#21409A] text-white hover:bg-[#21409A]/90" onClick={() => navigate("/innovations/create")}>Tạo sáng kiến</Button>
              )}
            </div>
          </div>

          <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
            {r.phases.map((p, i) => (
              <li key={`${p.name}-${i}`} aria-current={p.current ? "step" : undefined}
                className={cn("rounded-lg border px-3 py-2",
                  p.current ? "border-[#21409A] bg-blue-50" : p.done ? "border-slate-200 bg-slate-50" : "border-slate-200")}>
                <div className="flex items-center gap-1.5">
                  {p.done
                    ? <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Đã qua" />
                    : <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                        p.current ? "bg-[#21409A] text-white" : "bg-slate-200 text-slate-600")}>{i + 1}</span>}
                  <span className={cn("truncate text-sm", p.current ? "font-semibold text-slate-900" : p.done ? "text-slate-500" : "text-slate-700")}
                    title={p.name}>{p.name}</span>
                </div>
                <p className={cn("mt-1 text-sm tabular-nums", p.current ? "font-medium text-[#21409A]" : "text-slate-500")}>
                  {short(p.start)} – {short(p.end)}
                  {p.current && <span className="ml-1 text-xs font-normal">· đang diễn ra</span>}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {all.length > VISIBLE && (
        <Button variant="ghost" size="sm" className="text-[#21409A]" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
          {showAll ? "Thu gọn" : `Xem thêm ${all.length - VISIBLE} đợt đang hoạt động`}
        </Button>
      )}
    </div>
  );
}
