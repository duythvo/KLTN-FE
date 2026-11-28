import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Eye, Users, X } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useActivePeriod } from "@/features/evaluation/useActivePeriod";
import { schoolCouncilApi, type SchoolCouncilUnit } from "@/features/evaluation/schoolCouncilApi";
import { getErrorMessage } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { isEmulationCouncilMember } from "@/lib/roleUtils";

const day = (d?: string | null) => (d ? new Date(d).toLocaleDateString("vi-VN") : "—");

const RESULT: Record<SchoolCouncilUnit["result"], { label: string; cls: string }> = {
  WAITING: { label: "Chờ lập hội đồng", cls: "bg-slate-50 text-slate-700 border-slate-200" },
  VOTING: { label: "Đang bỏ phiếu", cls: "bg-blue-50 text-[#21409A] border-blue-200" },
  APPROVED: { label: "Trường đã duyệt", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  REJECTED: { label: "Trường từ chối", cls: "bg-red-50 text-red-700 border-red-200" },
};

/** GĐ4 Công bố: TC-HC lập Hội đồng trường; thành viên bỏ phiếu Đồng ý / Không đồng ý từng khoa. */
export default function SchoolCouncilPage() {
  const qc = useQueryClient();
  const [confirm, confirmDialog] = useConfirmDialog();
  const { user } = useAuth();
  // TC-HC / admin: quản lý mọi đợt; viên chức khác: lịch sử tham gia của mình (+ bỏ phiếu nếu là thành viên đợt đang ở GĐ4)
  const manager = isEmulationCouncilMember(user);
  const { periods, activePeriod } = useActivePeriod();
  const shownPeriods = useMemo(() => periods.filter((p) => p.status === "OPEN" || p.status === "ARCHIVED" || p.status === "CLOSED"), [periods]);
  // lịch sử tham gia (thành viên hội đồng là tạm thời theo đợt): xem lại được cả khi đã hết giai đoạn
  const history = useQuery({ queryKey: ["school-council", "my-history"], queryFn: schoolCouncilApi.myHistory });
  const joined = history.data ?? [];
  const [periodId, setPeriodId] = useState("");
  useEffect(() => {
    if (periodId) return;
    if (manager && shownPeriods.length) setPeriodId(activePeriod?.id ?? shownPeriods[0].id);
    else if (!manager) { const current = joined.find((h) => h.active); if (current) setPeriodId(current.periodId); }
  }, [periodId, shownPeriods, activePeriod, manager, joined]);

  // chi tiết đợt: chỉ TC-HC / admin hoặc thành viên của chính đợt đó (backend cũng kiểm)
  const canOpen = manager || joined.some((h) => h.periodId === periodId);
  const view = useQuery({ queryKey: ["school-council", periodId], queryFn: () => schoolCouncilApi.view(periodId), enabled: !!periodId && canOpen });
  const data = view.data;
  const candidates = useQuery({ queryKey: ["school-council", "candidates"], queryFn: schoolCouncilApi.memberCandidates, enabled: !!data?.canCreate });

  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    if (data?.canCreate && !name) setName(`Hội đồng trường — ${data.periodName}`);
  }, [data?.canCreate, data?.periodName, name]);

  const create = useMutation({
    mutationFn: () => schoolCouncilApi.create(periodId, { name: name.trim(), memberIds: picked }),
    onSuccess: (v) => { qc.setQueryData(["school-council", periodId], v); toast.success("Đã lập Hội đồng trường — phiếu đã mở cho các khoa."); },
    onError: (e) => toast.error(getErrorMessage(e, "Không lập được hội đồng.")),
  });
  const vote = useMutation({
    mutationFn: ({ sessionId, agree }: { sessionId: string; agree: boolean }) => schoolCouncilApi.vote(sessionId, agree),
    onSuccess: (v) => { qc.setQueryData(["school-council", periodId], v); toast.success("Đã ghi nhận phiếu."); },
    onError: (e) => toast.error(getErrorMessage(e, "Không bỏ phiếu được.")),
  });

  const submitCouncil = async () => {
    if (!name.trim() || picked.length === 0) { toast.error("Nhập tên hội đồng và chọn ít nhất một thành viên."); return; }
    const ok = await confirm({
      title: "Chốt thành viên hội đồng?",
      description: <>Sau khi chốt <b>{picked.length} thành viên</b> không sửa được và phiếu mở ngay cho các khoa đã nộp.</>,
      confirmText: "Chốt & mở phiếu", destructive: false,
    });
    if (ok) create.mutate();
  };

  const castVote = async (u: SchoolCouncilUnit, agree: boolean) => {
    const ok = await confirm({
      title: agree ? "Đồng ý duyệt khoa?" : "Không đồng ý?",
      description: <>Phiếu cho <b>{u.departmentName}</b> là phiếu kín và không sửa được sau khi gửi.</>,
      confirmText: agree ? "Đồng ý" : "Không đồng ý", destructive: !agree,
    });
    if (ok && u.sessionId) vote.mutate({ sessionId: u.sessionId, agree });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <PageHeader title={manager ? "Hội đồng trường" : "Hội đồng trường của tôi"} breadcrumbs={[{ label: "Đánh giá & thi đua", href: "/evaluation/workflow" }, { label: manager ? "Hội đồng trường" : "Hội đồng trường của tôi" }]} />

      {!manager && history.isSuccess && joined.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center text-sm text-slate-600">
            Bạn chưa tham gia Hội đồng trường nào. Khi được Phòng TC-HC chọn vào Hội đồng trường của một đợt, lịch sử bỏ phiếu sẽ hiện ở đây.
          </CardContent>
        </Card>
      )}

      {(manager || (canOpen && !!periodId)) && <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">Hội đồng trường duyệt và công bố{!manager && data ? ` — ${data.periodName}` : ""}</p>
            {data && <p>Từ {day(data.phaseStart)} đến hết {day(data.phaseEnd)} · {data.phaseOpen ? "đang mở" : "không trong giai đoạn bỏ phiếu"}</p>}
            <p className="text-xs text-slate-500">Đồng ý ≥ 50% số phiếu đã bỏ: Trường đã duyệt; dưới 50% hoặc 0 phiếu: Trường từ chối. Đủ mọi thành viên bỏ phiếu thì chốt khoa ngay, còn thiếu thì chốt khi hết hạn.</p>
          </div>
          {manager && <div className="w-full sm:w-80">
            <Label htmlFor="sc-period" className="text-xs font-semibold text-slate-700">Đợt</Label>
            <Select value={periodId} onValueChange={setPeriodId}>
              <SelectTrigger id="sc-period" className="mt-1 text-sm"><SelectValue placeholder="Chọn đợt" /></SelectTrigger>
              <SelectContent>
                {shownPeriods.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>}
        </CardContent>
      </Card>}

      {(history.data?.length ?? 0) > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Hội đồng đã tham gia</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Đợt</TableHead>
                    <TableHead>Hội đồng</TableHead>
                    <TableHead>Bạn đã bỏ phiếu</TableHead>
                    <TableHead>Kết quả</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.data!.map((h) => (
                    <TableRow key={h.periodId}>
                      <TableCell className="text-sm font-medium text-slate-900">{h.periodName}{h.active && <span className="ml-2 text-xs font-medium text-[#21409A]">· đang bỏ phiếu</span>}</TableCell>
                      <TableCell className="text-sm">{h.councilName}<p className="text-xs text-slate-500">Chốt ngày {day(h.createdAt)}</p></TableCell>
                      <TableCell className="text-sm tabular-nums">{h.votedCount}/{h.unitCount} khoa</TableCell>
                      <TableCell className="text-sm">{h.approvedCount} duyệt · {h.rejectedCount} từ chối{h.unitCount - h.approvedCount - h.rejectedCount > 0 ? ` · ${h.unitCount - h.approvedCount - h.rejectedCount} chưa chốt` : ""}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" className="h-8 text-xs" disabled={h.periodId === periodId} onClick={() => setPeriodId(h.periodId)}>
                          {h.periodId === periodId ? "Đang xem" : "Xem"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="px-4 py-2 text-xs text-slate-500">Phiếu kín: hệ thống chỉ ghi nhận bạn đã bỏ phiếu, không lưu bạn chọn Đồng ý hay Không đồng ý.</p>
          </CardContent>
        </Card>
      )}

      {view.isError && <p role="alert" className="text-sm text-red-600">{getErrorMessage(view.error, "Không tải được dữ liệu Hội đồng trường.")}</p>}

      {data?.canCreate && (
        <Card>
          <CardHeader><CardTitle className="text-base">Lập Hội đồng trường</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="sc-name" className="text-xs font-semibold text-slate-700">Tên hội đồng <span className="text-red-600">*</span></Label>
              <Input id="sc-name" value={name} maxLength={255} onChange={(e) => setName(e.target.value)} className="text-sm" />
            </div>
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-slate-700">Thành viên (vai trò Thành viên / Chủ tịch hội đồng trường) <span className="text-red-600">*</span></legend>
              {candidates.isLoading && <p className="text-xs text-slate-500">Đang tải…</p>}
              {candidates.isError && <p role="alert" className="text-xs text-red-600">{getErrorMessage(candidates.error, "Không tải được danh sách thành viên.")}</p>}
              {candidates.data?.length === 0 && <p className="text-xs text-slate-500">Chưa có tài khoản nào mang vai trò hội đồng trường.</p>}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {candidates.data?.map((m) => (
                  <label key={m.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 p-2 text-sm hover:bg-slate-50">
                    <input type="checkbox" className="h-4 w-4" checked={picked.includes(m.id)}
                      onChange={(e) => setPicked(e.target.checked ? [...picked, m.id] : picked.filter((x) => x !== m.id))} />
                    <span className="font-medium text-slate-900">{m.fullName}</span>
                    {m.departmentName && <span className="text-xs text-slate-500">· {m.departmentName}</span>}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex justify-end">
              <Button size="sm" onClick={submitCouncil} disabled={create.isPending} className="bg-[#21409A] text-white hover:bg-[#1b347d]">
                {create.isPending ? "Đang lưu…" : "Chốt hội đồng & mở phiếu"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {data && !data.council && !data.canCreate && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {!data.phaseOpen
            ? `Chưa lập được Hội đồng trường: đợt không trong giai đoạn Công bố${data.phaseEnd ? "" : " (đợt chưa có Hạn công bố)"}.`
            : "Chỉ Phòng TC-HC lập Hội đồng trường; hội đồng chưa được lập."}
        </p>
      )}

      {data?.council && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4" aria-hidden />{data.council.name}</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm text-slate-700">
            <p>Chốt ngày {day(data.council.createdAt)} · {data.council.members.length} thành viên</p>
            <p className="text-xs text-slate-500">{data.council.members.map((m) => m.fullName).join(", ")}</p>
          </CardContent>
        </Card>
      )}

      {data && (
        <Card>
          <CardHeader><CardTitle className="text-base">Hồ sơ các khoa</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Khoa</TableHead>
                    <TableHead>Số tờ trình</TableHead>
                    <TableHead>Đã bỏ phiếu</TableHead>
                    <TableHead>Kết quả</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.units.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="py-6 text-center text-sm text-slate-500">Chưa có khoa nào nộp hồ sơ.</TableCell></TableRow>
                  )}
                  {data.units.map((u) => (
                    <TableRow key={u.dossierId}>
                      <TableCell className="font-medium text-slate-900">{u.departmentName}</TableCell>
                      <TableCell className="text-sm">{u.proposalNumber || "—"}</TableCell>
                      <TableCell className="text-sm">{u.result === "WAITING" ? "—" : `${u.votesCast}/${u.memberCount}`}</TableCell>
                      <TableCell>
                        <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${RESULT[u.result].cls}`}>{RESULT[u.result].label}</span>
                        {(u.result === "APPROVED" || u.result === "REJECTED") && (
                          <p className="mt-1 text-xs text-slate-500">
                            {u.agree ?? 0}/{(u.agree ?? 0) + (u.disagree ?? 0)} đồng ý{u.ratio != null ? ` (${u.ratio}%)` : ""} · {day(u.decidedAt)}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button asChild size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                            <Link to={`/evaluation/submitted-dossiers/unit?periodId=${data.periodId}&departmentId=${u.departmentId}`}>
                              <Eye className="h-3.5 w-3.5" aria-hidden />Xem hồ sơ
                            </Link>
                          </Button>
                          {u.canVote && (
                            <>
                              <Button size="sm" disabled={vote.isPending} onClick={() => castVote(u, true)} className="h-8 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800">
                                <Check className="h-3.5 w-3.5" aria-hidden />Đồng ý
                              </Button>
                              <Button size="sm" variant="outline" disabled={vote.isPending} onClick={() => castVote(u, false)} className="h-8 gap-1.5 border-red-200 text-xs text-red-700 hover:bg-red-50">
                                <X className="h-3.5 w-3.5" aria-hidden />Không đồng ý
                              </Button>
                            </>
                          )}
                          {u.hasVoted && <span className="self-center text-xs text-slate-500">Bạn đã bỏ phiếu</span>}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
      {confirmDialog}
    </div>
  );
}
