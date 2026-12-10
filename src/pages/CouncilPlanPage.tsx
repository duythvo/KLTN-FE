import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CalendarDays, Loader2, Scale, Search, SlidersHorizontal, Users, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MESSAGES } from "@/constants/messages";
import { useAuth } from "@/context/AuthContext";
import { councilApi } from "@/features/councils/api";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import { useInnovationRoundDetail, useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { canCreateCouncil, isAdmin } from "@/lib/roleUtils";
import { getErrorMessage } from "@/lib/utils";
import type { CouncilMemberRole, CouncilPlanResponse, PlannedCouncil, ReviewCouncilLevel } from "@/services/council.types";

const ROLE_LABEL: Record<CouncilMemberRole, string> = { CHU_TICH: "Chủ tịch", THU_KY: "Thư ký", UY_VIEN: "Ủy viên" };
const input = "h-9 bg-white";
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "…");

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
 * Thành lập hội đồng: hệ thống chia giảng viên thành một hoặc nhiều hội đồng có số người và số bài tương đương
 * (CouncilPlanner ở backend); người dùng chỉnh người / bài giữa các hội đồng rồi tạo tất cả cùng lúc.
 */
export default function CouncilPlanPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const allowedLevels = (["KHOA", "TRUONG"] as const).filter((l) => canCreateCouncil(user, l));
  const requested: ReviewCouncilLevel = params.get("level")?.toUpperCase() === "TRUONG" ? "TRUONG" : "KHOA";
  const level: ReviewCouncilLevel = allowedLevels.includes(requested) ? requested : allowedLevels[0] ?? requested;
  const allowed = canCreateCouncil(user, level);
  const levelName = level === "TRUONG" ? "Trường" : "Khoa";

  const { rounds = [] } = useInnovationRounds({ page: 0, size: 100 });
  const { departments = [] } = useAllDepartments();
  const [roundId, setRoundId] = useState(params.get("roundId") ?? "");
  const [pickedDepartmentId, setDepartmentId] = useState(params.get("departmentId") ?? "");
  const [councilCount, setCouncilCount] = useState<number | "">("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [peopleFilter, setPeopleFilter] = useState("");
  const [plan, setPlan] = useState<CouncilPlanResponse | null>(null);
  const [councils, setCouncils] = useState<PlannedCouncil[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const { data: roundDetail } = useInnovationRoundDetail(roundId);
  const phase = roundDetail?.innovationPhases?.find((p) => p.phaseType === "SCORING" && p.reviewCouncilLevel === level);
  const [now] = useState(() => Date.now());
  const outsideWindow = !!phase?.startDate && (now < new Date(phase.startDate).getTime()
    || (!!phase.endDate && now > new Date(phase.endDate).setHours(23, 59, 59, 999)));

  // Quản trị viên khoa: mặc định khoa của mình
  const ownDepartmentId = level === "KHOA" && !isAdmin(user) && user?.departmentName
    ? departments.find((d) => d.departmentName === user.departmentName)?.id ?? "" : "";
  const departmentId = pickedDepartmentId || ownDepartmentId;

  const ready = !!roundId && (level === "TRUONG" || !!departmentId);
  // danh sách giảng viên chưa ngồi hội đồng cấp này trong đợt (gọi đề xuất với danh sách trống)
  const pool = useQuery({
    queryKey: ["council-candidates", level, roundId, level === "KHOA" ? departmentId : ""],
    queryFn: async () => (await councilApi.plan({ level, roundId, departmentId: level === "KHOA" ? departmentId : undefined, userIds: [] })).data.result,
    enabled: ready && allowed,
  });
  const suggest = useMutation({
    mutationFn: async () => (await councilApi.plan({
      level, roundId, departmentId: level === "KHOA" ? departmentId : undefined, userIds: [...picked],
      councilCount: councilCount === "" ? undefined : councilCount,
    })).data.result,
    onSuccess: (result) => { setPlan(result); setCouncils(result.councils); },
    onError: (error) => toast.error(getErrorMessage(error, MESSAGES.COUNCIL.PLAN_FAILED)),
  });

  const create = useMutation({
    mutationFn: async () => (await councilApi.createBatch({
      level, roundId, departmentId: level === "KHOA" ? departmentId : undefined,
      startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`).toISOString() : phase?.startDate,
      endDate: endDate ? new Date(`${endDate}T23:59:59.999Z`).toISOString() : phase?.endDate,
      councils: councils.map((c) => ({ name: c.name.trim(), members: c.members.map((m) => ({ userId: m.userId, role: m.role })), innovationIds: c.innovations.map((i) => i.innovationId) })),
    })).data.result,
    onSuccess: () => {
      toast.success(MESSAGES.COUNCIL.CREATE_SUCCESS);
      navigate(level === "TRUONG" ? "/university/councils" : "/faculty/councils");
    },
    onError: (error) => toast.error(getErrorMessage(error, MESSAGES.COUNCIL.CREATE_FAILED)),
  });

  // tác giả + đồng tác giả của từng sáng kiến (để tính lại xung đột khi đổi người / bài giữa các hội đồng)
  const authoredBy = useMemo(() => new Map((plan?.councils ?? []).flatMap((c) => c.innovations)
    .map((i) => [i.innovationId, new Set(i.authorIds)] as const)), [plan]);
  const fairness = fairnessOf(councils, authoredBy);

  const candidates = pool.data?.candidates ?? [];
  const seated = new Set(councils.flatMap((c) => c.members.map((m) => m.userId)));
  const unassigned = candidates.filter((c) => !seated.has(c.userId));
  const reset = () => { setPlan(null); setCouncils([]); setPicked(new Set()); };
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const shownCandidates = peopleFilter ? candidates.filter((c) => plain(c.fullName).includes(plain(peopleFilter))) : candidates;

  const edit = (change: (next: PlannedCouncil[]) => void) => setCouncils((all) => {
    const next = all.map((c) => ({ ...c, members: [...c.members], innovations: [...c.innovations] }));
    change(next);
    return next;
  });
  const moveMember = (from: number, userId: string, to: number) => edit((next) => {
    const [member] = next[from].members.splice(next[from].members.findIndex((m) => m.userId === userId), 1);
    next[to].members.push({ ...member, role: "UY_VIEN" });
  });
  const removeMember = (ci: number, userId: string) => edit((next) => { next[ci].members = next[ci].members.filter((m) => m.userId !== userId); });
  const addMember = (ci: number, userId: string) => edit((next) => {
    const c = candidates.find((x) => x.userId === userId);
    if (c && !next.some((k) => k.members.some((m) => m.userId === userId)))
      next[ci].members.push({ userId: c.userId, fullName: c.fullName, personalId: c.personalId, departmentName: c.departmentName, role: "UY_VIEN", sheets: 0 });
  });
  const setRole = (ci: number, userId: string, role: CouncilMemberRole) => setCouncils((all) => all.map((c, i) => i !== ci ? c : {
    ...c, members: c.members.map((m) => m.userId === userId ? { ...m, role } : role !== "UY_VIEN" && m.role === role ? { ...m, role: "UY_VIEN" } : m),
  }));
  const moveInnovation = (from: number, innovationId: string, to: number) => edit((next) => {
    const [item] = next[from].innovations.splice(next[from].innovations.findIndex((i) => i.innovationId === innovationId), 1);
    next[to].innovations.push(item);
  });

  if (!allowed) return <p role="alert" className="rounded-xl border bg-white p-6 text-red-700">Bạn không có quyền thành lập hội đồng cấp này.</p>;
  const sameDeptOrUnder = level === "TRUONG" ? plan?.fairness.sameDepartmentConflicts ?? 0 : plan?.fairness.underReviewed ?? 0;

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Hội đồng Thẩm định", href: level === "TRUONG" ? "/university/councils" : "/faculty/councils" }, { label: "Thành lập hội đồng" }]}
        title={`Thành lập hội đồng cấp ${levelName}`}
        actions={<Button variant="outline" size="sm" onClick={() => navigate(-1)} className="h-8 gap-1 text-xs"><ArrowLeft className="h-4 w-4" />Quay lại</Button>}
      />

      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardContent className="space-y-4 p-4">
          <SectionHeader icon={SlidersHorizontal} title="Tham số" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5 lg:col-span-2">
              <Label>Đợt</Label>
              <Select value={roundId} onValueChange={(v) => { setRoundId(v); reset(); }}>
                <SelectTrigger className={input}><SelectValue placeholder="Chọn đợt" /></SelectTrigger>
                <SelectContent>{rounds.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {level === "KHOA" && (
              <div className="space-y-1.5">
                <Label>Khoa</Label>
                <Select value={departmentId} onValueChange={(v) => { setDepartmentId(v); reset(); }} disabled={!!ownDepartmentId}>
                  <SelectTrigger className={input}><SelectValue placeholder="Chọn khoa" /></SelectTrigger>
                  <SelectContent>{departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.departmentName}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {ready && (
        <Card className="border border-slate-200 bg-white shadow-xs">
          <CardContent className="space-y-3 p-4">
            <SectionHeader icon={Users} title={<>Giảng viên <Badge variant="outline" className="ml-1 border-slate-200 bg-slate-50 font-normal text-slate-600">Chưa ngồi hội đồng {levelName}</Badge></>}
              actions={<>
                <span className="text-sm text-slate-600">Đã chọn <b className="tabular-nums">{picked.size}</b>/{candidates.length}</span>
                <Button variant="ghost" size="sm" onClick={() => setPicked(new Set(candidates.map((c) => c.userId)))}>Chọn tất cả</Button>
                <Button variant="ghost" size="sm" onClick={() => setPicked(new Set())} disabled={picked.size === 0}>Bỏ chọn</Button>
              </>} />
            {pool.isLoading ? <p role="status" className="text-sm text-slate-500">Đang tải…</p> : (
              <>
                {(pool.data?.warnings ?? []).map((w) => <p key={w} className="flex items-center gap-1.5 text-sm text-amber-700"><AlertTriangle className="h-4 w-4" />{w}</p>)}
                <div className="relative max-w-sm">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
                  <Input aria-label="Tìm giảng viên" placeholder="Tìm giảng viên" className="h-9 pl-8" value={peopleFilter} onChange={(e) => setPeopleFilter(e.target.value)} />
                </div>
                <div className="grid max-h-72 gap-1.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                  {shownCandidates.map((c) => (
                    <label key={c.userId} className="flex items-center gap-2 rounded-md border border-slate-200 px-2 py-1.5 text-sm">
                      <input type="checkbox" checked={picked.has(c.userId)} onChange={() => toggle(c.userId)} />
                      <span className="flex-1 truncate">{c.fullName}<span className="block text-xs text-slate-500">{c.departmentName ?? "—"}</span></span>
                      {c.authored > 0 && <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">{c.authored} SK</Badge>}
                    </label>
                  ))}
                </div>
              </>
            )}
            <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="plan-count">Số hội đồng</Label>
                <Input id="plan-count" type="number" min={1} placeholder="Tự đề xuất" className={`${input} w-32`} value={councilCount}
                  onChange={(e) => setCouncilCount(e.target.value === "" ? "" : Math.max(1, Number(e.target.value)))} />
              </div>
              <Button className="bg-[#21409A] text-white" disabled={picked.size < 3 || suggest.isPending} onClick={() => suggest.mutate()}>
                {suggest.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}{plan ? "Đề xuất lại" : "Đề xuất"}
              </Button>
              {picked.size < 3 && <p className="text-sm text-slate-500">Cần ít nhất 3 giảng viên chưa ngồi hội đồng.</p>}
            </div>
            {outsideWindow && <p role="alert" className="flex items-center gap-1.5 text-sm text-amber-700"><AlertTriangle className="h-4 w-4" />Ngoài thời gian chấm cấp {levelName} của đợt.</p>}
          </CardContent>
        </Card>
      )}

      {plan && (
        <>
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardContent className="space-y-3 p-4">
              <SectionHeader icon={Scale} title="Phương án" />
              <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
                <Stat label="Hội đồng" value={`${councils.length}`} hint={`Đề xuất: ${plan.suggestedCouncilCount}`} />
                <Stat label="Sáng kiến / HĐ" value={`${fairness.minLoad} – ${fairness.maxLoad}`} ok={fairness.maxLoad - fairness.minLoad <= 1} hint={`Tổng: ${plan.innovationCount}`} />
                <Stat label="Phiếu / người" value={`${fairness.minSheets} – ${fairness.maxSheets}`} ok={fairness.maxSheets - fairness.minSheets <= 1} />
                <Stat label="Bài có tác giả trong HĐ" value={`${fairness.conflicts}`} ok={fairness.conflicts === 0} />
                <Stat label={level === "TRUONG" ? "Bài có người cùng khoa" : "Bài thiếu người chấm"} value={`${sameDeptOrUnder}`} ok={sameDeptOrUnder === 0} />
              </div>
              {plan.warnings.length > 0 && (
                <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
                  {plan.warnings.map((w) => <li key={w} className="flex gap-1.5"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{w}</li>)}
                </ul>
              )}
              {fairness.invalid > 0 && <p role="alert" className="text-sm text-red-600">{fairness.invalid} hội đồng chưa đủ 3 người hoặc thiếu Chủ tịch / Thư ký.</p>}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            {councils.map((council, ci) => (
              <Card key={council.key} className="border border-slate-200 bg-white shadow-xs">
                <CardContent className="space-y-4 p-4">
                  <div className="space-y-1">
                    <Input aria-label={`Tên hội đồng ${ci + 1}`} className="h-9 font-semibold" value={council.name}
                      onChange={(e) => setCouncils((all) => all.map((c, i) => i === ci ? { ...c, name: e.target.value } : c))} />
                    <p className="text-xs text-slate-500">{council.members.length} thành viên · {council.innovations.length} sáng kiến</p>
                  </div>
                  <Table>
                    <TableHeader><TableRow className="bg-slate-50">
                      <TableHead>Thành viên</TableHead><TableHead className="w-36">Vai trò</TableHead><TableHead className="w-28">Chuyển sang</TableHead><TableHead className="w-10" />
                    </TableRow></TableHeader>
                    <TableBody>{council.members.map((m) => (
                      <TableRow key={m.userId}>
                        <TableCell className="text-sm">{m.fullName}<span className="block text-xs text-slate-500">{m.departmentName ?? "—"}</span></TableCell>
                        <TableCell>
                          <Select value={m.role} onValueChange={(v) => setRole(ci, m.userId, v as CouncilMemberRole)}>
                            <SelectTrigger className="h-8 text-xs" aria-label={`Vai trò ${m.fullName}`}><SelectValue /></SelectTrigger>
                            <SelectContent>{(Object.keys(ROLE_LABEL) as CouncilMemberRole[]).map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Select value="" onValueChange={(v) => moveMember(ci, m.userId, Number(v))} disabled={councils.length < 2}>
                            <SelectTrigger className="h-8 text-xs" aria-label={`Chuyển ${m.fullName}`}><SelectValue placeholder="—" /></SelectTrigger>
                            <SelectContent>{councils.map((c, ti) => ti !== ci && <SelectItem key={c.key} value={String(ti)}>Tiểu ban {ti + 1}</SelectItem>)}</SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-red-600" aria-label={`Gỡ ${m.fullName}`} onClick={() => removeMember(ci, m.userId)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}</TableBody>
                  </Table>
                  <SearchableSelect value="" onChange={(v) => v && addMember(ci, v)} disabled={unassigned.length === 0}
                    placeholder={unassigned.length ? "Thêm thành viên" : "Không còn người chưa xếp"} searchPlaceholder="Tìm giảng viên"
                    options={unassigned.map((c) => ({ value: c.userId, label: c.fullName, sublabel: c.departmentName ?? undefined }))} />
                  <Table>
                    <TableHeader><TableRow className="bg-slate-50">
                      <TableHead>Sáng kiến</TableHead><TableHead className="w-32">Chuyển sang</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {council.innovations.length === 0 && <TableRow><TableCell colSpan={2} className="text-center text-sm text-slate-500">Chưa có sáng kiến</TableCell></TableRow>}
                      {council.innovations.map((i) => (
                        <TableRow key={i.innovationId}>
                          <TableCell className="text-sm">{i.innovationName}
                            <span className="block text-xs text-slate-500">{i.departmentName ?? "—"} · {i.eligibleReviewers} người chấm</span>
                            {i.authorConflicts > 0 && <Badge variant="outline" className="mt-1 border-amber-200 bg-amber-50 text-amber-700">Có tác giả</Badge>}
                            {i.sameDepartmentMembers > 0 && <Badge variant="outline" className="mt-1 border-slate-200 bg-slate-50 text-slate-700">{i.sameDepartmentMembers} cùng khoa</Badge>}
                          </TableCell>
                          <TableCell>
                            <Select value="" onValueChange={(v) => moveInnovation(ci, i.innovationId, Number(v))} disabled={councils.length < 2}>
                              <SelectTrigger className="h-8 text-xs" aria-label={`Chuyển ${i.innovationName}`}><SelectValue placeholder="—" /></SelectTrigger>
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
            <CardContent className="space-y-3 p-4">
              <SectionHeader icon={CalendarDays} title="Lịch làm việc" />
              <div className="flex flex-wrap items-end gap-4">
                <div className="space-y-1.5"><Label htmlFor="plan-start">Ngày bắt đầu</Label><Input id="plan-start" type="date" className={input} value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor="plan-end">Ngày kết thúc</Label><Input id="plan-end" type="date" className={input} value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
                <Button className="bg-[#21409A] text-white" disabled={create.isPending || councils.length === 0 || fairness.invalid > 0 || councils.some((c) => !c.name.trim())} onClick={() => create.mutate()}>
                  {create.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Tạo {councils.length} hội đồng
                </Button>
              </div>
              {phase?.startDate && <p className="text-xs text-slate-500">Để trống: theo giai đoạn chấm {day(phase.startDate)} – {day(phase.endDate)}.</p>}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, hint, ok }: { label: string; value: string; hint?: string; ok?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${ok === false ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50"}`}>
      <p className="text-xs text-slate-600">{label}</p>
      <p className="text-xl font-semibold tabular-nums text-slate-900">{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
