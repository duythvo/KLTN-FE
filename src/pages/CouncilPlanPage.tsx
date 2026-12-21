import { useMemo, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { pageCrumbs, pageTitle } from "@/constants/navigation";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarDays, Check, Loader2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MultiSelectList } from "@/components/ui/multi-select";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlanBoard } from "@/features/councils/components/PlanBoard";
import { MESSAGES } from "@/constants/messages";
import { useAuth } from "@/context/AuthContext";
import { councilApi } from "@/features/councils/api";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import { useInnovationRoundDetail, useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { canCreateCouncil, isAdmin } from "@/lib/roleUtils";
import { getErrorMessage } from "@/lib/utils";
import type {
  CouncilMemberRole,
  CouncilPlanResponse,
  PlannedCouncil,
  ReviewCouncilLevel,
} from "@/services/council.types";
import { draftKey, readDraft, useAutoSaveDraft } from "@/lib/localDraft";
import { DraftRestoredNote } from "@/components/common/DraftRestoredNote";

interface PlanDraft {
  roundId: string;
  departmentId: string;
  councilCount: number | "";
  picked: string[];
  step: "people" | "plan";
  plan: CouncilPlanResponse | null;
  councils: PlannedCouncil[];
  startDate: string;
  endDate: string;
  seeded: string;
}

const input = "h-9 bg-white";
const shortDay = (ymd: string) => (ymd ? ymd.split("-").reverse().join("/") : "");
const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "…");

/** Chỉ số công bằng tính lại trên máy sau khi người dùng đổi thành viên / sáng kiến giữa các hội đồng. */
function fairnessOf(councils: PlannedCouncil[], authoredBy: Map<string, Set<string>>) {
  const loads = councils.map((c) => c.innovations.length);
  const sheets = councils.flatMap((c) =>
    c.members.map((m) => c.innovations.filter((i) => !authoredBy.get(i.innovationId)?.has(m.userId)).length),
  );
  const conflicts = councils.reduce(
    (n, c) =>
      n + c.innovations.filter((i) => c.members.some((m) => authoredBy.get(i.innovationId)?.has(m.userId))).length,
    0,
  );
  return {
    minLoad: loads.length ? Math.min(...loads) : 0,
    maxLoad: loads.length ? Math.max(...loads) : 0,
    minSheets: sheets.length ? Math.min(...sheets) : 0,
    maxSheets: sheets.length ? Math.max(...sheets) : 0,
    conflicts,
    invalid: councils.filter(
      (c) =>
        c.members.length < 3 ||
        !c.members.some((m) => m.role === "CHU_TICH") ||
        !c.members.some((m) => m.role === "THU_KY"),
    ).length,
  };
}

/**
 * Thành lập hội đồng — 2 tab: "Chọn giảng viên" và "Tinh chỉnh hội đồng" (mở sau khi chia). Các bước: (1) chọn giảng viên: hệ thống đề xuất số hội đồng theo tổng sáng kiến (≤ 10 bài / hội đồng)
 * và chọn sẵn người, ưu tiên người không có sáng kiến; (2) sắp xếp: hệ thống chia đều người và bài, tránh hội đồng có tác giả
 * (CouncilPlanner ở backend), người dùng kéo thả để chỉnh; (3) đặt lịch rồi tạo tất cả cùng lúc.
 */
