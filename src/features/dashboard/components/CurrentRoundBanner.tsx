import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { CalendarClock } from "lucide-react";
import { PhaseStepper } from "@/components/common/PhaseStepper";
import { useNavigate } from "react-router-dom";
import { DeadlineBadge } from "@/components/common/DeadlineBadge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { innovationApi } from "@/features/innovations/api";
import { apiClient } from "@/lib/axios";
import { canCreateInnovation, hasRole, ROLES } from "@/lib/roleUtils";

interface SchedulePhase {
  name: string;
  type?: string | null;
  level?: string | null;
  start?: string | null;
  end?: string | null;
  deadline: boolean;
  current: boolean;
  done: boolean;
  faculty: boolean;
}
interface RoundSchedule {
  roundId: string;
  roundName: string;
  departmentName?: string | null;
  facultySchedule: boolean;
  today: string;
  phases: SchedulePhase[];
  nextDeadline?: { label: string; date: string; daysLeft: number } | null;
  submissionOpen: boolean;
}

const myScheduleKey = ["my-schedule"] as const;

/** Hiện tối đa 2 đợt có hạn gần nhất; còn lại bấm "Xem thêm". */
const VISIBLE = 2;

const short = (d?: string | null) => (d ? format(parseISO(d), "dd/MM") : "?");

type Viewer = "school" | "faculty" | "lecturer";

/** Một dòng: lúc này vai trò của người xem cần làm gì (theo giai đoạn đang diễn ra). */
function roleHint(phase: SchedulePhase | undefined, viewer: Viewer, until: string): string | null {
  if (!phase) return null;
  const scoring = phase.type === "SCORING",
    school = phase.level === "TRUONG";
  if (phase.type === "SUBMISSION")
    return viewer === "school"
      ? `Các khoa đang nhận hồ sơ đến ${until}.`
      : viewer === "faculty"
        ? `Khoa đang nhận hồ sơ đến ${until} — lập hội đồng khoa trước khi sang Chấm.`
        : `Bạn nộp hoặc sửa hồ sơ được đến ${until}.`;
  if (scoring && !school)
    return viewer === "school"
      ? `Các khoa đang chấm đến ${until}.`
      : viewer === "faculty"
        ? `Theo dõi tiến độ chấm, xử lý phiếu lệch và ký Mẫu 2 bài đã duyệt (hạn ${until}).`
        : `Hồ sơ đang được Hội đồng Khoa xét đến ${until}.`;
  if (scoring && school)
    return viewer === "school"
      ? `Hội đồng Trường đang chấm đến ${until}.`
      : viewer === "faculty"
        ? `Bài Khoa duyệt đang được Hội đồng Trường xét đến ${until}.`
        : `Hồ sơ đạt cấp Khoa đang được Hội đồng Trường xét đến ${until}.`;
  if (phase.type === "ANNOUNCEMENT")
    return viewer === "school"
      ? "Chọn sáng kiến và ban hành quyết định công nhận."
      : "Đang chờ quyết định công nhận của Trường.";
  return null;
}

/** Trang chủ: đợt đang hoạt động, giai đoạn hiện tại, hạn gần nhất (theo lịch khoa của người dùng). */
export function CurrentRoundBanner() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const schedule = useQuery({
    queryKey: myScheduleKey,
    queryFn: async () =>
      (await apiClient.get<{ result: RoundSchedule[] }>("/api/innovation-rounds/my-schedule")).data.result ?? [],
    staleTime: 60_000,
  });
  const creator = canCreateInnovation(user);
  const viewer: Viewer = hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT)
    ? "school"
    : hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA)
      ? "faculty"
      : "lecturer";
  const editable = useQuery({
    queryKey: ["innovations", "editable-submitted"],
    queryFn: async () => (await innovationApi.editableSubmitted()).data.result ?? [],
    enabled: creator,
  });
  const [showAll, setShowAll] = useState(false);
  const all = [...(schedule.data ?? [])].sort(
    (a, b) =>
      (a.nextDeadline?.daysLeft ?? Number.MAX_SAFE_INTEGER) - (b.nextDeadline?.daysLeft ?? Number.MAX_SAFE_INTEGER),
  );
  if (all.length === 0) return null;
  const rounds = showAll ? all : all.slice(0, VISIBLE);
  const editableCount = editable.data?.length ?? 0;

  return (
    <div className="space-y-3">
      {rounds.map((r) => (
        <section
          key={r.roundId}
          aria-label={`Lịch đợt ${r.roundName}`}
          className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <CalendarClock className="h-5 w-5 shrink-0 text-[#21409A]" aria-hidden />
            <h2 className="text-base font-semibold text-slate-900">{r.roundName}</h2>
            {r.facultySchedule && r.departmentName && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                Lịch riêng {r.departmentName}
              </span>
            )}
            {r.nextDeadline && <DeadlineBadge label={r.nextDeadline.label} date={r.nextDeadline.date} />}
            <div className="ml-auto flex flex-wrap gap-2">
              {creator && editableCount > 0 && (
                <Button size="sm" variant="soft" onClick={() => navigate("/innovations")}>
                  Sửa bài đã nộp ({editableCount})
                </Button>
              )}
              {creator && r.submissionOpen && (
                <Button
                  size="sm"
                  className="bg-[#21409A] text-white hover:bg-[#21409A]/90"
                  onClick={() => navigate("/innovations/create")}
                >
                  Tạo sáng kiến
                </Button>
              )}
            </div>
          </div>

          <PhaseStepper
            className="mt-5"
            steps={r.phases.map((p) => ({
              label: p.name,
              sub: `${short(p.start)} – ${short(p.end)}`,
              state: p.done ? "done" : p.current ? "current" : "upcoming",
            }))}
          />
          {(() => {
            const now = r.phases.find((p) => p.current);
            const hint = roleHint(now, viewer, short(now?.end));
            return hint && <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-700">{hint}</p>;
          })()}
        </section>
      ))}
      {all.length > VISIBLE && (
        <Button
          variant="ghost"
          size="sm"
          className="text-[#21409A]"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
        >
          {showAll ? "Thu gọn" : `Xem thêm ${all.length - VISIBLE} đợt đang hoạt động`}
        </Button>
      )}
    </div>
  );
}
