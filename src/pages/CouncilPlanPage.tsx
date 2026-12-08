import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Loader2, Scale, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { councilApi } from "@/features/councils/api";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import { useInnovationRoundDetail, useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { canCreateCouncil, isAdmin } from "@/lib/roleUtils";
import { getErrorMessage } from "@/lib/utils";
import type { CouncilMemberRole, CouncilPlanResponse, PlannedCouncil, ReviewCouncilLevel } from "@/services/council.types";

const ROLE_LABEL: Record<CouncilMemberRole, string> = { CHU_TICH: "Chủ tịch", THU_KY: "Thư ký", UY_VIEN: "Ủy viên" };
const input = "h-9 bg-white";

/** Chỉ số công bằng tính lại trên máy sau khi người dùng đổi thành viên / sáng kiến giữa các hội đồng. */
function fairnessOf(councils: PlannedCouncil[], authoredBy: Map<string, Set<string>>) {
  const loads = councils.map((c) => c.innovations.length);
  const sheets = councils.flatMap((c) => c.members.map((m) => c.innovations.filter((i) => !authoredBy.get(i.innovationId)?.has(m.userId)).length));
  const conflicts = councils.reduce((n, c) => n + c.innovations.filter((i) => c.members.some((m) => authoredBy.get(i.innovationId)?.has(m.userId))).length, 0);
  return {
    minLoad: loads.length ? Math.min(...loads) : 0, maxLoad: loads.length ? Math.max(...loads) : 0,
    minSheets: sheets.length ? Math.min(...sheets) : 0, maxSheets: sheets.length ? Math.max(...sheets) : 0, conflicts,
    invalid: councils.filter((c) => c.members.length < 3 || !c.members.some((m) => m.role === "CHU_TICH") || !c.members.some((m) => m.role === "THU_KY")).length,
  };
}

/**
 * "Đề xuất chia hội đồng": từ danh sách giảng viên, hệ thống chia thành nhiều hội đồng có số người và số bài tương đương
 * (thuật toán CouncilPlanner ở backend). Người dùng xem trước, đổi người / bài giữa các hội đồng rồi tạo tất cả cùng lúc.
 */
export default function CouncilPlanPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const level: ReviewCouncilLevel = params.get("level")?.toUpperCase() === "TRUONG" ? "TRUONG" : "KHOA";
  const allowed = canCreateCouncil(user, level);

  const { rounds = [] } = useInnovationRounds({ page: 0, size: 100 });
  const { departments = [] } = useAllDepartments();
  const [roundId, setRoundId] = useState(params.get("roundId") ?? "");
  const [pickedDepartmentId, setDepartmentId] = useState(params.get("departmentId") ?? "");
  const [membersPerCouncil, setMembersPerCouncil] = useState(5);
  const [councilCount, setCouncilCount] = useState<number | "">("");
  const [perCouncil, setPerCouncil] = useState(10);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [plan, setPlan] = useState<CouncilPlanResponse | null>(null);
  const [councils, setCouncils] = useState<PlannedCouncil[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const { data: roundDetail } = useInnovationRoundDetail(roundId);
  const phase = roundDetail?.innovationPhases?.find((p) => p.phaseType === "SCORING" && p.reviewCouncilLevel === level);

  // Quản trị viên khoa: mặc định khoa của mình
  const ownDepartmentId = level === "KHOA" && !isAdmin(user) && user?.departmentName
    ? departments.find((d) => d.departmentName === user.departmentName)?.id ?? "" : "";
  const departmentId = pickedDepartmentId || ownDepartmentId;

  const suggest = useMutation({
    mutationFn: async (userIds?: string[]) => (await councilApi.plan({
      level, roundId, departmentId: level === "KHOA" ? departmentId : undefined, userIds,
      membersPerCouncil, councilCount: councilCount === "" ? undefined : councilCount, perCouncil,
    })).data.result,
    onSuccess: (result) => { setPlan(result); setCouncils(result.councils); if (councilCount === "") setCouncilCount(result.councilCount); },
    onError: (error) => toast.error(getErrorMessage(error, "Không đề xuất được phương án.")),
  });

  const create = useMutation({
    mutationFn: async () => (await councilApi.createBatch({
      level, roundId, departmentId: level === "KHOA" ? departmentId : undefined,
      startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`).toISOString() : phase?.startDate,
      endDate: endDate ? new Date(`${endDate}T23:59:59.999Z`).toISOString() : phase?.endDate,
      councils: councils.map((c) => ({ name: c.name.trim(), members: c.members.map((m) => ({ userId: m.userId, role: m.role })), innovationIds: c.innovations.map((i) => i.innovationId) })),
    })).data.result,
    onSuccess: (created) => {
      toast.success(`Đã thành lập ${created.length} hội đồng.`);
      navigate(level === "TRUONG" ? "/university/councils" : "/faculty/councils");
    },
    onError: (error) => toast.error(getErrorMessage(error, "Không tạo được các hội đồng.")),
  });

  // tác giả + đồng tác giả của từng sáng kiến (để tính lại xung đột khi đổi người / bài giữa các hội đồng)
  const authoredBy = useMemo(() => new Map((plan?.councils ?? []).flatMap((c) => c.innovations)
    .map((i) => [i.innovationId, new Set(i.authorIds)] as const)), [plan]);
  const fairness = fairnessOf(councils, authoredBy);

  const moveMember = (from: number, userId: string, to: number) => setCouncils((all) => {
    const next = all.map((c) => ({ ...c, members: [...c.members], innovations: [...c.innovations] }));
    const idx = next[from].members.findIndex((m) => m.userId === userId);
    const [member] = next[from].members.splice(idx, 1);
    next[to].members.push({ ...member, role: "UY_VIEN" });
    return next;
  });
  const setRole = (ci: number, userId: string, role: CouncilMemberRole) => setCouncils((all) => all.map((c, i) => i !== ci ? c : {
    ...c, members: c.members.map((m) => m.userId === userId ? { ...m, role } : role !== "UY_VIEN" && m.role === role ? { ...m, role: "UY_VIEN" } : m),
  }));
  const moveInnovation = (from: number, innovationId: string, to: number) => setCouncils((all) => {
    const next = all.map((c) => ({ ...c, members: [...c.members], innovations: [...c.innovations] }));
    const idx = next[from].innovations.findIndex((i) => i.innovationId === innovationId);
    const [item] = next[from].innovations.splice(idx, 1);
    next[to].innovations.push(item);
    return next;
  });

  if (!allowed) return <p role="alert" className="rounded-xl border bg-white p-6 text-red-700">Bạn không có quyền thành lập hội đồng cấp này.</p>;
  const ready = !!roundId && (level === "TRUONG" || !!departmentId);
  const candidates = plan?.candidates ?? [];

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Hội đồng Thẩm định", href: "/councils" }, { label: "Đề xuất chia hội đồng" }]}
        title={`Đề xuất chia hội đồng ${level === "TRUONG" ? "cấp Trường" : "cấp Khoa"}`}
        actions={<Button variant="outline" size="sm" onClick={() => navigate(-1)} className="h-8 gap-1 text-xs"><ArrowLeft className="h-3.5 w-3.5" />Quay lại</Button>}
      />

      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 p-4">
          <CardTitle className="flex items-center gap-2 text-base font-semibold"><Sparkles className="h-4 w-4 text-[#21409A]" />Bước 1 · Tham số</CardTitle>
          <p className="text-sm text-slate-600">
            Hệ thống chia giảng viên đều giữa các hội đồng (trộn các khoa, rải người có sáng kiến ra các hội đồng khác nhau) rồi chia sáng kiến
            sao cho số bài mỗi hội đồng lệch nhau tối đa 1, không xếp bài vào hội đồng có tác giả
            {level === "TRUONG" ? " và ưu tiên hội đồng không có người cùng khoa với tác giả" : ""}.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5 lg:col-span-2">
            <Label>Đợt sáng kiến</Label>
            <Select value={roundId} onValueChange={(v) => { setRoundId(v); setPlan(null); }}>
              <SelectTrigger className={input}><SelectValue placeholder="Chọn đợt" /></SelectTrigger>
              <SelectContent>{rounds.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {level === "KHOA" && (
            <div className="space-y-1.5">
              <Label>Khoa</Label>
              <Select value={departmentId} onValueChange={(v) => { setDepartmentId(v); setPlan(null); setExcluded(new Set()); }} disabled={!!ownDepartmentId}>
                <SelectTrigger className={input}><SelectValue placeholder="Chọn khoa" /></SelectTrigger>
                <SelectContent>{departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.departmentName}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="plan-size">Thành viên / hội đồng</Label>
            <Input id="plan-size" type="number" min={3} max={25} className={input} value={membersPerCouncil} onChange={(e) => setMembersPerCouncil(Math.max(3, Number(e.target.value) || 3))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plan-count">Số hội đồng <span className="font-normal text-slate-500">(trống: tự đề xuất)</span></Label>
            <Input id="plan-count" type="number" min={1} className={input} value={councilCount} onChange={(e) => setCouncilCount(e.target.value === "" ? "" : Math.max(1, Number(e.target.value)))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plan-per">Sáng kiến / hội đồng (mong muốn)</Label>
            <Input id="plan-per" type="number" min={1} className={input} value={perCouncil} onChange={(e) => setPerCouncil(Math.max(1, Number(e.target.value) || 1))} />
          </div>
          <div className="flex items-end lg:col-span-5">
            <Button className="bg-[#21409A] text-white" disabled={!ready || suggest.isPending}
              onClick={() => suggest.mutate(candidates.length ? candidates.filter((c) => !excluded.has(c.userId)).map((c) => c.userId) : undefined)}>
              {suggest.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}{plan ? "Đề xuất lại" : "Đề xuất phương án"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {plan && (
        <Card className="border border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 p-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold"><Users className="h-4 w-4 text-[#21409A]" />Giảng viên tham gia ({candidates.length - excluded.size}/{candidates.length})</CardTitle>
            <p className="text-sm text-slate-600">Bỏ chọn người không tham gia (đi công tác, nghỉ phép…) rồi bấm “Đề xuất lại”. Người có sáng kiến trong đợt được ưu tiên xếp sau để giảm xung đột.</p>
          </CardHeader>
          <CardContent className="max-h-72 overflow-y-auto p-4">
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {candidates.map((c) => (
                <label key={c.userId} className="flex items-center gap-2 rounded-md border border-slate-200 px-2 py-1.5 text-sm">
                  <input type="checkbox" checked={!excluded.has(c.userId)} onChange={() => setExcluded((s) => { const n = new Set(s); if (n.has(c.userId)) n.delete(c.userId); else n.add(c.userId); return n; })} />
                  <span className="flex-1 truncate">{c.fullName}<span className="block text-xs text-slate-500">{c.departmentName ?? "—"}</span></span>
                  {c.authored > 0 && <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">{c.authored} SK</Badge>}
                </label>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {plan && (
        <>
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-100 p-4">
              <CardTitle className="flex items-center gap-2 text-base font-semibold"><Scale className="h-4 w-4 text-[#21409A]" />Bước 2 · Xem trước phương án</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-4">
              <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
                <Stat label="Hội đồng" value={`${councils.length}`} hint={`Đề xuất: ${plan.suggestedCouncilCount}`} />
                <Stat label="Sáng kiến / hội đồng" value={`${fairness.minLoad} – ${fairness.maxLoad}`} ok={fairness.maxLoad - fairness.minLoad <= 1} hint={`${plan.innovationCount} sáng kiến chờ chấm`} />
                <Stat label="Phiếu phải chấm / người" value={`${fairness.minSheets} – ${fairness.maxSheets}`} ok={fairness.maxSheets - fairness.minSheets <= 1} />
                <Stat label="Bài trong HĐ có tác giả" value={`${fairness.conflicts}`} ok={fairness.conflicts === 0} hint="Tác giả không chấm bài mình" />
                <Stat label={level === "TRUONG" ? "Bài có người cùng khoa" : "Bài thiếu người chấm"} value={`${level === "TRUONG" ? plan.fairness.sameDepartmentConflicts : plan.fairness.underReviewed}`}
                  ok={(level === "TRUONG" ? plan.fairness.sameDepartmentConflicts : plan.fairness.underReviewed) === 0} />
              </div>
              {plan.warnings.length > 0 && (
                <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  {plan.warnings.map((w) => <li key={w} className="flex gap-1.5"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{w}</li>)}
                </ul>
              )}
              {fairness.invalid > 0 && <p role="alert" className="text-sm text-rose-700">{fairness.invalid} hội đồng chưa đủ 3 người hoặc thiếu Chủ tịch / Thư ký.</p>}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            {councils.map((council, ci) => (
              <Card key={council.key} className="border border-slate-200 bg-white shadow-xs">
                <CardHeader className="border-b border-slate-100 p-4">
                  <Input aria-label={`Tên hội đồng ${ci + 1}`} className="h-9 font-semibold" value={council.name}
                    onChange={(e) => setCouncils((all) => all.map((c, i) => i === ci ? { ...c, name: e.target.value } : c))} />
                  <p className="text-xs text-slate-500">{council.members.length} thành viên · {council.innovations.length} sáng kiến</p>
                </CardHeader>
                <CardContent className="space-y-4 p-4">
                  <Table>
                    <TableHeader><TableRow className="bg-slate-50">
                      <TableHead>Thành viên</TableHead><TableHead className="w-32">Vai trò</TableHead><TableHead className="w-32">Chuyển sang</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>{council.members.map((m) => (
                      <TableRow key={m.userId}>
                        <TableCell className="text-sm">{m.fullName}<span className="block text-xs text-slate-500">{m.departmentName ?? "—"}</span></TableCell>
                        <TableCell>
                          <Select value={m.role} onValueChange={(v) => setRole(ci, m.userId, v as CouncilMemberRole)}>
                            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>{(Object.keys(ROLE_LABEL) as CouncilMemberRole[]).map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Select value="" onValueChange={(v) => moveMember(ci, m.userId, Number(v))}>
                            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="—" /></SelectTrigger>
                            <SelectContent>{councils.map((c, ti) => ti !== ci && <SelectItem key={c.key} value={String(ti)}>Tiểu ban {ti + 1}</SelectItem>)}</SelectContent>
                          </Select>
                        </TableCell>
                      </TableRow>
                    ))}</TableBody>
                  </Table>
                  <Table>
                    <TableHeader><TableRow className="bg-slate-50">
                      <TableHead>Sáng kiến</TableHead><TableHead className="w-32">Chuyển sang</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {council.innovations.length === 0 && <TableRow><TableCell colSpan={2} className="text-center text-sm text-slate-500">Chưa có sáng kiến</TableCell></TableRow>}
                      {council.innovations.map((i) => (
                        <TableRow key={i.innovationId}>
                          <TableCell className="text-sm">{i.innovationName}
                            <span className="block text-xs text-slate-500">{i.departmentName ?? "—"} · {i.eligibleReviewers} người chấm hợp lệ</span>
                            {i.authorConflicts > 0 && <Badge variant="outline" className="mt-1 border-amber-300 bg-amber-50 text-amber-800">Có tác giả trong hội đồng</Badge>}
                            {i.sameDepartmentMembers > 0 && <Badge variant="outline" className="mt-1 border-slate-300 text-slate-700">{i.sameDepartmentMembers} người cùng khoa</Badge>}
                          </TableCell>
                          <TableCell>
                            <Select value="" onValueChange={(v) => moveInnovation(ci, i.innovationId, Number(v))}>
                              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="—" /></SelectTrigger>
                              <SelectContent>{councils.map((c, ti) => ti !== ci && <SelectItem key={c.key} value={String(ti)}>Tiểu ban {ti + 1}</SelectItem>)}</SelectContent>
                            </Select>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-100 p-4">
              <CardTitle className="text-base font-semibold">Bước 3 · Lịch làm việc chung và thành lập</CardTitle>
              <p className="text-sm text-slate-600">Bỏ trống để dùng giai đoạn chấm {level === "TRUONG" ? "cấp Trường" : "cấp Khoa"} của đợt
                {phase?.startDate ? ` (${new Date(phase.startDate).toLocaleDateString("vi-VN")} – ${phase.endDate ? new Date(phase.endDate).toLocaleDateString("vi-VN") : "…"})` : ""}.</p>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-4 p-4">
              <div className="space-y-1.5"><Label htmlFor="plan-start">Ngày bắt đầu</Label><Input id="plan-start" type="date" className={input} value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="plan-end">Ngày kết thúc</Label><Input id="plan-end" type="date" className={input} value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
              <Button className="bg-[#21409A] text-white" disabled={create.isPending || fairness.invalid > 0 || councils.some((c) => !c.name.trim())} onClick={() => create.mutate()}>
                {create.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Thành lập {councils.length} hội đồng
              </Button>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, hint, ok }: { label: string; value: string; hint?: string; ok?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${ok === false ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-slate-50"}`}>
      <p className="text-xs text-slate-600">{label}</p>
      <p className="text-xl font-semibold tabular-nums text-slate-900">{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
