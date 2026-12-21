import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";
import type {
  InnovationPhaseResponse,
  InnovationRoundCreationRequest,
  InnovationRoundCreationResponse,
} from "@/services/innovationRound.types";
import { useInnovationRoundDetail, useUpdateInnovationRound } from "../hooks/useInnovationRounds";

const day = (value?: string) => (value ? format(new Date(value), "yyyy-MM-dd") : "");

const shiftDay = (d: string, days: number) => {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() + days);
  return x.toISOString().slice(0, 10);
};

/** late / oldLate: ngày "Nộp trễ đến" (chỉ giai đoạn Nộp có bật nộp trễ). */
interface PhaseDates {
  start: string;
  end: string;
  oldStart: string;
  oldEnd: string;
  late: string;
  oldLate: string;
  source: InnovationPhaseResponse;
}

/**
 * "Gia hạn" for an ACTIVE round: only end dates move later; a phase's start may move later only before it starts.
 * Structure, criteria and status stay as they are (the server enforces the same rules).
 */
export function ExtendRoundDialog({
  roundId,
  open,
  onOpenChange,
}: {
  roundId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: detail } = useInnovationRoundDetail(open ? roundId : undefined);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Gia hạn đợt sáng kiến</DialogTitle>
        </DialogHeader>
        {!detail || !roundId ? (
          <p role="status" className="py-6 text-sm text-slate-600">
            Đang tải lịch đợt…
          </p>
        ) : (
          <ExtendForm key={roundId} roundId={roundId} detail={detail} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ExtendForm({
  roundId,
  detail,
  onClose,
}: {
  roundId: string;
  detail: InnovationRoundCreationResponse;
  onClose: () => void;
}) {
  const update = useUpdateInnovationRound();
  const round = detail.innovationRound;
  const oldRoundEnd = day(round.endDate);
  const today = format(new Date(), "yyyy-MM-dd");
  const [roundEnd, setRoundEnd] = useState(oldRoundEnd);
  const [phases, setPhases] = useState<PhaseDates[]>(() =>
    [...(detail.innovationPhases ?? [])]
      .sort((a, b) => (a.phaseOrder ?? 0) - (b.phaseOrder ?? 0))
      .map((p) => {
        const late = p.allowLateSubmission ? day(p.lateSubmissionUntil) : "";
        return {
          start: day(p.startDate),
          end: day(p.endDate),
          oldStart: day(p.startDate),
          oldEnd: day(p.endDate),
          late,
          oldLate: late,
          source: p,
        };
      }),
  );
  const [error, setError] = useState("");

  // Kéo dài một giai đoạn làm chồng lên giai đoạn sau chưa bắt đầu: dời các giai đoạn sau lùi theo (giữ độ dài), đợt kéo dài theo.
  // Server làm cùng luật (InnovationRoundServiceImpl.cascadeNotStarted).
  const setPhase = (index: number, patch: Partial<PhaseDates>) => {
    const next = phases.map((p, i) => (i === index ? { ...p, ...patch } : p));
    for (let i = 1; i < next.length; i++) {
      const prev = next[i - 1],
        p = next[i];
      if (!prev.end || !p.start || p.start > prev.end || p.oldStart <= today) continue;
      const days = Math.round((Date.parse(prev.end) - Date.parse(p.start)) / 86_400_000) + 1;
      next[i] = { ...p, start: shiftDay(p.start, days), end: shiftDay(p.end, days) };
    }
    setPhases(next);
    const last = next[next.length - 1]?.end;
    if (last && last > roundEnd) setRoundEnd(last);
  };

  const validate = () => {
    if (!roundEnd || roundEnd < oldRoundEnd) return "Ngày kết thúc đợt chỉ được lùi về sau.";
    for (const p of phases) {
      if (p.end < p.oldEnd) return `Ngày kết thúc "${p.source.name}" chỉ được lùi về sau.`;
      if (p.start !== p.oldStart && (p.oldStart <= today || p.start < p.oldStart))
        return `Không thể dời ngày bắt đầu "${p.source.name}".`;
      if (p.start > p.end) return `"${p.source.name}" có ngày bắt đầu sau ngày kết thúc.`;
      if (p.end > roundEnd) return `"${p.source.name}" kết thúc sau ngày kết thúc đợt.`;
    }
    for (let i = 1; i < phases.length; i++)
      if (phases[i].start <= phases[i - 1].end)
        return `"${phases[i].source.name}" phải bắt đầu sau khi "${phases[i - 1].source.name}" kết thúc.`;
    for (const p of phases) {
      if (!p.source.allowLateSubmission) continue;
      if (!p.late) return `Chọn ngày "Nộp trễ đến" của "${p.source.name}".`;
      if (p.oldLate && p.late < p.oldLate) return `Ngày "Nộp trễ đến" chỉ được lùi về sau.`;
      if (p.late <= p.end) return `Ngày "Nộp trễ đến" phải sau ngày kết thúc "${p.source.name}".`;
      if (p.late > roundEnd) return `Ngày "Nộp trễ đến" không được sau ngày kết thúc đợt.`;
      const school = phases.find(
        (o) =>
          o.source.phaseType === "ANNOUNCEMENT" ||
          (o.source.phaseType === "SCORING" && o.source.reviewCouncilLevel === "TRUONG"),
      );
      if (school && p.late >= school.start) return `Ngày "Nộp trễ đến" phải trước khi bắt đầu "${school.source.name}".`;
    }
    return "";
  };

  const submit = () => {
    const message = validate();
    setError(message);
    if (message) return;
    const body: InnovationRoundCreationRequest = {
      name: round.name,
      startDate: day(round.startDate),
      endDate: roundEnd,
      innovationPhaseRequests: phases.map((p, index) => ({
        name: p.source.name,
        phaseTypeEnum: p.source.phaseType!,
        reviewCouncilLevel: p.source.phaseType === "SCORING" ? p.source.reviewCouncilLevel : undefined,
        startDate: p.start,
        endDate: p.end,
        description: p.source.description,
        phaseOrer: index + 1,
        isDeadline: p.source.isDeadline ?? p.source.deadline ?? false,
        allowLateSubmission: p.source.allowLateSubmission ?? false,
        lateSubmissionUntil: p.source.allowLateSubmission && p.late ? p.late : undefined,
      })),
    };
    update.mutate(
      { id: roundId, body },
      {
        onSuccess: () => {
          toast.success(COMMON_UI_MESSAGES.roundExtended);
          onClose();
        },
        onError: (err) => setError(getErrorMessage(err, COMMON_UI_MESSAGES.roundExtendFailed)),
      },
    );
  };

  return (
    <>
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Chỉ được lùi ngày kết thúc; ngày bắt đầu chỉ đổi được với giai đoạn chưa bắt đầu. Kéo dài một giai đoạn thì
          các giai đoạn sau chưa bắt đầu tự lùi theo. Hội đồng đang mở và lịch các khoa đang kết thúc cùng ngày với Chấm
          cấp Khoa sẽ dời theo.
        </p>
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="extend-round-end">Kết thúc đợt</Label>
          <Input
            id="extend-round-end"
            type="date"
            min={oldRoundEnd}
            value={roundEnd}
            onChange={(e) => setRoundEnd(e.target.value)}
          />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Giai đoạn</TableHead>
              <TableHead>Bắt đầu</TableHead>
              <TableHead>Kết thúc</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {phases.map((p, index) => (
              <TableRow key={p.source.id ?? index}>
                <TableCell className="font-medium text-slate-900">{p.source.name}</TableCell>
                <TableCell>
                  <Input
                    type="date"
                    aria-label={`Bắt đầu ${p.source.name}`}
                    value={p.start}
                    min={p.oldStart}
                    disabled={p.oldStart <= today}
                    onChange={(e) => setPhase(index, { start: e.target.value })}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="date"
                    aria-label={`Kết thúc ${p.source.name}`}
                    value={p.end}
                    min={p.oldEnd}
                    onChange={(e) => setPhase(index, { end: e.target.value })}
                  />
                  {p.source.allowLateSubmission && (
                    <label className="mt-2 block text-xs text-slate-600">
                      Nộp trễ đến
                      <Input
                        type="date"
                        aria-label={`Nộp trễ đến ${p.source.name}`}
                        className="mt-1"
                        value={p.late}
                        min={p.oldLate || undefined}
                        onChange={(e) => setPhase(index, { late: e.target.value })}
                      />
                    </label>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {error && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Hủy
        </Button>
        <Button disabled={update.isPending} onClick={submit}>
          {update.isPending ? "Đang lưu…" : "Lưu gia hạn"}
        </Button>
      </DialogFooter>
    </>
  );
}
