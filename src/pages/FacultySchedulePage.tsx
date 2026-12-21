import { useMemo, useState } from "react";
import { HelpHint } from "@/components/common/HelpHint";
import { pageHeading } from "@/constants/navigation";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import {
  departmentScheduleApi,
  FACULTY_STAGE_LABEL,
  useDepartmentScheduleAction,
  useDepartmentSchedules,
  type DepartmentSchedule,
  type DepartmentScheduleRequest,
} from "@/features/innovationRounds/departmentSchedule";
import { phaseStatus } from "@/features/innovationRounds/roundDisplay";
import { getErrorMessage } from "@/lib/utils";
import { DeadlineBadge } from "@/components/common/DeadlineBadge";
import { ExtensionRequestDialog } from "@/features/facultySchedule/ExtensionRequestDialog";

const fmt = (d?: string | null) => (d ? format(new Date(d), "dd/MM/yyyy") : "Chưa chọn ngày");
const STATUS_LABEL = { COMPLETED: "Hoàn thành", ACTIVE: "Đang diễn ra", UPCOMING: "Sắp tới" } as const;

/** Hai giai đoạn con của khoa trong đợt; khung ngày do Trường giao (đầu Nộp → hết Chấm cấp Khoa của đợt). */
const PHASES = [
  {
    key: "submission",
    name: "Nộp hồ sơ cấp Khoa",
    type: "Nộp hồ sơ",
    start: "submissionStart",
    end: "submissionEnd",
    hint: "Giảng viên của khoa nộp sáng kiến trong khoảng này.",
  },
  {
    key: "scoring",
    name: "Chấm điểm cấp Khoa",
    type: "Chấm điểm",
    start: "scoringStart",
    end: "scoringEnd",
    hint: "Hội đồng khoa chấm. Hết hạn hoặc bấm Kết thúc Chấm thì bài đạt chuyển lên Hội đồng Trường.",
  },
] as const;

function validate(v: DepartmentScheduleRequest, row: DepartmentSchedule): string[] {
  const errors: string[] = [];
  if (Object.values(v).some((x) => !x)) errors.push("Chọn đủ ngày bắt đầu và kết thúc của cả hai giai đoạn.");
  if (v.submissionStart && v.submissionEnd && v.submissionStart > v.submissionEnd)
    errors.push("Nộp hồ sơ: ngày bắt đầu sau ngày kết thúc.");
  if (v.scoringStart && v.scoringEnd && v.scoringStart > v.scoringEnd)
    errors.push("Chấm điểm: ngày bắt đầu sau ngày kết thúc.");
  if (v.scoringStart && v.submissionStart && v.scoringStart < v.submissionStart)
    errors.push("Chấm điểm phải bắt đầu sau khi mở nộp.");
  if (v.submissionEnd && v.scoringEnd && v.submissionEnd > v.scoringEnd)
    errors.push("Hạn nộp không được sau hạn chấm.");
  if (row.frameStart && row.frameEnd && Object.values(v).some((x) => x && (x < row.frameStart! || x > row.frameEnd!)))
    errors.push(`Mọi ngày phải nằm trong khung Trường giao (${fmt(row.frameStart)} – ${fmt(row.frameEnd)}).`);
  return errors;
}

