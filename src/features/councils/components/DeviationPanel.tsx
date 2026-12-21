import { useState } from "react";
import { HelpHint } from "@/components/common/HelpHint";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { getErrorMessage } from "@/lib/utils";
import type { CouncilDeviationSheet, DeviationStatus } from "@/services/council.types";
import { councilApi } from "../api";
import { councilKeys } from "../hooks/useCouncils";

const STATUS: Record<DeviationStatus, { label: string; className: string }> = {
  NONE: { label: "Không lệch", className: "bg-slate-50 text-slate-600 border-slate-200" },
  FLAGGED: { label: "Chờ xử lý", className: "bg-amber-50 text-amber-800 border-amber-300" },
  RESCORE_REQUESTED: { label: "Đã yêu cầu chấm lại", className: "bg-blue-50 text-[#21409A] border-blue-200" },
  ACCEPTED: { label: "Đã chấp nhận", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  EXPIRED: { label: "Quá hạn chưa xử lý", className: "bg-rose-50 text-rose-700 border-rose-200" },
};

const signed = (value?: number | null) => (value == null ? "—" : `${value > 0 ? "+" : ""}${value.toFixed(1)}`);

/**
 * Phiếu chấm lệch của hội đồng (người quản lý hội đồng): mỗi phiếu được so với trung vị phiếu của cả hội đồng.
 * Người quản lý yêu cầu chấm lại hoặc chấp nhận — cả hai đều bắt buộc lý do và được ghi nhật ký.
 */
export function DeviationPanel({ councilId, canAct }: { councilId: string; canAct: boolean }) {
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: [...councilKeys.all, "deviations", councilId],
    queryFn: async () => (await councilApi.getDeviations(councilId)).data.result,
  });
  const [action, setAction] = useState<{ sheet: CouncilDeviationSheet; kind: "rescore" | "accept" } | null>(null);
  const [reason, setReason] = useState("");
  const decide = useMutation({
    mutationFn: () =>
      action!.kind === "rescore"
        ? councilApi.requestRescore(councilId, action!.sheet.scoreId, reason.trim())
        : councilApi.acceptDeviation(councilId, action!.sheet.scoreId, reason.trim()),
    onSuccess: () => {
      toast.success(
        action!.kind === "rescore" ? "Đã gửi yêu cầu chấm lại cho thành viên." : "Đã chấp nhận phiếu lệch.",
      );
      setAction(null);
      setReason("");
      cache.invalidateQueries({ queryKey: councilKeys.all });
    },
    onError: (error) => toast.error(getErrorMessage(error, "Không xử lý được phiếu lệch.")),
  });

  if (query.isPending) return <p role="status">Đang kiểm tra phiếu chấm lệch…</p>;
  if (query.isError)
    return (
      <div role="alert" className="space-y-2">
        <p>Không tải được phiếu chấm lệch.</p>
        <Button variant="outline" onClick={() => query.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  const data = query.data;
  const pending = data.sheets.filter((s) => s.status === "FLAGGED" || s.status === "RESCORE_REQUESTED").length;
  // gom phiếu theo sáng kiến (thứ tự BE: bài còn phiếu chờ xử lý lên trước)
  const groups = [
    ...data.sheets.reduce(
      (map, sheet) => map.set(sheet.innovationId, [...(map.get(sheet.innovationId) ?? []), sheet]),
      new Map<string, CouncilDeviationSheet[]>(),
    ),
  ];

  return (
    <TooltipProvider>
      <div className="space-y-6">
        <Card className="border border-slate-200 bg-white shadow-xs">
          <CardContent className="space-y-3 p-4">
            <SectionHeader
              icon={AlertTriangle}
              title={
                <>
                  Phiếu chấm lệch{" "}
                  {pending > 0 && (
                    <Badge className="ml-1 border-amber-300 bg-amber-50 text-amber-800">{pending} chờ xử lý</Badge>
                  )}
                </>
              }
              help={`Phiếu bị đánh dấu khi lệch từ ${data.threshold} điểm so với trung vị, hoặc 1 tiêu chí lệch từ ${data.criterionPct}% điểm tối đa.`}
            />
            {groups.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">Chưa có phiếu chấm lệch.</p>
            ) : (
              groups.map(([innovationId, sheets]) => (
                <section
                  key={innovationId}
                  aria-label={sheets[0].innovationName}
                  className="rounded-lg border border-slate-200"
                >
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2">
                    <span className="font-medium text-slate-900">{sheets[0].innovationName}</span>
                    <span className="text-xs text-slate-500">
                      Trung vị {sheets[0].detail?.median?.toFixed(1) ?? "—"}
                    </span>
                  </header>
                  <ul className="divide-y divide-slate-100">
                    {sheets.map((sheet) => (
                      <li
                        key={sheet.scoreId}
                        className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2 text-sm"
                      >
                        <span className="min-w-40 flex-1 font-medium text-slate-800">
                          {sheet.memberName}
                          {sheet.rescoreCount > 0 && (
                            <span className="ml-1 text-xs font-normal text-slate-500">
                              · chấm lại {sheet.rescoreCount} lần
                            </span>
                          )}
                        </span>
                        <span className="w-16 tabular-nums">{sheet.actualScore} đ</span>
                        <span
                          className={`w-14 font-semibold tabular-nums ${(sheet.deviation ?? 0) < 0 ? "text-rose-700" : "text-[#21409A]"}`}
                        >
                          {signed(sheet.deviation)}
                        </span>
                        <span className="flex min-w-0 flex-[2] flex-wrap gap-1">
                          {sheet.detail?.criteria?.map((c) => (
                            <Badge
                              key={c.criterionId}
                              variant="outline"
                              className="max-w-[16rem] truncate border-slate-200 font-normal text-slate-600"
                              title={`${c.name}: ${c.score}/${c.maxScore}, trung vị ${c.median.toFixed(1)}`}
                            >
                              {c.name} {signed(c.gap)}
                            </Badge>
                          ))}
                          {sheet.detail?.flipsResult && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge
                                  variant="outline"
                                  className="cursor-help border-amber-200 bg-amber-50 font-normal text-amber-700"
                                >
                                  Quyết định Đạt / Không đạt
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-64">
                                {(sheet.deviation ?? 0) < 0
                                  ? "Phiếu này kéo bài xuống Không đạt. Nếu bỏ phiếu này, bài sẽ Đạt."
                                  : "Phiếu này nâng bài lên Đạt. Nếu bỏ phiếu này, bài sẽ Không đạt."}
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </span>
                        <span className="flex flex-col items-start" title={sheet.reason ?? undefined}>
                          <Badge variant="outline" className={STATUS[sheet.status].className}>
                            {STATUS[sheet.status].label}
                          </Badge>
                          {sheet.resolvedBy && sheet.status !== "FLAGGED" && (
                            <span className="text-xs text-slate-500">{sheet.resolvedBy}</span>
                          )}
                        </span>
                        {canAct && (sheet.status === "FLAGGED" || sheet.status === "RESCORE_REQUESTED") && (
                          <span className="flex gap-1.5">
                            {sheet.status === "FLAGGED" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setAction({ sheet, kind: "rescore" });
                                  setReason("");
                                }}
                              >
                                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                Chấm lại
                              </Button>
                            )}
                            <Button
                              size="sm"
                              className="bg-[#21409A] text-white"
                              onClick={() => {
                                setAction({ sheet, kind: "accept" });
                                setReason("");
                              }}
                            >
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                              Chấp nhận
                            </Button>
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </CardContent>
        </Card>

        {data.members.length > 0 && (
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-100 p-4">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                Xu hướng chấm của thành viên<HelpHint>Âm: chấm chặt · Dương: chấm lỏng.</HelpHint>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Thành viên</TableHead>
                    <TableHead className="text-center">Số phiếu</TableHead>
                    <TableHead className="text-center">Độ lệch trung bình</TableHead>
                    <TableHead className="text-center">Phiếu bị đánh dấu</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.members.map((m) => (
                    <TableRow key={m.memberUserId}>
                      <TableCell>{m.memberName}</TableCell>
                      <TableCell className="text-center tabular-nums">{m.sheets}</TableCell>
                      <TableCell
                        className={`text-center font-semibold tabular-nums ${Math.abs(m.averageDeviation) >= data.threshold / 2 ? "text-amber-700" : "text-slate-700"}`}
                      >
                        {signed(m.averageDeviation)}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">{m.flagged}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        <Dialog
          open={!!action}
          onOpenChange={(open) => {
            if (!open) setAction(null);
          }}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{action?.kind === "rescore" ? "Yêu cầu chấm lại" : "Chấp nhận phiếu lệch"}</DialogTitle>
              <DialogDescription>
                {action?.sheet.memberName} · {action?.sheet.actualScore} điểm, lệch {signed(action?.sheet.deviation)}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="deviation-reason">
                Lý do <span className="text-rose-600">*</span>
              </Label>
              <Textarea
                id="deviation-reason"
                rows={4}
                maxLength={2000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  action?.kind === "rescore"
                    ? "Ví dụ: Tiêu chí tính mới chấm thấp hơn hẳn các thành viên khác, đề nghị xem lại minh chứng."
                    : "Ví dụ: Thành viên có chuyên môn sâu về lĩnh vực, nhận xét có căn cứ."
                }
              />
              <p className="text-xs text-slate-500">
                {action?.kind === "rescore" ? "Lý do được gửi cho thành viên." : "Lý do được lưu cùng phiếu."}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAction(null)}>
                Huỷ
              </Button>
              <Button
                className="bg-[#21409A] text-white"
                disabled={!reason.trim() || decide.isPending}
                onClick={() => decide.mutate()}
              >
                Xác nhận
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
