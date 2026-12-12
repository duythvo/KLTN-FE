import { useState } from "react";
import { CalendarClock, Loader2, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { getErrorMessage } from "@/lib/utils";
import {
  departmentScheduleApi, FACULTY_STAGE_LABEL, useDepartmentScheduleAction, useDepartmentSchedules,
  type DepartmentSchedule, type DepartmentScheduleRequest,
} from "@/features/innovationRounds/departmentSchedule";

const fmt = (d?: string | null) => (d ? d.split("-").reverse().join("/") : "—");
const range = (a?: string | null, b?: string | null) => `${fmt(a)} – ${fmt(b)}`;

type Editing = { row: DepartmentSchedule; mode: "set" | "extend" } | null;

/**
 * Lịch Nộp / Chấm của từng khoa trong đợt. QLKH thấy mọi khoa, quản trị khoa thấy khoa mình.
 * Khoa tự chuyển giai đoạn, gia hạn (nộp trễ khi đang chấm thì bài tự vào hội đồng khoa đang mở) và kết thúc chấm để chuyển bài đạt lên Trường.
 */
export function DepartmentSchedulesCard({ roundId, active }: { roundId?: string; active: boolean }) {
  const { data = [], isLoading } = useDepartmentSchedules(roundId);
  const [editing, setEditing] = useState<Editing>(null);
  const [confirm, confirmDialog] = useConfirmDialog();
  const run = useDepartmentScheduleAction(async (job: () => Promise<unknown>) => job());

  if (!roundId) return null;
  const act = (job: () => Promise<unknown>, ok: string) =>
    run.mutate(job, { onSuccess: () => toast.success(ok), onError: (e) => toast.error(getErrorMessage(e, "Không thực hiện được")) });

  const advance = async (r: DepartmentSchedule) => {
    if (!(await confirm({ title: `Chuyển ${r.departmentName} sang Chấm điểm?`, description: "Đóng nộp từ hôm nay, các hội đồng khoa bắt đầu chấm.", confirmText: "Chuyển" }))) return;
    act(() => departmentScheduleApi.advance(roundId, r.departmentId), "Đã chuyển sang Chấm điểm");
  };
  const finish = async (r: DepartmentSchedule) => {
    if (!(await confirm({ title: `Kết thúc Chấm của ${r.departmentName}?`,
      description: "Chốt kết quả theo phiếu đã có (thiếu phiếu là không đạt), bài đạt chuyển lên cấp Trường.", confirmText: "Kết thúc" }))) return;
    run.mutate(() => departmentScheduleApi.finish(roundId, r.departmentId), {
      onSuccess: (res) => toast.success(`Đã chốt ${(res as { data: { result: { settled: number } } }).data.result.settled} sáng kiến`),
      onError: (e) => toast.error(getErrorMessage(e, "Không kết thúc được")),
    });
  };
  const reset = (r: DepartmentSchedule) => act(() => departmentScheduleApi.reset(roundId, r.departmentId), "Khoa theo lịch đợt");

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <header className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
        <CalendarClock className="h-4 w-4 text-[#21409A]" aria-hidden />
        <h2 className="text-sm font-semibold text-slate-900">Lịch khoa</h2>
        {data[0]?.frameStart && <span className="text-xs text-slate-500">Khung đợt {range(data[0].frameStart, data[0].frameEnd)}</span>}
      </header>
      {isLoading ? (
        <div className="flex justify-center p-6"><Loader2 className="h-5 w-5 animate-spin text-slate-400" /></div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
              <TableHead className="text-sm font-semibold text-slate-700">Khoa</TableHead>
              <TableHead className="text-sm font-semibold text-slate-700">Nộp</TableHead>
              <TableHead className="text-sm font-semibold text-slate-700">Chấm</TableHead>
              <TableHead className="text-sm font-semibold text-slate-700">Trạng thái</TableHead>
              {active && <TableHead className="w-12" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((r) => {
              const stage = FACULTY_STAGE_LABEL[r.stage];
              const scoring = r.stage === "SCORING" || r.stage === "SUBMISSION_AND_SCORING";
              return (
                <TableRow key={r.departmentId}>
                  <TableCell className="text-sm font-medium text-slate-900">
                    {r.departmentName}
                    {!r.custom && <span className="ml-2 text-xs font-normal text-slate-400">theo đợt</span>}
                  </TableCell>
                  <TableCell className="text-sm tabular-nums text-slate-600">{range(r.submissionStart, r.submissionEnd)}</TableCell>
                  <TableCell className="text-sm tabular-nums text-slate-600">{range(r.scoringStart, r.scoringEnd)}</TableCell>
                  <TableCell><Badge variant="outline" className={stage.className}>{stage.label}</Badge></TableCell>
                  {active && (
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="icon" variant="ghost" className="h-8 w-8" disabled={run.isPending} aria-label={`Thao tác lịch ${r.departmentName}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuItem onSelect={() => setEditing({ row: r, mode: "set" })}>Đặt lịch</DropdownMenuItem>
                          {(r.stage === "SUBMISSION" || r.stage === "NOT_STARTED") && (
                            <DropdownMenuItem onSelect={() => advance(r)}>Chuyển sang Chấm</DropdownMenuItem>
                          )}
                          {r.stage !== "FINISHED" && <DropdownMenuItem onSelect={() => setEditing({ row: r, mode: "extend" })}>Gia hạn</DropdownMenuItem>}
                          {scoring && <DropdownMenuItem onSelect={() => finish(r)}>Kết thúc Chấm</DropdownMenuItem>}
                          {r.custom && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => reset(r)}>Theo lịch đợt</DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {editing && (
        <ScheduleDialog roundId={roundId} editing={editing} onClose={() => setEditing(null)} />
      )}
      {confirmDialog}
    </section>
  );
}

function ScheduleDialog({ roundId, editing, onClose }: { roundId: string; editing: NonNullable<Editing>; onClose: () => void }) {
  const { row, mode } = editing;
  const [v, setV] = useState<DepartmentScheduleRequest>({
    submissionStart: row.submissionStart ?? "", submissionEnd: row.submissionEnd ?? "",
    scoringStart: row.scoringStart ?? "", scoringEnd: row.scoringEnd ?? "",
  });
  const save = useDepartmentScheduleAction(async () =>
    mode === "set"
      ? departmentScheduleApi.save(roundId, row.departmentId, v)
      : departmentScheduleApi.extend(roundId, row.departmentId, {
          submissionEnd: v.submissionEnd !== row.submissionEnd ? v.submissionEnd : undefined,
          scoringEnd: v.scoringEnd !== row.scoringEnd ? v.scoringEnd : undefined,
        }));
  const field = (key: keyof DepartmentScheduleRequest, label: string, locked = false) => (
    <div className="space-y-1.5">
      <Label htmlFor={`ds-${key}`}>{label}</Label>
      <Input id={`ds-${key}`} type="date" value={v[key]} disabled={locked}
        min={row.frameStart ?? undefined} max={row.frameEnd ?? undefined}
        onChange={(e) => setV((p) => ({ ...p, [key]: e.target.value }))} />
    </div>
  );
  const extend = mode === "extend";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-[#21409A]">{extend ? "Gia hạn" : "Đặt lịch"} · {row.departmentName}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          {field("submissionStart", "Mở nộp", extend)}
          {field("submissionEnd", "Hạn nộp")}
          {field("scoringStart", "Bắt đầu chấm", extend)}
          {field("scoringEnd", "Hạn chấm")}
        </div>
        {row.frameStart && <p className="text-xs text-slate-500">Trong khung đợt {range(row.frameStart, row.frameEnd)}. Cần dài hơn: đề nghị Phòng QLKH gia hạn đợt.</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          <Button className="bg-[#21409A] text-white hover:bg-[#21409A]/90" disabled={save.isPending || Object.values(v).some((x) => !x)}
            onClick={() => save.mutate(undefined, {
              onSuccess: () => { toast.success(extend ? "Đã gia hạn" : "Đã lưu lịch khoa"); onClose(); },
              onError: (e) => toast.error(getErrorMessage(e, "Không lưu được")),
            })}>
            {save.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