/** Trang lịch của khoa trong các đợt đang hoạt động. */
export default function FacultySchedulePage() {
  const { rounds } = useInnovationRounds({ status: "ACTIVE", size: 50 });
  const [roundId, setRoundId] = useState<string>();
  const currentRound = roundId ?? rounds[0]?.id;
  const { data: rows = [], isLoading } = useDepartmentSchedules(currentRound);
  const [deptId, setDeptId] = useState<string>();
  const row = rows.find((r) => r.departmentId === deptId) ?? rows[0];

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      <PageHeader {...pageHeading("facultySchedule")} />

      {rounds.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Chưa có đợt sáng kiến đang hoạt động.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-3">
            <Select
              value={currentRound}
              onValueChange={(v) => {
                setRoundId(v);
                setDeptId(undefined);
              }}
            >
              <SelectTrigger className="w-full max-w-sm bg-white" aria-label="Đợt sáng kiến">
                <SelectValue placeholder="Chọn đợt" />
              </SelectTrigger>
              <SelectContent>
                {rounds.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {rows.length > 1 && (
              <Select value={row?.departmentId} onValueChange={setDeptId}>
                <SelectTrigger className="w-full max-w-sm bg-white" aria-label="Khoa">
                  <SelectValue placeholder="Chọn khoa" />
                </SelectTrigger>
                <SelectContent>
                  {rows.map((r) => (
                    <SelectItem key={r.departmentId} value={r.departmentId}>
                      {r.departmentName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {isLoading ? (
            <div className="flex justify-center p-10">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-label="Đang tải" />
            </div>
          ) : row && currentRound ? (
            <FacultyPhaseEditor
              key={`${currentRound}:${row.departmentId}:${row.submissionStart}:${row.scoringEnd}`}
              roundId={currentRound}
              row={row}
            />
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              Tài khoản chưa thuộc khoa nào.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function FacultyPhaseEditor({ roundId, row }: { roundId: string; row: DepartmentSchedule }) {
  const initial = useMemo<DepartmentScheduleRequest>(
    () => ({
      submissionStart: row.submissionStart ?? "",
      submissionEnd: row.submissionEnd ?? "",
      scoringStart: row.scoringStart ?? "",
      scoringEnd: row.scoringEnd ?? "",
    }),
    [row],
  );
  const [v, setV] = useState(initial);
  const [selected, setSelected] = useState(row.stage === "SCORING" || row.stage === "SUBMISSION_AND_SCORING" ? 1 : 0);
  const [confirm, confirmDialog] = useConfirmDialog();
  const [extendOpen, setExtendOpen] = useState(false);
  const run = useDepartmentScheduleAction(async (job: () => Promise<unknown>) => job());

  const errors = validate(v, row);
  // đợt đổi khung sau khi khoa đã đặt lịch riêng: lịch đang lưu có thể nằm ngoài khung mới
  const outsideFrame =
    row.custom &&
    !!row.frameStart &&
    !!row.frameEnd &&
    [row.submissionStart, row.submissionEnd, row.scoringStart, row.scoringEnd].some(
      (d) => d && (d < row.frameStart! || d > row.frameEnd!),
    );
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  const stage = FACULTY_STAGE_LABEL[row.stage];
  const scoring = row.stage === "SCORING" || row.stage === "SUBMISSION_AND_SCORING";
  const phase = PHASES[selected];

  const act = (job: () => Promise<unknown>, ok: string | ((res: unknown) => string)) =>
    run.mutate(job, {
      onSuccess: (res) => toast.success(typeof ok === "string" ? ok : ok(res)),
      onError: (e) => toast.error(getErrorMessage(e, "Không thực hiện được")),
    });
  const save = () => act(() => departmentScheduleApi.save(roundId, row.departmentId, v), "Đã lưu giai đoạn khoa");
  const advance = async () => {
    if (
      await confirm({
        title: "Chuyển sang Chấm điểm ngay?",
        description: "Đóng nộp từ hôm nay, hội đồng khoa bắt đầu chấm.",
        confirmText: "Chuyển",
      })
    )
      act(() => departmentScheduleApi.advance(roundId, row.departmentId), "Đã chuyển sang Chấm điểm");
  };
  const finish = async () => {
    if (
      await confirm({
        title: "Kết thúc Chấm của khoa?",
        description: "Chốt kết quả theo phiếu đã có (thiếu phiếu là không đạt), bài đạt chuyển lên cấp Trường.",
        confirmText: "Kết thúc",
      })
    )
      act(
        () => departmentScheduleApi.finish(roundId, row.departmentId),
        (res) => `Đã chốt ${(res as { data: { result: { settled: number } } }).data.result.settled} sáng kiến`,
      );
  };
  const reset = async () => {
    if (
      await confirm({
        title: "Dùng lịch chung của đợt?",
        description: "Bỏ lịch riêng của khoa, khoa theo giai đoạn Trường đặt.",
        confirmText: "Dùng lịch đợt",
      })
    )
      act(() => departmentScheduleApi.reset(roundId, row.departmentId), "Khoa theo lịch đợt");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
        <span className="font-semibold text-slate-900">{row.departmentName}</span>
        <Badge variant="outline" className={stage.className}>
          {stage.label}
        </Badge>
        <span className="text-slate-600">{row.custom ? "Lịch riêng của khoa" : "Đang theo lịch đợt"}</span>
        {row.frameStart && row.frameEnd && (
          <DeadlineBadge label="Khung Trường giao" date={row.frameStart} end={row.frameEnd} />
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {(row.stage === "SUBMISSION" || row.stage === "NOT_STARTED") && (
            <Button size="sm" variant="soft" disabled={run.isPending} onClick={advance}>
              Chuyển sang Chấm
            </Button>
          )}
          {scoring && (
            <Button size="sm" variant="dangerSoft" disabled={run.isPending} onClick={finish}>
              Kết thúc Chấm
            </Button>
          )}
          {row.custom && (
            <Button size="sm" variant="ghost" disabled={run.isPending} onClick={reset}>
              Dùng lịch đợt
            </Button>
          )}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(240px,1fr)_minmax(0,2fr)]">
        <section
          aria-labelledby="fphase-list"
          className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 id="fphase-list" className="text-lg font-semibold text-[#21409A]">
              Danh sách giai đoạn
            </h3>
            <span className="shrink-0 text-sm text-slate-600">{PHASES.length} giai đoạn</span>
          </div>
          <ol className="space-y-3">
            {PHASES.map((p, i) => {
              const status = phaseStatus(v[p.start] || undefined, v[p.end] || undefined);
              return (
                <li key={p.key}>
                  <button
                    type="button"
                    aria-current={selected === i ? "step" : undefined}
                    onClick={() => setSelected(i)}
                    className={`w-full rounded-md border p-4 text-left focus-visible:outline-2 focus-visible:outline-[#21409A] ${selected === i ? "border-[#21409A] bg-blue-50" : "border-slate-200"}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">Giai đoạn {i + 1}</span>
                      <span className="text-sm text-[#21409A]">{STATUS_LABEL[status]}</span>
                    </div>
                    <p className="mt-1 text-base text-slate-700">{p.name}</p>
                    {v[p.start] && v[p.end] ? (
                      <DeadlineBadge
                        compact
                        className="mt-2"
                        date={v[p.start]}
                        end={v[p.end]}
                        showDays={status !== "COMPLETED"}
                      />
                    ) : (
                      <p className="mt-2 text-[13px] text-slate-600">
                        {fmt(v[p.start])} đến {fmt(v[p.end])}
                      </p>
                    )}
                  </button>
                </li>
              );
            })}
            <li className="rounded-md border border-dashed border-slate-200 p-4 text-sm text-slate-500">
              Sau đó: Chấm điểm cấp Trường (Trường đặt)
            </li>
          </ol>
        </section>

        <section
          aria-labelledby="fphase-detail"
          className="min-w-0 space-y-6 rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
        >
          <h3 id="fphase-detail" className="flex items-center gap-2 text-xl font-semibold text-primary">
            Giai đoạn #{selected + 1} · {phase.name}
            <HelpHint>
              {phase.hint} Cần dài hơn khung Trường giao thì đề nghị Phòng QLKH gia hạn giai đoạn Chấm cấp Khoa của đợt.
            </HelpHint>
          </h3>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fphase-start" className="text-sm">
                Thời gian bắt đầu <span className="text-red-600">*</span>
              </Label>
              <Input
                id="fphase-start"
                type="date"
                required
                value={v[phase.start]}
                min={(selected === 1 ? v.submissionStart : row.frameStart) || undefined}
                max={v[phase.end] || row.frameEnd || undefined}
                onChange={(e) => setV((p) => ({ ...p, [phase.start]: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fphase-end" className="text-sm">
                Thời gian kết thúc <span className="text-red-600">*</span>
              </Label>
              <Input
                id="fphase-end"
                type="date"
                required
                value={v[phase.end]}
                min={v[phase.start] || row.frameStart || undefined}
                max={(selected === 0 ? v.scoringEnd : row.frameEnd) || undefined}
                onChange={(e) => setV((p) => ({ ...p, [phase.end]: e.target.value }))}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 px-3 py-2">
            <p className="text-[13px] text-slate-600">Cần dài hơn khung Trường giao?</p>
            <Button type="button" size="sm" variant="soft" onClick={() => setExtendOpen(true)}>
              Đề nghị gia hạn
            </Button>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-5">
            <Button variant="outline" disabled={!dirty || run.isPending} onClick={() => setV(initial)}>
              Hoàn tác
            </Button>
            <Button
              className="bg-[#21409A] text-white hover:bg-[#21409A]/90"
              disabled={!dirty || errors.length > 0 || run.isPending}
              onClick={save}
            >
              {run.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Lưu giai đoạn khoa
            </Button>
          </div>
        </section>
      </div>

      {outsideFrame && !dirty && (
        <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Lịch khoa đang nằm ngoài khung Trường giao mới ({fmt(row.frameStart)} – {fmt(row.frameEnd)}). Chỉnh lại ngày
          rồi lưu, hoặc bấm Dùng lịch đợt.
        </div>
      )}
      <ExtensionRequestDialog
        roundId={roundId}
        departmentId={row.departmentId}
        frameEnd={row.frameEnd}
        open={extendOpen}
        onOpenChange={setExtendOpen}
      />
      {dirty && errors.length > 0 && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <ul className="list-disc space-y-1 pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {confirmDialog}
    </div>
  );
}
