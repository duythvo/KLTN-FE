import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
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

const signed = (value?: number | null) => value == null ? "—" : `${value > 0 ? "+" : ""}${value.toFixed(1)}`;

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
    mutationFn: () => action!.kind === "rescore"
      ? councilApi.requestRescore(councilId, action!.sheet.scoreId, reason.trim())
      : councilApi.acceptDeviation(councilId, action!.sheet.scoreId, reason.trim()),
    onSuccess: () => {
      toast.success(action!.kind === "rescore" ? "Đã gửi yêu cầu chấm lại cho thành viên." : "Đã chấp nhận phiếu lệch.");
      setAction(null); setReason("");
      cache.invalidateQueries({ queryKey: councilKeys.all });
    },
    onError: (error) => toast.error(getErrorMessage(error, "Không xử lý được phiếu lệch.")),
  });

  if (query.isPending) return <p role="status">Đang kiểm tra phiếu chấm lệch…</p>;
  if (query.isError) return <div role="alert" className="space-y-2"><p>Không tải được phiếu chấm lệch.</p><Button variant="outline" onClick={() => query.refetch()}>Thử lại</Button></div>;
  const data = query.data;
  const pending = data.sheets.filter((s) => s.status === "FLAGGED" || s.status === "RESCORE_REQUESTED").length;

  return (
    <div className="space-y-6">
      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 p-4">
          <CardTitle className="flex items-center gap-2 text-lg font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-600" />Phiếu chấm lệch {pending > 0 && <Badge className="border-amber-300 bg-amber-50 text-amber-800">{pending} chờ xử lý</Badge>}
          </CardTitle>
          <p className="text-sm text-slate-600">
            Một phiếu bị đánh dấu khi tổng điểm lệch từ <b>{data.threshold}</b> điểm trở lên so với <b>trung vị</b> phiếu của cả hội đồng (hai phiếu thì so với nhau),
            hoặc một tiêu chí lệch từ <b>{data.criterionPct}%</b> điểm tối đa của tiêu chí đó. Ngưỡng lấy từ bộ quy tắc chấm điểm của đợt.
            Sáng kiến chỉ được duyệt khi không còn phiếu lệch chờ xử lý; hết hạn hội đồng thì hệ thống chốt theo điểm hiện có.
          </p>
        </CardHeader>
        <CardContent className="p-0">
          {data.sheets.length === 0 ? <p className="p-6 text-center text-sm text-slate-500">Chưa có phiếu chấm lệch.</p> : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead className="min-w-[200px]">Sáng kiến</TableHead>
                    <TableHead className="min-w-[150px]">Người chấm</TableHead>
                    <TableHead className="text-center">Điểm</TableHead>
                    <TableHead className="text-center">Trung vị hội đồng</TableHead>
                    <TableHead className="text-center">Độ lệch</TableHead>
                    <TableHead className="min-w-[200px]">Tiêu chí lệch</TableHead>
                    <TableHead className="min-w-[180px]">Trạng thái</TableHead>
                    <TableHead className="text-right">Xử lý</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.sheets.map((sheet) => (
                    <TableRow key={sheet.scoreId} className="align-top">
                      <TableCell className="font-medium">{sheet.innovationName}</TableCell>
                      <TableCell>{sheet.memberName}{sheet.rescoreCount > 0 && <span className="block text-xs text-slate-500">Đã yêu cầu chấm lại {sheet.rescoreCount} lần</span>}</TableCell>
                      <TableCell className="text-center tabular-nums">{sheet.actualScore}</TableCell>
                      <TableCell className="text-center tabular-nums">{sheet.detail?.median?.toFixed(1) ?? "—"}</TableCell>
                      <TableCell className={`text-center font-semibold tabular-nums ${(sheet.deviation ?? 0) < 0 ? "text-rose-700" : "text-[#21409A]"}`}>{signed(sheet.deviation)}</TableCell>
                      <TableCell className="text-sm">
                        {sheet.detail?.criteria?.length ? sheet.detail.criteria.map((c) => (
                          <p key={c.criterionId}>{c.name}: {c.score}/{c.maxScore} <span className="text-slate-500">(trung vị {c.median.toFixed(1)}, lệch {signed(c.gap)})</span></p>
                        )) : <span className="text-slate-400">—</span>}
                        {sheet.detail?.flipsResult && <p className="mt-1 text-xs font-medium text-amber-700">Riêng phiếu này làm đổi kết quả Đạt / Không đạt</p>}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={STATUS[sheet.status].className}>{STATUS[sheet.status].label}</Badge>
                        {sheet.reason && <p className="mt-1 text-xs italic text-slate-600">{sheet.reason}</p>}
                        {sheet.resolvedBy && sheet.status !== "FLAGGED" && <p className="text-xs text-slate-500">{sheet.resolvedBy}{sheet.resolvedAt ? ` · ${new Date(sheet.resolvedAt).toLocaleString("vi-VN")}` : ""}</p>}
                      </TableCell>
                      <TableCell className="text-right">
                        {canAct && (sheet.status === "FLAGGED" || sheet.status === "RESCORE_REQUESTED") && (
                          <div className="flex flex-col items-end gap-1.5">
                            {sheet.status === "FLAGGED" && <Button size="sm" variant="outline" onClick={() => { setAction({ sheet, kind: "rescore" }); setReason(""); }}>
                              <RotateCcw className="mr-1 h-3.5 w-3.5" />Yêu cầu chấm lại</Button>}
                            <Button size="sm" className="bg-[#21409A] text-white" onClick={() => { setAction({ sheet, kind: "accept" }); setReason(""); }}>
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />Chấp nhận</Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {data.members.length > 0 && (
        <Card className="border border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 p-4">
            <CardTitle className="text-base font-semibold">Xu hướng chấm của thành viên</CardTitle>
            <p className="text-sm text-slate-600">Độ lệch trung bình so với trung vị hội đồng trên các bài đã đủ phiếu: âm là chấm chặt, dương là chấm lỏng.</p>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow className="bg-slate-50">
                <TableHead>Thành viên</TableHead><TableHead className="text-center">Số phiếu</TableHead>
                <TableHead className="text-center">Độ lệch trung bình</TableHead><TableHead className="text-center">Phiếu bị đánh dấu</TableHead>
              </TableRow></TableHeader>
              <TableBody>{data.members.map((m) => (
                <TableRow key={m.memberUserId}>
                  <TableCell>{m.memberName}</TableCell>
                  <TableCell className="text-center tabular-nums">{m.sheets}</TableCell>
                  <TableCell className={`text-center font-semibold tabular-nums ${Math.abs(m.averageDeviation) >= data.threshold / 2 ? "text-amber-700" : "text-slate-700"}`}>{signed(m.averageDeviation)}</TableCell>
                  <TableCell className="text-center tabular-nums">{m.flagged}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!action} onOpenChange={(open) => { if (!open) setAction(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{action?.kind === "rescore" ? "Yêu cầu chấm lại" : "Chấp nhận phiếu lệch"}</DialogTitle>
            <DialogDescription>
              {action?.sheet.memberName} · {action?.sheet.innovationName} · {action?.sheet.actualScore} điểm (lệch {signed(action?.sheet.deviation)})
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="deviation-reason">Lý do <span className="text-rose-600">*</span></Label>
            <Textarea id="deviation-reason" rows={4} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder={action?.kind === "rescore" ? "Ví dụ: Tiêu chí tính mới chấm thấp hơn hẳn các thành viên khác, đề nghị xem lại minh chứng." : "Ví dụ: Thành viên có chuyên môn sâu về lĩnh vực, nhận xét có căn cứ."} />
            <p className="text-xs text-slate-500">{action?.kind === "rescore" ? "Thành viên nhận thông báo kèm lý do và sửa phiếu." : "Lý do được lưu cùng phiếu và ghi nhật ký quản trị."}</p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAction(null)}>Huỷ</Button>
            <Button className="bg-[#21409A] text-white" disabled={!reason.trim() || decide.isPending} onClick={() => decide.mutate()}>Xác nhận</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