export default function CouncilPlanPage() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const allowedLevels = (["KHOA", "TRUONG"] as const).filter((l) => canCreateCouncil(user, l));
  const requested: ReviewCouncilLevel = params.get("level")?.toUpperCase() === "TRUONG" ? "TRUONG" : "KHOA";
  const level: ReviewCouncilLevel = allowedLevels.includes(requested) ? requested : (allowedLevels[0] ?? requested);
  const allowed = canCreateCouncil(user, level);
  const levelName = level === "TRUONG" ? "Trường" : "Khoa";

  const { rounds = [] } = useInnovationRounds({ page: 0, size: 100 });
  const { departments = [] } = useAllDepartments();
  // đang lập dở (chọn người, phương án) lưu ở trình duyệt: rời trang rồi quay lại vẫn còn; xoá khi tạo xong
  const localKey = draftKey(user?.id, `council-plan:${level}`);
  const [restored, setRestored] = useState(() => readDraft<PlanDraft>(localKey));
  const start = params.get("roundId") ? undefined : restored?.value;
  const [roundId, setRoundId] = useState(params.get("roundId") ?? start?.roundId ?? "");
  // chưa chọn đợt: lấy sẵn đợt đang hoạt động
  const activeRoundId = rounds.find((r) => r.innovationRoundStatus === "ACTIVE")?.id;
  if (!roundId && activeRoundId) setRoundId(activeRoundId);
  const [pickedDepartmentId, setDepartmentId] = useState(params.get("departmentId") ?? start?.departmentId ?? "");
  const [councilCount, setCouncilCount] = useState<number | "">(start?.councilCount ?? "");
  const [picked, setPicked] = useState<Set<string>>(() => new Set(start?.picked ?? []));
  const [peopleDept, setPeopleDept] = useState("ALL");
  const [peopleKind, setPeopleKind] = useState<"ALL" | "FREE" | "AUTHOR">("ALL");
  const [plan, setPlan] = useState<CouncilPlanResponse | null>(start?.plan ?? null);
  const [step, setStep] = useState<"people" | "plan">(start?.step ?? "people");
  const [councils, setCouncils] = useState<PlannedCouncil[]>(start?.councils ?? []);
  const [startDate, setStartDate] = useState(start?.startDate ?? "");
  const [endDate, setEndDate] = useState(start?.endDate ?? "");
  const { data: roundDetail } = useInnovationRoundDetail(roundId);
  const phase = roundDetail?.innovationPhases?.find((p) => p.phaseType === "SCORING" && p.reviewCouncilLevel === level);
  const [now] = useState(() => Date.now());
  const outsideWindow =
    !!phase?.startDate &&
    (now < new Date(phase.startDate).getTime() ||
      (!!phase.endDate && now > new Date(phase.endDate).setHours(23, 59, 59, 999)));

  // Quản trị viên khoa: mặc định khoa của mình
  const ownDepartmentId =
    level === "KHOA" && !isAdmin(user) && user?.departmentName
      ? (departments.find((d) => d.departmentName === user.departmentName)?.id ?? "")
      : "";
  const departmentId = pickedDepartmentId || ownDepartmentId;

  const ready = !!roundId && (level === "TRUONG" || !!departmentId);
  // danh sách giảng viên chưa ngồi hội đồng cấp này trong đợt (gọi đề xuất với danh sách trống)
  const pool = useQuery({
    queryKey: ["council-candidates", level, roundId, level === "KHOA" ? departmentId : ""],
    queryFn: async () =>
      (
        await councilApi.plan({
          level,
          roundId,
          departmentId: level === "KHOA" ? departmentId : undefined,
          userIds: [],
        })
      ).data.result,
    enabled: ready && allowed,
  });
  // lần đầu tải danh sách của đợt / khoa: chọn sẵn người và số hội đồng theo đề xuất (người dùng sửa tuỳ ý)
  const poolKey = `${level}|${roundId}|${departmentId}`;
  const [seeded, setSeeded] = useState(start?.seeded ?? "");
  const discardLocal = useAutoSaveDraft<PlanDraft>(
    localKey,
    {
      roundId,
      departmentId: pickedDepartmentId,
      councilCount,
      picked: [...picked],
      step,
      plan,
      councils,
      startDate,
      endDate,
      seeded,
    },
    { enabled: allowed, isEmpty: (d) => !d.roundId || (d.step === "people" && !d.plan) },
  );
  const startOver = () => {
    discardLocal();
    setRestored(null);
    setPicked(new Set());
    setCouncilCount("");
    setPlan(null);
    setStep("people");
    setCouncils([]);
    setStartDate("");
    setEndDate("");
    setSeeded("");
  };
  if (pool.data && seeded !== poolKey) {
    setSeeded(poolKey);
    setPicked(new Set(pool.data.suggestedUserIds ?? []));
    setCouncilCount(pool.data.suggestedCouncilCount || "");
  }
  const suggest = useMutation({
    mutationFn: async () =>
      (
        await councilApi.plan({
          level,
          roundId,
          departmentId: level === "KHOA" ? departmentId : undefined,
          userIds: [...picked],
          councilCount: councilCount === "" ? undefined : councilCount,
        })
      ).data.result,
    onSuccess: (result) => {
      setPlan(result);
      setCouncils(result.councils);
      setStep("plan");
    },
    onError: (error) => toast.error(getErrorMessage(error, MESSAGES.COUNCIL.PLAN_FAILED)),
  });

  const create = useMutation({
    mutationFn: async () =>
      (
        await councilApi.createBatch({
          level,
          roundId,
          departmentId: level === "KHOA" ? departmentId : undefined,
          startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`).toISOString() : phase?.startDate,
          endDate: endDate ? new Date(`${endDate}T23:59:59.999Z`).toISOString() : phase?.endDate,
          councils: councils.map((c) => ({
            name: c.name.trim(),
            members: c.members.map((m) => ({ userId: m.userId, role: m.role })),
            innovationIds: c.innovations.map((i) => i.innovationId),
          })),
          // bài đã gỡ khỏi phương án: máy chủ không tự chia khi tạo (thêm sau ở trang hội đồng)
          heldInnovationIds: unassignedInnovations.map((i) => i.innovationId),
        })
      ).data.result,
    onSuccess: async () => {
      // danh sách hội đồng (Khoa / Trường) phải thấy ngay hội đồng vừa tạo
      await cache.invalidateQueries({ queryKey: ["councils"] });
      discardLocal();
      toast.success(MESSAGES.COUNCIL.CREATE_SUCCESS);
      navigate(level === "TRUONG" ? "/university/councils" : "/faculty/councils");
    },
    onError: (error) => toast.error(getErrorMessage(error, MESSAGES.COUNCIL.CREATE_FAILED)),
  });

  // tác giả + đồng tác giả của từng sáng kiến (để tính lại xung đột khi đổi người / bài giữa các hội đồng)
  const authoredBy = useMemo(
    () =>
      new Map(
        (plan?.councils ?? [])
          .flatMap((c) => c.innovations)
          .map((i) => [i.innovationId, new Set(i.authorIds)] as const),
      ),
    [plan],
  );
  const fairness = fairnessOf(councils, authoredBy);

  // người không có sáng kiến lên trước (ưu tiên chọn để tránh trùng tác giả)
  const candidates = useMemo(
    () => [...(pool.data?.candidates ?? [])].sort((a, b) => Number(a.authored > 0) - Number(b.authored > 0)),
    [pool.data],
  );
  const seated = new Set(councils.flatMap((c) => c.members.map((m) => m.userId)));
  const unassigned = candidates.filter((c) => !seated.has(c.userId));
  const reset = () => {
    setPlan(null);
    setCouncils([]);
    setPicked(new Set());
  };
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  // lọc trước khi chọn (cấp Trường: danh sách cả trường rất dài) — "Chọn tất cả" trong ô chọn chỉ lấy người đang lọc
  const departmentsInPool = [...new Set(candidates.map((c) => c.departmentName).filter((d): d is string => !!d))].sort(
    (a, b) => a.localeCompare(b, "vi"),
  );
  const passes = (dept?: string | null, authored = 0) =>
    (peopleDept === "ALL" || dept === peopleDept) &&
    (peopleKind === "ALL" || (peopleKind === "FREE" ? authored === 0 : authored > 0));
  // người đã ngồi hội đồng khác: vẫn hiện trong ô chọn nhưng mờ, ghi rõ hội đồng nào
  const peopleOptions = [
    ...candidates
      .filter((c) => passes(c.departmentName, c.authored))
      .map((c) => ({
        value: c.userId,
        label: c.fullName,
        sublabel: c.departmentName ?? undefined,
        badge: c.authored > 0 ? "Có sáng kiến" : undefined,
      })),
    ...(peopleKind === "ALL"
      ? (pool.data?.seated ?? [])
          .filter((s) => peopleDept === "ALL" || s.departmentName === peopleDept)
          .map((s) => ({ value: s.userId, label: s.fullName, sublabel: `Đã ngồi: ${s.councilName}`, disabled: true }))
      : []),
  ];
  const pickedPeople = candidates.filter((c) => picked.has(c.userId));

  const edit = (change: (next: PlannedCouncil[]) => void) =>
    setCouncils((all) => {
      const next = all.map((c) => ({ ...c, members: [...c.members], innovations: [...c.innovations] }));
      change(next);
      return next;
    });
  const moveMember = (from: number, userId: string, to: number) =>
    edit((next) => {
      const [member] = next[from].members.splice(
        next[from].members.findIndex((m) => m.userId === userId),
        1,
      );
      next[to].members.push({ ...member, role: "UY_VIEN" });
    });
  const removeMember = (ci: number, userId: string) =>
    edit((next) => {
      next[ci].members = next[ci].members.filter((m) => m.userId !== userId);
    });
  const addMembers = (ci: number, userIds: string[]) =>
    edit((next) => {
      for (const userId of userIds) {
        const c = candidates.find((x) => x.userId === userId);
        if (c && !next.some((k) => k.members.some((m) => m.userId === userId)))
          next[ci].members.push({
            userId: c.userId,
            fullName: c.fullName,
            personalId: c.personalId,
            departmentName: c.departmentName,
            role: "UY_VIEN",
            sheets: 0,
          });
      }
    });
  // mọi sáng kiến của phương án (lúc chia); bài gỡ khỏi hội đồng nằm ở "chưa xếp" để thêm lại vào hội đồng khác
  const allInnovations = useMemo(() => (plan?.councils ?? []).flatMap((c) => c.innovations), [plan]);
  const placed = new Set(councils.flatMap((c) => c.innovations.map((i) => i.innovationId)));
  const unassignedInnovations = allInnovations.filter((i) => !placed.has(i.innovationId));
  const addInnovations = (ci: number, ids: string[]) =>
    edit((next) => {
      for (const id of ids) {
        const item = allInnovations.find((i) => i.innovationId === id);
        if (item && !next.some((k) => k.innovations.some((i) => i.innovationId === id)))
          next[ci].innovations.push(item);
      }
    });
  const removeInnovation = (ci: number, id: string) =>
    edit((next) => {
      next[ci].innovations = next[ci].innovations.filter((i) => i.innovationId !== id);
    });
  const rename = (ci: number, name: string) => setCouncils((all) => all.map((c, i) => (i === ci ? { ...c, name } : c)));
  const setRole = (ci: number, userId: string, role: CouncilMemberRole) =>
    setCouncils((all) =>
      all.map((c, i) =>
        i !== ci
          ? c
          : {
              ...c,
              members: c.members.map((m) =>
                m.userId === userId
                  ? { ...m, role }
                  : role !== "UY_VIEN" && m.role === role
                    ? { ...m, role: "UY_VIEN" }
                    : m,
              ),
            },
      ),
    );
  const moveInnovation = (from: number, innovationId: string, to: number) =>
    edit((next) => {
      const [item] = next[from].innovations.splice(
        next[from].innovations.findIndex((i) => i.innovationId === innovationId),
        1,
      );
      next[to].innovations.push(item);
    });

  if (!allowed)
    return (
      <p role="alert" className="rounded-xl border bg-white p-6 text-red-700">
        Bạn không có quyền thành lập hội đồng cấp này.
      </p>
    );
  const checks = [
    {
      label: "Chia đều bài",
      ok: fairness.maxLoad - fairness.minLoad <= 1,
      title: `Số bài các hội đồng lệch nhau tối đa 1: mỗi hội đồng ${fairness.minLoad}–${fairness.maxLoad} bài; mỗi người ${fairness.minSheets}–${fairness.maxSheets} phiếu`,
    },
    {
      label: "Tránh tác giả trong HĐ",
      ok: fairness.conflicts === 0,
      title: `${fairness.conflicts} bài nằm trong hội đồng có tác giả — chỉ cảnh báo, tác giả vẫn được chấm`,
    },
    {
      label: "Xếp hết sáng kiến",
      ok: unassignedInnovations.length === 0,
      title: `${unassignedInnovations.length} sáng kiến chưa có hội đồng — tạo xong vẫn chờ; thêm sau ở trang hội đồng (bài nộp trễ khi khoa đang chấm có thể kéo bài chờ vào hội đồng)`,
    },
    {
      label: "Đủ Chủ tịch, Thư ký",
      ok: fairness.invalid === 0,
      title: `Mỗi hội đồng cần 1 Chủ tịch, 1 Thư ký, ≥ 3 người — ${fairness.invalid} hội đồng chưa đủ`,
    },
  ];
  const innovationCount = pool.data?.innovationCount ?? 0;
  // ràng buộc số người theo số hội đồng: mỗi hội đồng 3–7 người
  // số hội đồng tối đa theo số người đã chọn (mỗi hội đồng ≥ 3 người); nhiều hơn số bài chỉ cảnh báo (hội đồng nhận bài khi có)
  const maxCouncils = Math.max(1, Math.floor(picked.size / (pool.data?.minPerCouncil ?? 3)));
  const plannedCount =
    councilCount === "" ? Math.min(pool.data?.suggestedCouncilCount || 1, maxCouncils) : councilCount;
  const minPeople = plannedCount * (pool.data?.minPerCouncil ?? 3);
  const maxPeople = plannedCount * (pool.data?.maxPerCouncil ?? 7);
  const capacity =
    picked.size < minPeople
      ? { tone: "text-amber-700", text: `Cần thêm ${minPeople - picked.size} người` }
      : picked.size > maxPeople
        ? { tone: "text-amber-700", text: `Quá ${picked.size - maxPeople} người — nên lập thêm hội đồng` }
        : { tone: "text-emerald-700", text: "Đủ người" };
  const poolNotes = (pool.data?.warnings ?? []).filter((w) => !w.startsWith("Đề xuất "));
  const problems = checks.filter((c) => !c.ok).length + (plan?.warnings.length ?? 0);
  const canCreate =
    !create.isPending && councils.length > 0 && fairness.invalid === 0 && !councils.some((c) => !c.name.trim());

  // 2 bước, mỗi bước một tab dùng hết chiều ngang; chưa chia thì chưa mở được bước 2
  const current = plan ? step : "people";
  const stepTab = (key: "people" | "plan", n: number, label: string, disabled = false) => (
    <button
      type="button"
      role="tab"
      aria-selected={current === key}
      disabled={disabled}
      onClick={() => setStep(key)}
      className={`flex h-10 items-center gap-2 rounded-t-lg px-4 text-sm !whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        current === key
          ? "bg-white font-semibold text-[#21409A] shadow-[0_-1px_0_0_var(--color-slate-200),1px_0_0_0_var(--color-slate-200),-1px_0_0_0_var(--color-slate-200)]"
          : "text-slate-600 hover:bg-white/60"
      }`}
    >
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${current === key ? "bg-[#21409A] text-white" : key === "people" && plan ? "bg-emerald-600 text-white" : "bg-slate-300 text-white"}`}
      >
        {key === "people" && plan ? <Check className="h-3 w-3" /> : n}
      </span>
      {label}
    </button>
  );

  return (
    // vừa một màn hình; danh sách và bảng tự cuộn bên trong
    <div className="mx-auto flex max-w-[1760px] flex-col gap-3 lg:h-[calc(100vh-7.5rem)]">
      <PageHeader
        breadcrumbs={pageCrumbs(level === "TRUONG" ? "universityCouncils" : "facultyCouncils", {
          label: pageTitle("councilPlan"),
        })}
        title={`${pageTitle("councilPlan")} ${levelName}`}
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(-1)} className="h-8 gap-1 text-xs">
            <ArrowLeft className="h-4 w-4" />
            Quay lại
          </Button>
        }
      />
      {restored && start && <DraftRestoredNote at={restored.at} onDiscard={startOver} />}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div
          role="tablist"
          aria-label="Các bước"
          className="flex shrink-0 !flex-nowrap items-end gap-0.5 overflow-x-auto bg-slate-100 px-1.5 pt-1.5 [scrollbar-width:none]"
        >
          {stepTab("people", 1, "Chọn giảng viên")}
          {stepTab(
            "plan",
            2,
            councils.length ? `Tinh chỉnh ${councils.length} hội đồng` : "Tinh chỉnh hội đồng",
            !plan,
          )}
        </div>

        {current === "people" ? (
          <section role="tabpanel" aria-label="Chọn giảng viên" className="flex min-h-0 flex-1 flex-col">
            <div className="grid min-h-0 flex-1 gap-4 p-4 lg:grid-cols-[360px_minmax(0,1fr)]">
              {/* ── Trái: đợt, khoa, lọc, chọn ── */}
              <div className="flex min-h-0 flex-col gap-2.5">
                <div className="grid gap-2">
                  <Select
                    value={roundId}
                    onValueChange={(v) => {
                      setRoundId(v);
                      reset();
                    }}
                  >
                    <SelectTrigger aria-label="Đợt" className={input}>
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
                  {level === "KHOA" && (
                    <Select
                      value={departmentId}
                      onValueChange={(v) => {
                        setDepartmentId(v);
                        reset();
                      }}
                      disabled={!!ownDepartmentId}
                    >
                      <SelectTrigger aria-label="Khoa" className={input}>
                        <SelectValue placeholder="Chọn khoa" />
                      </SelectTrigger>
                      <SelectContent>
                        {departments.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.departmentName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                {ready && pool.data && (
                  <>
                    <p className="rounded-md bg-blue-50 px-2.5 py-1.5 text-sm text-slate-700">
                      <b className="tabular-nums">{innovationCount}</b> sáng kiến → đề xuất{" "}
                      <b className="tabular-nums">{pool.data.suggestedCouncilCount ?? 1}</b> hội đồng
                    </p>
                    {poolNotes.map((w) => (
                      <p key={w} className="flex gap-1.5 text-xs text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        {w}
                      </p>
                    ))}
                    <div className="grid grid-cols-2 gap-2">
                      {level === "TRUONG" && (
                        <Select value={peopleDept} onValueChange={setPeopleDept}>
                          <SelectTrigger aria-label="Lọc theo khoa" className={input}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ALL">Tất cả khoa</SelectItem>
                            {departmentsInPool.map((d) => (
                              <SelectItem key={d} value={d}>
                                {d}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      <Select value={peopleKind} onValueChange={(v) => setPeopleKind(v as typeof peopleKind)}>
                        <SelectTrigger
                          aria-label="Lọc theo sáng kiến"
                          className={`${input} ${level === "TRUONG" ? "" : "col-span-2"}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">Tất cả giảng viên</SelectItem>
                          <SelectItem value="FREE">Không có sáng kiến</SelectItem>
                          <SelectItem value="AUTHOR">Có sáng kiến</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {/* danh sách nằm sẵn, giãn hết phần còn lại của cột (không bật popup) */}
                    <MultiSelectList
                      label="Chọn giảng viên"
                      searchPlaceholder="Tìm giảng viên"
                      className="flex-1 max-lg:max-h-96"
                      value={picked}
                      onChange={setPicked}
                      options={peopleOptions}
                    />
                  </>
                )}
              </div>

              {/* ── Phải: người đã chọn, dùng hết chiều ngang ── */}
              <div className="flex min-h-0 flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-[#21409A]">
                    <Users className="h-4 w-4" />
                    Đã chọn <span className="tabular-nums">{picked.size}</span>
                  </p>
                  {ready && pool.data && (
                    <span className={`text-xs font-medium ${capacity.tone}`}>{capacity.text}</span>
                  )}
                </div>
                {ready && pool.data && (
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden>
                    <div
                      className={`h-full rounded-full ${picked.size < minPeople || picked.size > maxPeople ? "bg-amber-400" : "bg-emerald-500"}`}
                      style={{ width: `${Math.min(100, (picked.size / Math.max(1, maxPeople)) * 100)}%` }}
                    />
                  </div>
                )}
                <div className="min-h-24 flex-1 overflow-y-auto pr-1 max-lg:max-h-80">
                  {!ready ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                      Chọn đợt{level === "KHOA" ? " và khoa" : ""}.
                    </p>
                  ) : pool.isLoading ? (
                    <p role="status" className="py-10 text-center text-sm text-slate-500">
                      Đang tải…
                    </p>
                  ) : pickedPeople.length === 0 ? (
                    <p className="py-10 text-center text-sm text-slate-500">Chưa chọn ai.</p>
                  ) : (
                    <ul className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                      {pickedPeople.map((c) => (
                        <li
                          key={c.userId}
                          className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate">{c.fullName}</span>
                            {c.departmentName && (
                              <span className="block truncate text-xs text-slate-400">{c.departmentName}</span>
                            )}
                          </span>
                          {c.authored > 0 && (
                            <Badge
                              variant="outline"
                              className="shrink-0 border-amber-200 bg-amber-50 px-1.5 text-[11px] text-amber-700"
                              title={`${c.authored} sáng kiến trong đợt`}
                            >
                              Có SK
                            </Badge>
                          )}
                          <button
                            type="button"
                            aria-label={`Bỏ ${c.fullName}`}
                            onClick={() => toggle(c.userId)}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* ── Thanh dưới: số hội đồng + chia ── */}
            {ready && pool.data && (
              <div className="flex shrink-0 flex-wrap items-center gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-3">
                <Label htmlFor="plan-count" className="text-sm text-slate-600">
                  Số hội đồng
                </Label>
                <Input
                  id="plan-count"
                  type="number"
                  min={1}
                  max={maxCouncils}
                  placeholder="Tự đề xuất"
                  className={`${input} w-24`}
                  value={councilCount}
                  title={`Tối đa ${maxCouncils} hội đồng với ${picked.size} người đã chọn (mỗi hội đồng ≥ 3 người)`}
                  onChange={(e) => setCouncilCount(e.target.value === "" ? "" : Math.max(1, Number(e.target.value)))}
                />
                <span className="text-xs text-slate-500">
                  cần {minPeople}–{maxPeople} người
                </span>
                {outsideWindow && (
                  <span role="alert" className="flex items-center gap-1.5 text-xs text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    Ngoài thời gian chấm cấp {levelName}.
                  </span>
                )}
                <Button
                  className="ml-auto gap-1.5 bg-[#21409A] text-white"
                  disabled={picked.size < minPeople || suggest.isPending}
                  onClick={() => suggest.mutate()}
                  title={picked.size < minPeople ? capacity.text : undefined}
                >
                  {suggest.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {plan ? "Chia lại" : "Chia hội đồng"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </section>
        ) : (
          plan && (
            <section aria-label="Tinh chỉnh hội đồng" className="flex min-h-0 flex-1 flex-col">
              <PlanBoard
                councils={councils}
                authoredBy={authoredBy}
                memberOptions={unassigned.map((c) => ({
                  value: c.userId,
                  label: c.fullName,
                  sublabel: c.departmentName ?? undefined,
                  badge: c.authored > 0 ? "Có sáng kiến" : undefined,
                }))}
                unassigned={unassignedInnovations}
                onRename={rename}
                onMoveMember={moveMember}
                onMoveInnovation={moveInnovation}
                onSetRole={setRole}
                onRemoveMember={removeMember}
                onAddMembers={addMembers}
                onAddInnovations={addInnovations}
                onRemoveInnovation={removeInnovation}
                toolbar={
                  <>
                    {/* gộp 3 kiểm tra + lưu ý thành một nút; bấm để xem chi tiết */}
                    <Popover>
                      <PopoverTrigger
                        type="button"
                        className={`flex h-8 items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium ${problems ? "border-amber-300 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}
                      >
                        {problems ? <AlertTriangle className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                        {problems ? `${problems} cần xem` : "Hợp lệ"}
                      </PopoverTrigger>
                      <PopoverContent align="end" className="w-96 max-w-[80vw] space-y-1.5 text-xs">
                        {checks.map((c) => (
                          <p key={c.label} className={`flex gap-1.5 ${c.ok ? "text-emerald-700" : "text-amber-800"}`}>
                            {c.ok ? (
                              <Check className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>
                              <b className="font-medium">{c.label}</b> — {c.title}
                            </span>
                          </p>
                        ))}
                        {plan.warnings.map((w) => (
                          <p key={w} className="flex gap-1.5 text-amber-800">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            {w}
                          </p>
                        ))}
                      </PopoverContent>
                    </Popover>
                    <Popover>
                      <PopoverTrigger
                        type="button"
                        className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
                        aria-label="Lịch làm việc"
                      >
                        <CalendarDays className="h-3.5 w-3.5 text-slate-500" />
                        {startDate || endDate
                          ? `${shortDay(startDate) || "…"} – ${shortDay(endDate) || "…"}`
                          : phase?.startDate
                            ? `${day(phase.startDate)} – ${day(phase.endDate)}`
                            : "Lịch"}
                      </PopoverTrigger>
                      <PopoverContent align="end" className="flex w-72 flex-col gap-2">
                        <Label htmlFor="plan-start" className="text-xs">
                          Từ ngày
                        </Label>
                        <Input
                          id="plan-start"
                          type="date"
                          className={input}
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                        />
                        <Label htmlFor="plan-end" className="text-xs">
                          Đến ngày
                        </Label>
                        <Input
                          id="plan-end"
                          type="date"
                          className={input}
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                        />
                        {phase?.startDate && <p className="text-xs text-slate-500">Để trống: theo giai đoạn chấm.</p>}
                      </PopoverContent>
                    </Popover>
                  </>
                }
                actions={
                  <Button
                    size="sm"
                    className="h-8 bg-[#21409A] text-white"
                    disabled={!canCreate}
                    onClick={() => create.mutate()}
                  >
                    {create.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Tạo {councils.length} hội
                    đồng
                  </Button>
                }
              />
            </section>
          )
        )}
      </div>
    </div>
  );
}
