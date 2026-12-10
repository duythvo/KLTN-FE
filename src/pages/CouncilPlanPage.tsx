import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CalendarDays, Check, LayoutGrid, Loader2, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlanBoard } from "@/features/councils/components/PlanBoard";
import { MESSAGES } from "@/constants/messages";
import { useAuth } from "@/context/AuthContext";
import { councilApi } from "@/features/councils/api";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import { useInnovationRoundDetail, useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { canCreateCouncil, isAdmin } from "@/lib/roleUtils";
import { getErrorMessage } from "@/lib/utils";
import type { CouncilMemberRole, CouncilPlanResponse, PlannedCouncil, ReviewCouncilLevel } from "@/services/council.types";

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
 * Thành lập hội đồng — 3 bước: (1) chọn giảng viên: hệ thống đề xuất số hội đồng theo tổng sáng kiến (≤ 10 bài / hội đồng)
 * và chọn sẵn người, ưu tiên người không có sáng kiến; (2) sắp xếp: hệ thống chia đều người và bài, tránh hội đồng có tác giả
 * (CouncilPlanner ở backend), người dùng kéo thả để chỉnh; (3) đặt lịch rồi tạo tất cả cùng lúc.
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
  // lần đầu tải danh sách của đợt / khoa: chọn sẵn người và số hội đồng theo đề xuất (người dùng sửa tuỳ ý)
  const poolKey = `${level}|${roundId}|${departmentId}`;
  const [seeded, setSeeded] = useState("");
  if (pool.data && seeded !== poolKey) {
    setSeeded(poolKey);
    setPicked(new Set(pool.data.suggestedUserIds ?? []));
    setCouncilCount(pool.data.suggestedCouncilCount || "");
  }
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

  // người không có sáng kiến lên trước (ưu tiên chọn để tránh trùng tác giả)
  const candidates = useMemo(() => [...(pool.data?.candidates ?? [])].sort((a, b) => Number(a.authored > 0) - Number(b.authored > 0)), [pool.data]);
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
  const rename = (ci: number, name: string) => setCouncils((all) => all.map((c, i) => i === ci ? { ...c, name } : c));
  const setRole = (ci: number, userId: string, role: CouncilMemberRole) => setCouncils((all) => all.map((c, i) => i !== ci ? c : {
    ...c, members: c.members.map((m) => m.userId === userId ? { ...m, role } : role !== "UY_VIEN" && m.role === role ? { ...m, role: "UY_VIEN" } : m),
  }));
  const moveInnovation = (from: number, innovationId: string, to: number) => edit((next) => {
    const [item] = next[from].innovations.splice(next[from].innovations.findIndex((i) => i.innovationId === innovationId), 1);
    next[to].innovations.push(item);
  });

  if (!allowed) return <p role="alert" className="rounded-xl border bg-white p-6 text-red-700">Bạn không có quyền thành lập hội đồng cấp này.</p>;
  const checks = [
    { label: "Số bài lệch ≤ 1", ok: fairness.maxLoad - fairness.minLoad <= 1, title: `Mỗi hội đồng ${fairness.minLoad}–${fairness.maxLoad} bài; mỗi người ${fairness.minSheets}–${fairness.maxSheets} phiếu` },
    { label: "Không có tác giả trong hội đồng", ok: fairness.conflicts === 0, title: `${fairness.conflicts} bài nằm trong hội đồng có tác giả (tác giả không chấm bài mình)` },
    { label: "Đủ Chủ tịch, Thư ký, ≥ 3 người", ok: fairness.invalid === 0, title: `${fairness.invalid} hội đồng chưa hợp lệ` },
  ];
  const step = plan ? 2 : ready ? 1 : 0;
  const innovationCount = pool.data?.innovationCount ?? 0;

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Hội đồng Thẩm định", href: level === "TRUONG" ? "/university/councils" : "/faculty/councils" }, { label: "Thành lập hội đồng" }]}
        title={`Thành lập hội đồng cấp ${levelName}`}
        actions={<Button variant="outline" size="sm" onClick={() => navigate(-1)} className="h-8 gap-1 text-xs"><ArrowLeft className="h-4 w-4" />Quay lại</Button>}
      />

      <ol aria-label="Các bước" className="flex flex-wrap items-center gap-2 text-sm">
        {["Chọn giảng viên", "Sắp xếp", "Lịch và tạo"].map((label, i) => {
          const done = i < step, current = i === step || (i === 2 && step === 2);
          return (
            <li key={label} aria-current={current ? "step" : undefined}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 ${done && !current ? "border-emerald-200 bg-emerald-50 text-emerald-700" : current ? "border-[#21409A]/30 bg-blue-50 text-[#21409A]" : "border-slate-200 bg-white text-slate-500"}`}>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-semibold">{done && !current ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
              {label}
            </li>
          );
        })}
      </ol>

      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardContent className="space-y-4 p-4">
          <SectionHeader icon={Users} title="1. Chọn giảng viên"
            actions={ready && candidates.length > 0 ? <>
              <span className="text-sm text-slate-600">Đã chọn <b className="tabular-nums">{picked.size}</b>/{candidates.length}</span>
              <Button variant="ghost" size="sm" onClick={() => setPicked(new Set(candidates.map((c) => c.userId)))}>Chọn tất cả</Button>
              <Button variant="ghost" size="sm" onClick={() => setPicked(new Set())} disabled={picked.size === 0}>Bỏ chọn</Button>
            </> : undefined} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

          {ready && (pool.isLoading ? <p role="status" className="text-sm text-slate-500">Đang tải…</p> : <>
            <p className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-slate-700">
              <b className="tabular-nums">{innovationCount}</b> sáng kiến → đề xuất <b className="tabular-nums">{pool.data?.suggestedCouncilCount ?? 1}</b> hội đồng
              <span className="text-slate-500"> · đã chọn sẵn giảng viên, ưu tiên người không có sáng kiến</span>
            </p>
            {(pool.data?.warnings ?? []).filter((w) => !w.startsWith("Đề xuất ")).map((w) => (
              <p key={w} className="flex items-center gap-1.5 text-sm text-amber-700"><AlertTriangle className="h-4 w-4" />{w}</p>
            ))}
            <div className="relative max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
              <Input aria-label="Tìm giảng viên" placeholder="Tìm giảng viên" className="h-9 pl-8" value={peopleFilter} onChange={(e) => setPeopleFilter(e.target.value)} />
            </div>
            <div className="grid max-h-72 gap-1.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
              {shownCandidates.map((c) => (
                <label key={c.userId} className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm ${picked.has(c.userId) ? "border-[#21409A]/30 bg-blue-50/50" : "border-slate-200"}`}>
                  <input type="checkbox" checked={picked.has(c.userId)} onChange={() => toggle(c.userId)} />
                  <span className="flex-1 truncate">{c.fullName}<span className="block text-xs text-slate-500">{c.departmentName ?? "—"}</span></span>
                  {c.authored > 0 && <Badge variant="outline" className="shrink-0 border-amber-200 bg-amber-50 text-amber-700" title={`${c.authored} sáng kiến trong đợt`}>Có sáng kiến</Badge>}
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="plan-count">Số hội đồng</Label>
                <Input id="plan-count" type="number" min={1} placeholder="Tự đề xuất" className={`${input} w-32`} value={councilCount}
                  onChange={(e) => setCouncilCount(e.target.value === "" ? "" : Math.max(1, Number(e.target.value)))} />
              </div>
              <Button className="bg-[#21409A] text-white" disabled={picked.size < 3 || suggest.isPending} onClick={() => suggest.mutate()}>
                {suggest.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}{plan ? "Chia lại" : "Chia hội đồng"}
              </Button>
              {picked.size < 3 && <p className="text-sm text-slate-500">Chọn ít nhất 3 giảng viên.</p>}
            </div>
            {outsideWindow && <p role="alert" className="flex items-center gap-1.5 text-sm text-amber-700"><AlertTriangle className="h-4 w-4" />Ngoài thời gian chấm cấp {levelName} của đợt.</p>}
          </>)}
        </CardContent>
      </Card>

      {plan && (
        <>
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardContent className="space-y-3 p-4">
              <SectionHeader icon={LayoutGrid} title="2. Sắp xếp" />
              <div className="flex flex-wrap gap-2">
                {checks.map((c) => (
                  <span key={c.label} title={c.title}
                    className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${c.ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-300 bg-amber-50 text-amber-800"}`}>
                    {c.ok ? <Check className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}{c.label}
                  </span>
                ))}
              </div>
              {plan.warnings.length > 0 && (
                <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
                  {plan.warnings.map((w) => <li key={w} className="flex gap-1.5"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{w}</li>)}
                </ul>
              )}
              <p className="text-xs text-slate-500">Kéo thẻ sang hội đồng khác để chuyển; nút ⋯ để đổi vai trò.</p>
              <PlanBoard councils={councils} authoredBy={authoredBy}
                addOptions={unassigned.map((c) => ({ value: c.userId, label: c.fullName, sublabel: c.departmentName ?? undefined }))}
                onRename={rename} onMoveMember={moveMember} onMoveInnovation={moveInnovation} onSetRole={setRole}
                onRemoveMember={removeMember} onAddMember={addMember} />
            </CardContent>
          </Card>

          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardContent className="space-y-3 p-4">
              <SectionHeader icon={CalendarDays} title="3. Lịch và tạo" />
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
