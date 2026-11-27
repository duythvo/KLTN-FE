import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { format } from "date-fns";
import { ArrowLeft, Plus, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { PageHeader } from "@/components/common/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { canCreateCouncil, isAdmin } from "@/lib/roleUtils";
import { useInnovationRounds, useInnovationRoundDetail } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { useUsers } from "@/features/users/hooks/useUsers";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import {
  useCreateDeptCouncil,
  useCreateUniversityCouncil,
} from "@/features/councils/hooks/useCouncils";
import type {
  CouncilCreateRequest,
  ReviewCouncilLevel,
  CouncilMemberRoleRequest,
} from "@/services/council.types";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { useInnovationOperationWindow } from "@/features/innovationRounds/hooks/useInnovationOperationWindow";
import { COUNCIL_MESSAGES } from "@/constants/messages";


interface CouncilFormValues {
  code?: string;
  name: string;
  startDate?: string;
  endDate?: string;
  finishAt?: string;
}

export default function CreateCouncilPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  // Read initial level from URL query param if present
  const initialLevelParam = searchParams.get("level")?.toUpperCase();
  // Only the levels this user may create (mirrors the backend role checks).
  const allowedLevels = (["KHOA", "TRUONG"] as const).filter(l => canCreateCouncil(user, l));
  const requestedLevel: ReviewCouncilLevel = initialLevelParam === "TRUONG" ? "TRUONG" : "KHOA";
  const initialLevel: ReviewCouncilLevel =
    allowedLevels.includes(requestedLevel) ? requestedLevel : allowedLevels[0] ?? requestedLevel;

  const [level, setLevel] = useState<ReviewCouncilLevel>(initialLevel);
  const [selectedRoundId, setSelectedRoundId] = useState<string>(
    searchParams.get("roundId") || ""
  );
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>(
    searchParams.get("departmentId") || ""
  );

  // Key Roles
  const [chairUserId, setChairUserId] = useState<string>("");
  const [secretaryUserId, setSecretaryUserId] = useState<string>("");
  const [memberUserIds, setMemberUserIds] = useState<string[]>([""]);

  // Fetch reference data
  const { rounds = [], isLoading: isLoadingRounds } = useInnovationRounds({
    page: 0,
    size: 100,
  });
  const { users = [], isLoading: isLoadingUsers } = useUsers({
    page: 0,
    size: 500,
  });
  const { departments: departmentsList = [], isLoading: isLoadingDepts } =
    useAllDepartments();

  // Chi tiết đợt sáng kiến đang chọn để lấy các giai đoạn (phases)
  const { data: roundDetail, isLoading: isLoadingRoundDetail } =
    useInnovationRoundDetail(selectedRoundId);
  const { data: operationWindow } = useInnovationOperationWindow(selectedRoundId);

  // Giai đoạn chấm điểm tương ứng với cấp hội đồng hiện tại
  const scoringPhase = useMemo(() => {
    return roundDetail?.innovationPhases?.find(
      (p) => p.phaseType === "SCORING" && p.reviewCouncilLevel === level
    );
  }, [roundDetail, level]);

  // Auto-select department chỉ với người dùng cấp khoa. Admin/QLKH thuộc phòng ban (VD: Phòng TC-HC)
  // nên KHÔNG tự gán đơn vị của họ làm khoa của hội đồng — đó là nguyên nhân lỗi "phải thuộc cùng khoa".
  useEffect(() => {
    if (
      !selectedDepartmentId &&
      level === "KHOA" &&
      !isAdmin(user) &&
      user?.departmentName &&
      departmentsList.length > 0
    ) {
      const matched = departmentsList.find(
        (d) => d.departmentName === user.departmentName
      );
      if (matched) {
        setSelectedDepartmentId(matched.id);
      }
    }
  }, [user, departmentsList, level, selectedDepartmentId]);

  // Mutations
  const { mutate: createDept, isPending: isDeptPending } = useCreateDeptCouncil();
  const { mutate: createUniv, isPending: isUnivPending } = useCreateUniversityCouncil();
  const isPending = isDeptPending || isUnivPending;

  const toInputDate = (d?: string | Date) => {
    if (!d) return "";
    try {
      return new Date(d).toISOString().slice(0, 10);
    } catch {
      return "";
    }
  };

  const formatDisplayDate = (d?: string | Date) => {
    if (!d) return "";
    try {
      return format(new Date(d), "dd/MM/yyyy");
    } catch {
      return "";
    }
  };

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CouncilFormValues>({
    defaultValues: {
      name: "",
      code: "",
      startDate: "",
      endDate: "",
      finishAt: "",
    },
  });

  const councilName = watch("name");
  const formStartDate = watch("startDate");
  const formEndDate = watch("endDate");

  // Tự động điền ngày theo giai đoạn chấm của cấp đang chọn (Khoa/Trường).
  // Khi đổi cấp hoặc đổi đợt → giai đoạn chấm đổi → ghi đè lại ngày; trong cùng một giai đoạn thì
  // chỉ điền khi ô đang trống để không mất ngày người dùng đã chỉnh tay.
  const appliedPhaseKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const phaseKey = scoringPhase
      ? `${selectedRoundId}|${level}|${scoringPhase.startDate}|${scoringPhase.endDate}`
      : null;
    const phaseChanged = phaseKey !== appliedPhaseKeyRef.current;
    appliedPhaseKeyRef.current = phaseKey;
    if (!scoringPhase) {
      if (phaseChanged) {
        setValue("startDate", "");
        setValue("endDate", "");
      }
      return;
    }
    if (phaseChanged || !formStartDate) {
      setValue("startDate", toInputDate(scoringPhase.startDate));
    }
    if (phaseChanged || !formEndDate) {
      setValue("endDate", toInputDate(scoringPhase.endDate));
    }
  }, [scoringPhase, selectedRoundId, level, formStartDate, formEndDate, setValue]);

  // Format Round options for SearchableSelect
  const roundOptions = useMemo(() => {
    return (rounds || []).map((r) => ({
      value: r.id,
      label: r.name,
    }));
  }, [rounds]);

  // Auto-select open round if none selected
  useEffect(() => {
    if (!selectedRoundId && rounds && rounds.length > 0) {
      const openRound =
        rounds.find((r) => r.innovationRoundStatus === "ACTIVE") || rounds[0];
      if (openRound) {
        setSelectedRoundId(openRound.id);
      }
    }
  }, [rounds, selectedRoundId]);

  // Format Department options for SearchableSelect
  const departmentOptions = useMemo(() => {
    return (departmentsList || []).map((d) => ({
      value: d.id,
      label: d.departmentName,
    }));
  }, [departmentsList]);

  // Tên khoa của hội đồng (HĐ cấp Khoa chỉ nhận thành viên cùng khoa — backend cũng kiểm tra)
  const selectedDepartmentName = useMemo(
    () => departmentsList.find((d) => d.id === selectedDepartmentId)?.departmentName,
    [departmentsList, selectedDepartmentId]
  );
  const isOutsideCouncilDepartment = (u?: { departmentName?: string }) =>
    level === "KHOA" &&
    !!selectedDepartmentName &&
    !!u?.departmentName &&
    u.departmentName !== selectedDepartmentName;

  // User options: mọi user active (không cần role hội đồng), loại Admin hệ thống;
  // HĐ cấp Khoa → chỉ hiện người thuộc khoa đã chọn.
  const userOptions = useMemo(() => {
    return (users || [])
      .filter((u) => u.isActive !== false)
      .filter((u) => !isOutsideCouncilDepartment(u))
      .filter(
        (u) =>
          !u.roles?.some(
            (r) => r.name === "ADMIN"
          )
      )
      .map((u) => {
        const details = [u.personalId, u.email]
          .filter(Boolean)
          .join(" • ");
        return {
          value: u.id,
          label: u.fullName || u.email || u.personalId || "Chưa đặt tên",
          sublabel: details || undefined,
        };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, level, selectedDepartmentName]);

  // Đổi khoa → bỏ chọn những người không còn thuộc khoa của hội đồng
  useEffect(() => {
    const outside = (id: string) => isOutsideCouncilDepartment(users.find((u) => u.id === id));
    if (chairUserId && outside(chairUserId)) setChairUserId("");
    if (secretaryUserId && outside(secretaryUserId)) setSecretaryUserId("");
    setMemberUserIds((prev) => (prev.some((id) => id && outside(id)) ? prev.map((id) => (id && outside(id) ? "" : id)) : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, selectedDepartmentName]);

  // Dynamic Members Helpers
  const addMemberRow = () => {
    setMemberUserIds((prev) => [...prev, ""]);
  };

  const removeMemberRow = (index: number) => {
    setMemberUserIds((prev) => prev.filter((_, i) => i !== index));
  };

  const updateMemberUser = (index: number, userId: string) => {
    setMemberUserIds((prev) =>
      prev.map((id, i) => (i === index ? userId : id))
    );
  };

  // Auto suggest council name when level, department or round changes
  useEffect(() => {
    if (!councilName) {
      const selectedRound = rounds.find((r) => r.id === selectedRoundId);
      const selectedDept = departmentsList.find(
        (d) => d.id === selectedDepartmentId
      );
      const year = selectedRound?.academicYear || new Date().getFullYear();

      if (level === "TRUONG") {
        setValue(
          "name",
          `Hội đồng Thẩm định Sáng kiến Cấp Trường ${year}`
        );
      } else if (selectedDept) {
        setValue(
          "name",
          `Hội đồng Thẩm định Sáng kiến ${selectedDept.departmentName} ${year}`
        );
      }
    }
  }, [level, selectedRoundId, selectedDepartmentId, rounds, departmentsList, councilName, setValue]);

  // Handle Form Submit
  const onSubmit = (data: CouncilFormValues) => {
    if (!selectedRoundId) {
      toast.error(COUNCIL_MESSAGES.roundRequired);
      return;
    }

    if (level === "KHOA" && !operationWindow?.khoaScoringAllowed) {
      toast.error("Chỉ được thành lập hội đồng Khoa trong giai đoạn chấm cấp Khoa của đợt.");
      return;
    }

    if (level === "TRUONG" && !operationWindow?.truongScoringAllowed) {
      toast.error("Chỉ được thành lập hội đồng Trường trong giai đoạn chấm cấp Trường của đợt.");
      return;
    }

    if (level === "KHOA" && !selectedDepartmentId) {
      toast.error(COUNCIL_MESSAGES.departmentRequired);
      return;
    }

    if (!chairUserId) {
      toast.error(COUNCIL_MESSAGES.chairRequired);
      return;
    }

    if (!secretaryUserId) {
      toast.error(COUNCIL_MESSAGES.secretaryRequired);
      return;
    }

    if (chairUserId === secretaryUserId) {
      toast.error(COUNCIL_MESSAGES.duplicateLeader);
      return;
    }

    const validMemberIds = memberUserIds.filter((m) => m.trim() !== "");
    if (validMemberIds.length === 0) {
      toast.error(COUNCIL_MESSAGES.memberRequired);
      return;
    }

    // Kiểm tra tính hợp lệ của thời gian làm việc so với giai đoạn chấm điểm
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      toast.error(COUNCIL_MESSAGES.invalidDateOrder);
      return;
    }

    if (scoringPhase?.startDate && data.startDate) {
      const phaseStartStr = toInputDate(scoringPhase.startDate);
      if (data.startDate < phaseStartStr) {
        toast.error(
          `Ngày bắt đầu (${formatDisplayDate(data.startDate)}) không được trước giai đoạn chấm của đợt (${formatDisplayDate(scoringPhase.startDate)})`
        );
        return;
      }
    }

    if (scoringPhase?.endDate && data.endDate) {
      const phaseEndStr = toInputDate(scoringPhase.endDate);
      if (data.endDate > phaseEndStr) {
        toast.error(
          `Ngày kết thúc (${formatDisplayDate(data.endDate)}) không được vượt quá giai đoạn chấm của đợt (${formatDisplayDate(scoringPhase.endDate)})`
        );
        return;
      }
    }

    // HĐ cấp Khoa: báo rõ ai không cùng khoa thay vì để backend trả lỗi chung
    const outsiders = [chairUserId, secretaryUserId, ...validMemberIds]
      .map((id) => users.find((u) => u.id === id))
      .filter((u) => isOutsideCouncilDepartment(u));
    if (outsiders.length > 0) {
      toast.error(
        `Hội đồng ${selectedDepartmentName} chỉ nhận thành viên cùng khoa. Không hợp lệ: ${outsiders
          .map((u) => `${u!.fullName} (${u!.departmentName})`)
          .join(", ")}`
      );
      return;
    }

    // Check for duplicate users in council
    const allSelectedIds = [chairUserId, secretaryUserId, ...validMemberIds];
    const uniqueIds = new Set(allSelectedIds);
    if (uniqueIds.size < allSelectedIds.length) {
      toast.error(COUNCIL_MESSAGES.duplicateMember);
      return;
    }

    const allMembers: CouncilMemberRoleRequest[] = [
      { userId: chairUserId, role: "CHU_TICH" },
      { userId: secretaryUserId, role: "THU_KY" },
      ...validMemberIds.map((uId) => ({ userId: uId, role: "UY_VIEN" as const })),
    ];

    const finalStartDate = data.startDate
      ? new Date(`${data.startDate}T00:00:00.000Z`).toISOString()
      : scoringPhase?.startDate;
    const finalEndDate = data.endDate
      ? new Date(`${data.endDate}T23:59:59.999Z`).toISOString()
      : data.finishAt
      ? new Date(`${data.finishAt}T23:59:59.999Z`).toISOString()
      : scoringPhase?.endDate;

    const body: CouncilCreateRequest = {
      code: data.code?.trim() || undefined,
      name: data.name.trim(),
      startDate: finalStartDate,
      endDate: finalEndDate,
      finishAt: finalEndDate,
      level,
      reviewCouncilLevel: level,
      departmentId: level === "KHOA" ? selectedDepartmentId : undefined,
      roundId: selectedRoundId,
      members: allMembers,
    };

    const mutate = level === "KHOA" ? createDept : createUniv;
    mutate(body, {
      onSuccess: (res) => {
        toast.success(COUNCIL_MESSAGES.created);
        const newId = res.data?.result?.id;
        if (newId) {
          navigate(`/councils/${newId}`);
        } else if (level === "KHOA") {
          navigate("/faculty/councils");
        } else {
          navigate("/university/councils");
        }
      },
      onError: error => toast.error(getErrorMessage(error, COUNCIL_MESSAGES.createFailed)),
    });
  };

  const selectedIds = [chairUserId, secretaryUserId, ...memberUserIds].filter(Boolean);
  const optionsFor = (current: string) => userOptions.filter(option => option.value === current || !selectedIds.includes(option.value));
  const membersDisabled = isPending || isLoadingUsers || (level === "KHOA" && !selectedDepartmentId);
  const backPath = level === "KHOA" ? "/faculty/councils" : "/university/councils";

  return (
    <div className="mx-auto max-w-4xl xl:max-w-6xl space-y-6 pb-8">
      <PageHeader breadcrumbs={[{ label: "Hội đồng", href: backPath }, { label: "Tạo hội đồng" }]}
        title={`Tạo hội đồng ${level === "KHOA" ? "Khoa" : "Trường"}`}
        actions={<Button variant="outline" onClick={() => navigate(backPath)}><ArrowLeft className="size-4" />Trở lại</Button>} />
      <form onSubmit={handleSubmit(onSubmit)} className="rounded-xl border border-slate-200 bg-white">
        <fieldset disabled={isPending} className="min-w-0 space-y-8 p-4 sm:p-6">
          <section aria-labelledby="council-info" className="space-y-5">
            <h2 id="council-info" className="text-base font-semibold text-primary">Thông tin hội đồng</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="council-level">Cấp hội đồng</Label>
                <Select value={level} onValueChange={value => setLevel(value as ReviewCouncilLevel)} disabled={isPending || allowedLevels.length < 2}>
                  <SelectTrigger id="council-level"><SelectValue /></SelectTrigger>
                  <SelectContent>{allowedLevels.map(l => <SelectItem key={l} value={l}>{l === "KHOA" ? "Khoa" : "Trường"}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="council-round">Đợt sáng kiến *</Label>
                <SearchableSelect id="council-round" value={selectedRoundId} onChange={setSelectedRoundId} options={roundOptions}
                  placeholder="Chọn đợt" isLoading={isLoadingRounds} disabled={isPending} />
              </div>
              {level === "KHOA" && <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="council-department">Khoa / Đơn vị *</Label>
                <SearchableSelect id="council-department" value={selectedDepartmentId} onChange={setSelectedDepartmentId}
                  options={departmentOptions} placeholder="Chọn đơn vị" isLoading={isLoadingDepts}
                  disabled={isPending || !isAdmin(user)} />
              </div>}
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="council-name">Tên hội đồng *</Label>
                <Input id="council-name" {...register("name", { required: COUNCIL_MESSAGES.nameRequired, validate: value => !!value.trim() || COUNCIL_MESSAGES.nameRequired })} aria-invalid={!!errors.name} />
                {errors.name && <p role="alert" className="text-sm text-rose-700">{errors.name.message}</p>}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="council-code">Mã hội đồng</Label>
                <Input id="council-code" placeholder="Tự tạo nếu để trống" {...register("code")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="council-start">Ngày bắt đầu *</Label>
                <Input id="council-start" type="date" min={scoringPhase?.startDate ? toInputDate(scoringPhase.startDate) : undefined}
                  max={scoringPhase?.endDate ? toInputDate(scoringPhase.endDate) : undefined}
                  {...register("startDate", { required: COUNCIL_MESSAGES.startRequired })} aria-invalid={!!errors.startDate} />
                {errors.startDate && <p role="alert" className="text-sm text-rose-700">{errors.startDate.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="council-end">Ngày kết thúc *</Label>
                <Input id="council-end" type="date" min={formStartDate || (scoringPhase?.startDate ? toInputDate(scoringPhase.startDate) : undefined)}
                  max={scoringPhase?.endDate ? toInputDate(scoringPhase.endDate) : undefined}
                  {...register("endDate", { required: COUNCIL_MESSAGES.endRequired })} aria-invalid={!!errors.endDate} />
                {errors.endDate && <p role="alert" className="text-sm text-rose-700">{errors.endDate.message}</p>}
              </div>
            </div>
            {isLoadingRoundDetail ? <p role="status" className="text-sm text-slate-600">Đang tải lịch chấm…</p>
              : scoringPhase ? <p className="text-sm text-slate-600">Lịch chấm: {formatDisplayDate(scoringPhase.startDate)} – {formatDisplayDate(scoringPhase.endDate)}</p>
              : selectedRoundId && <p role="alert" className="text-sm text-amber-800">Đợt này chưa có lịch chấm cấp {level === "KHOA" ? "Khoa" : "Trường"}. Hãy cấu hình lịch hoặc chọn đợt khác.</p>}
          </section>
          <section aria-labelledby="council-members" className="space-y-5 border-t border-slate-200 pt-6">
            <h2 id="council-members" className="text-base font-semibold text-primary">Thành viên</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="council-chair">Chủ tịch *</Label>
                <SearchableSelect id="council-chair" value={chairUserId} onChange={setChairUserId} options={optionsFor(chairUserId)}
                  placeholder="Chọn chủ tịch" isLoading={isLoadingUsers} disabled={membersDisabled} /></div>
              <div className="space-y-2"><Label htmlFor="council-secretary">Thư ký *</Label>
                <SearchableSelect id="council-secretary" value={secretaryUserId} onChange={setSecretaryUserId} options={optionsFor(secretaryUserId)}
                  placeholder="Chọn thư ký" isLoading={isLoadingUsers} disabled={membersDisabled} /></div>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-medium text-primary">Ủy viên *</h3>
                <Button type="button" variant="outline" size="sm" onClick={addMemberRow} disabled={membersDisabled}><Plus className="size-4" />Thêm ủy viên</Button></div>
              {memberUserIds.map((userId, index) => <div key={index} className="flex min-w-0 items-center gap-2">
                <div className="min-w-0 flex-1"><Label htmlFor={`council-member-${index}`} className="sr-only">Ủy viên {index + 1}</Label>
                  <SearchableSelect id={`council-member-${index}`} value={userId} onChange={value => updateMemberUser(index, value)}
                    options={optionsFor(userId)} placeholder="Chọn ủy viên" isLoading={isLoadingUsers} disabled={membersDisabled} /></div>
                <Button type="button" variant="ghost" size="icon" aria-label={`Xóa ủy viên ${index + 1}`} className="shrink-0 text-rose-700 hover:bg-rose-50"
                  onClick={() => removeMemberRow(index)} disabled={isPending || memberUserIds.length === 1}><Trash2 className="size-4" /></Button>
              </div>)}
            </div>
          </section>
        </fieldset>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 p-4 sm:px-6">
          {level === "KHOA" && selectedRoundId && !operationWindow?.khoaScoringAllowed && <p role="status" className="w-full text-sm text-slate-600 sm:mr-auto sm:w-auto">Chưa trong giai đoạn chấm cấp Khoa của đợt.</p>}
          <Button type="button" variant="outline" onClick={() => navigate(backPath)} disabled={isPending}>Hủy</Button>
          <Button type="submit" className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={isPending || isLoadingRoundDetail || !scoringPhase || isLoadingUsers || level === "KHOA" && !operationWindow?.khoaScoringAllowed}>
            {isPending && <Loader2 className="size-4 animate-spin" />}Tạo hội đồng
          </Button>
        </div>
      </form>
    </div>
  );
}
