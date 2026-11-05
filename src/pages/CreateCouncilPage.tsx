import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import {
  ArrowLeft,
  Shield,
  Building2,
  Users,
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useAuth } from "@/context/AuthContext";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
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
import { cn } from "@/lib/utils";

interface CouncilFormValues {
  code?: string;
  name: string;
  finishAt?: string;
}

export default function CreateCouncilPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  // Read initial level from URL query param if present
  const initialLevelParam = searchParams.get("level")?.toUpperCase();
  const initialLevel: ReviewCouncilLevel =
    initialLevelParam === "TRUONG" ? "TRUONG" : "KHOA";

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

  // Auto-select department if faculty user
  useEffect(() => {
    if (
      !selectedDepartmentId &&
      level === "KHOA" &&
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
      finishAt: "",
    },
  });

  const councilName = watch("name");

  // Format Round options for SearchableSelect
  const roundOptions = useMemo(() => {
    return (rounds || []).map((r) => ({
      value: r.id,
      label: r.name,
      sublabel: r.academicYear ? `Năm học: ${r.academicYear}` : undefined,
      badge: r.academicYear || undefined,
    }));
  }, [rounds]);

  // Auto-select open round if none selected
  useEffect(() => {
    if (!selectedRoundId && rounds && rounds.length > 0) {
      const openRound =
        rounds.find((r) => r.innovationRoundStatus === "OPEN") || rounds[0];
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
      sublabel: d.departmentCode ? `Mã đơn vị: ${d.departmentCode}` : undefined,
      badge: d.departmentCode || undefined,
    }));
  }, [departmentsList]);

  // Format User options for SearchableSelect
  const userOptions = useMemo(() => {
    return (users || []).map((u) => {
      const details = [u.personalId, u.email, u.departmentName]
        .filter(Boolean)
        .join(" • ");
      return {
        value: u.id,
        label: u.fullName || u.email || u.personalId || "Chưa đặt tên",
        sublabel: details || undefined,
        badge: u.departmentName || undefined,
      };
    });
  }, [users]);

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

  // Selected user details for fast summary
  const chairUser = useMemo(
    () => users.find((u) => u.id === chairUserId),
    [users, chairUserId]
  );
  const secretaryUser = useMemo(
    () => users.find((u) => u.id === secretaryUserId),
    [users, secretaryUserId]
  );
  const validMemberCount = useMemo(
    () => memberUserIds.filter((id) => id.trim() !== "").length,
    [memberUserIds]
  );

  const totalMembersCount = useMemo(() => {
    let count = 0;
    if (chairUserId) count++;
    if (secretaryUserId) count++;
    count += validMemberCount;
    return count;
  }, [chairUserId, secretaryUserId, validMemberCount]);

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
      toast.error("Vui lòng chọn đợt sáng kiến áp dụng");
      return;
    }

    if (level === "KHOA" && !selectedDepartmentId) {
      toast.error("Vui lòng chọn Khoa / Đơn vị thẩm định");
      return;
    }

    if (!chairUserId) {
      toast.error("Vui lòng chọn Chủ tịch Hội đồng");
      return;
    }

    if (!secretaryUserId) {
      toast.error("Vui lòng chọn Thư ký Hội đồng");
      return;
    }

    if (chairUserId === secretaryUserId) {
      toast.error("Chủ tịch và Thư ký không được là cùng một người");
      return;
    }

    const validMemberIds = memberUserIds.filter((m) => m.trim() !== "");
    if (validMemberIds.length === 0) {
      toast.error("Hội đồng phải có ít nhất 1 Ủy viên");
      return;
    }

    // Check for duplicate users in council
    const allSelectedIds = [chairUserId, secretaryUserId, ...validMemberIds];
    const uniqueIds = new Set(allSelectedIds);
    if (uniqueIds.size < allSelectedIds.length) {
      toast.error("Một nhân sự không thể đảm nhiệm nhiều vai trò hoặc được chọn lặp lại trong cùng hội đồng");
      return;
    }

    const allMembers: CouncilMemberRoleRequest[] = [
      { userId: chairUserId, role: "CHU_TICH" },
      { userId: secretaryUserId, role: "THU_KY" },
      ...validMemberIds.map((uId) => ({ userId: uId, role: "UY_VIEN" as const })),
    ];

    const body: CouncilCreateRequest = {
      code: data.code?.trim() || undefined,
      name: data.name.trim(),
      finishAt: data.finishAt
        ? new Date(`${data.finishAt}T23:59:59.999Z`).toISOString()
        : undefined,
      level,
      reviewCouncilLevel: level,
      departmentId: level === "KHOA" ? selectedDepartmentId : undefined,
      roundId: selectedRoundId,
      members: allMembers,
    };

    const mutate = level === "KHOA" ? createDept : createUniv;
    mutate(body, {
      onSuccess: (res) => {
        toast.success("Thành lập hội đồng thẩm định thành công");
        const newId = res.data?.result?.id;
        if (newId) {
          navigate(`/councils/${newId}`);
        } else if (level === "KHOA") {
          navigate("/faculty/councils");
        } else {
          navigate("/university/councils");
        }
      },
      onError: (err: any) => {
        toast.error(
          err.response?.data?.message || "Tạo hội đồng thất bại. Vui lòng thử lại."
        );
      },
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-20">
      {/* ── Page Header & Navigation ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center text-xs font-medium text-slate-500 hover:text-[#21409A] transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1" />
            Quay lại danh sách hội đồng
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
            <Shield className="h-6 w-6 text-[#21409A]" />
            Thành lập Hội đồng Thẩm định Sáng kiến
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Thiết lập thông tin chung, chọn đợt áp dụng và chỉ định nhân sự (Chủ tịch, Thư ký, Ủy viên) cho hội đồng thẩm định.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* ── Left Column: Form Fields (2 Cols) ── */}
          <div className="lg:col-span-2 space-y-6">
            {/* CARD 1: CẤU HÌNH HỘI ĐỒNG */}
            <Card className="rounded-xl border-slate-200 shadow-xs">
              <CardHeader className="pb-4 border-b border-slate-100">
                <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#21409A]" />
                  1. Thông tin Chung & Phạm vi Hội đồng
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Xác định cấp thẩm định, đợt sáng kiến áp dụng và thông tin nhận diện hội đồng.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-5 space-y-4">
                {/* Cấp Hội đồng: Selector */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-slate-700">
                    Cấp Hội đồng thẩm định <span className="text-red-500">*</span>
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setLevel("KHOA")}
                      className={cn(
                        "p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer",
                        level === "KHOA"
                          ? "border-[#21409A] bg-blue-50/50 shadow-xs ring-1 ring-[#21409A]"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      )}
                    >
                      <div
                        className={cn(
                          "p-2 rounded-lg shrink-0",
                          level === "KHOA"
                            ? "bg-[#21409A] text-white"
                            : "bg-slate-100 text-slate-600"
                        )}
                      >
                        <Building2 className="h-4 w-4" />
                      </div>
                      <div>
                        <span className="font-semibold text-xs text-slate-900 block">
                          Hội đồng Cấp Khoa / Đơn vị
                        </span>
                        <span className="text-[11px] text-slate-500 mt-0.5 block leading-relaxed">
                          Thẩm định, đánh giá sơ loại sáng kiến trực thuộc Khoa/Viện.
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLevel("TRUONG")}
                      className={cn(
                        "p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer",
                        level === "TRUONG"
                          ? "border-[#21409A] bg-blue-50/50 shadow-xs ring-1 ring-[#21409A]"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      )}
                    >
                      <div
                        className={cn(
                          "p-2 rounded-lg shrink-0",
                          level === "TRUONG"
                            ? "bg-[#21409A] text-white"
                            : "bg-slate-100 text-slate-600"
                        )}
                      >
                        <Shield className="h-4 w-4" />
                      </div>
                      <div>
                        <span className="font-semibold text-xs text-slate-900 block">
                          Hội đồng Cấp Trường
                        </span>
                        <span className="text-[11px] text-slate-500 mt-0.5 block leading-relaxed">
                          Thẩm định chung khảo cấp toàn Trường cho các sáng kiến đã đạt vòng Khoa.
                        </span>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Đợt sáng kiến & Khoa/Đơn vị */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Đợt sáng kiến áp dụng */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700">
                      Đợt sáng kiến áp dụng <span className="text-red-500">*</span>
                    </Label>
                    <SearchableSelect
                      value={selectedRoundId}
                      onChange={setSelectedRoundId}
                      options={roundOptions}
                      placeholder={isLoadingRounds ? "Đang tải đợt sáng kiến..." : "Chọn hoặc gõ tìm kiếm đợt..."}
                      searchPlaceholder="Gõ tên đợt, năm học..."
                      emptyMessage="Không tìm thấy đợt sáng kiến phù hợp"
                      clearable={true}
                      isLoading={isLoadingRounds}
                    />
                  </div>

                  {/* Khoa/Đơn vị (Chỉ khi Cấp Khoa) */}
                  {level === "KHOA" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-[#21409A]">
                        Khoa / Viện thẩm định <span className="text-red-500">*</span>
                      </Label>
                      <SearchableSelect
                        value={selectedDepartmentId}
                        onChange={setSelectedDepartmentId}
                        options={departmentOptions}
                        placeholder={isLoadingDepts ? "Đang tải danh sách khoa..." : "Chọn hoặc gõ tìm kiếm khoa..."}
                        searchPlaceholder="Gõ tên khoa, mã đơn vị..."
                        emptyMessage="Không tìm thấy khoa/đơn vị phù hợp"
                        clearable={true}
                        isLoading={isLoadingDepts}
                      />
                    </div>
                  )}
                </div>

                {/* Tên hội đồng */}
                <div className="space-y-1.5">
                  <Label htmlFor="council-name" className="text-xs font-semibold text-slate-700">
                    Tên Hội đồng Thẩm định <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="council-name"
                    placeholder="Ví dụ: Hội đồng Thẩm định Sáng kiến Khoa CNTT 2026 – 2027"
                    {...register("name", {
                      required: "Vui lòng nhập tên hội đồng thẩm định",
                    })}
                    className="h-9 text-xs"
                  />
                  {errors.name && (
                    <p className="text-xs text-red-500">{errors.name.message}</p>
                  )}
                </div>

                {/* Mã hội đồng & Hạn thẩm định */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="council-code" className="text-xs font-semibold text-slate-700">
                      Mã hội đồng (tùy chọn)
                    </Label>
                    <Input
                      id="council-code"
                      placeholder="Hệ thống tự sinh nếu để trống"
                      {...register("code")}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="finishAt" className="text-xs font-semibold text-slate-700">
                      Hạn hoàn thành thẩm định
                    </Label>
                    <Input
                      id="finishAt"
                      type="date"
                      {...register("finishAt")}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* CARD 2: NHÂN SỰ HỘI ĐỒNG (CHỦ TỊCH, THƯ KÝ, ỦY VIÊN) */}
            <Card className="rounded-xl border-slate-200 shadow-xs">
              <CardHeader className="pb-4 border-b border-slate-100">
                <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#21409A]" />
                  2. Cơ cấu Nhân sự Hội đồng Thẩm định
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Chỉ định Chủ tịch, Thư ký và các Ủy viên thẩm định. Tìm kiếm nhanh theo họ tên, email, mã nhân sự.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-5 space-y-4">
                {/* Chủ tịch hội đồng */}
                <div className="p-3.5 rounded-xl border border-purple-200/80 bg-purple-50/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-purple-800 flex items-center gap-1.5">
                      <Shield className="h-4 w-4 text-purple-600" />
                      Chủ tịch Hội đồng <span className="text-red-500">*</span>
                    </Label>
                    {chairUser && (
                      <span className="text-[11px] text-purple-700 font-medium">
                        {chairUser.departmentName || "Thành viên"}
                      </span>
                    )}
                  </div>
                  <SearchableSelect
                    value={chairUserId}
                    onChange={setChairUserId}
                    options={userOptions}
                    placeholder={isLoadingUsers ? "Đang tải danh sách nhân sự..." : "-- Tìm và chọn Chủ tịch Hội đồng --"}
                    searchPlaceholder="Tìm theo tên, email, mã số cán bộ..."
                    emptyMessage="Không tìm thấy nhân sự phù hợp"
                    clearable={true}
                    isLoading={isLoadingUsers}
                  />
                  {chairUserId && secretaryUserId && chairUserId === secretaryUserId && (
                    <p className="text-[11px] text-red-600 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      Chủ tịch và Thư ký không được trùng nhau
                    </p>
                  )}
                </div>

                {/* Thư ký hội đồng */}
                <div className="p-3.5 rounded-xl border border-blue-200/80 bg-blue-50/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-blue-800 flex items-center gap-1.5">
                      <FileText className="h-4 w-4 text-blue-600" />
                      Thư ký Hội đồng <span className="text-red-500">*</span>
                    </Label>
                    {secretaryUser && (
                      <span className="text-[11px] text-blue-700 font-medium">
                        {secretaryUser.departmentName || "Thành viên"}
                      </span>
                    )}
                  </div>
                  <SearchableSelect
                    value={secretaryUserId}
                    onChange={setSecretaryUserId}
                    options={userOptions}
                    placeholder={isLoadingUsers ? "Đang tải danh sách nhân sự..." : "-- Tìm và chọn Thư ký Hội đồng --"}
                    searchPlaceholder="Tìm theo tên, email, mã số cán bộ..."
                    emptyMessage="Không tìm thấy nhân sự phù hợp"
                    clearable={true}
                    isLoading={isLoadingUsers}
                  />
                </div>

                {/* Ủy viên hội đồng */}
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Users className="h-4 w-4 text-slate-600" />
                        Danh sách Ủy viên Hội đồng ({validMemberCount}){" "}
                        <span className="text-red-500">*</span>
                      </Label>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Tối thiểu 1 Ủy viên để đảm bảo hội đồng có ít nhất 3 thành viên.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addMemberRow}
                      className="h-7 text-xs border-slate-300 text-[#21409A] hover:bg-blue-50 cursor-pointer"
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" /> Thêm ủy viên
                    </Button>
                  </div>

                  {/* List of Member Rows */}
                  <div className="space-y-2.5 pt-1">
                    {memberUserIds.map((userId, index) => {
                      const isDuplicate =
                        (userId && userId === chairUserId) ||
                        (userId && userId === secretaryUserId) ||
                        (userId &&
                          memberUserIds.filter((id) => id === userId).length > 1);

                      return (
                        <div
                          key={index}
                          className="flex items-center gap-2 bg-white p-2 rounded-lg border border-slate-200 shadow-2xs"
                        >
                          <span className="w-16 text-[11px] font-semibold text-slate-600 shrink-0 text-center bg-slate-100 py-1 rounded">
                            Ủy viên {index + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <SearchableSelect
                              value={userId}
                              onChange={(val) => updateMemberUser(index, val)}
                              options={userOptions}
                              placeholder="-- Tìm và chọn ủy viên --"
                              searchPlaceholder="Tìm theo tên, email, mã số..."
                              emptyMessage="Không tìm thấy nhân sự phù hợp"
                              clearable={true}
                              error={!!isDuplicate}
                              isLoading={isLoadingUsers}
                            />
                            {isDuplicate && (
                              <p className="text-[10px] text-red-500 mt-1">
                                Nhân sự này đã được chọn trong hội đồng
                              </p>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-400 hover:text-red-500 hover:bg-red-50 shrink-0 cursor-pointer"
                            onClick={() => removeMemberRow(index)}
                            disabled={memberUserIds.length === 1 && index === 0 && !userId}
                            title="Xóa ủy viên"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Right Column: Overview Card & Submit (1 Col) ── */}
          <div className="space-y-6">
            {/* THỐNG KÊ & TIÊU CHUẨN */}
            <Card className="rounded-xl border-slate-200 shadow-xs sticky top-4">
              <CardHeader className="pb-4 border-b border-slate-100">
                <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#21409A]" />
                  Tổng kết Hội đồng
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 space-y-4">
                {/* Level Tag */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <span className="text-xs text-slate-500">Cấp hội đồng:</span>
                  <span
                    className={cn(
                      "px-2.5 py-1 rounded-full text-xs font-semibold",
                      level === "KHOA"
                        ? "bg-blue-100 text-[#21409A]"
                        : "bg-purple-100 text-purple-800"
                    )}
                  >
                    {level === "KHOA" ? "Cấp Khoa / Đơn vị" : "Cấp Trường"}
                  </span>
                </div>

                {/* Total Members Count Metric */}
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-1.5">
                  <span className="text-[11px] text-slate-500 font-medium">
                    Tổng số thành viên:
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-[#21409A]">
                      {totalMembersCount}
                    </span>
                    <span className="text-xs text-slate-500">thành viên</span>
                  </div>
                  <div className="pt-1">
                    {totalMembersCount >= 3 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 className="h-3 w-3" />
                        Đạt chuẩn quy định (≥ 3 người)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                        <AlertCircle className="h-3 w-3" />
                        Cần thêm thành viên (Tối thiểu 3 người)
                      </span>
                    )}
                  </div>
                </div>

                {/* Personnel Breakdown */}
                <div className="space-y-2 text-xs">
                  <span className="font-semibold text-slate-700 block">
                    Cơ cấu nhân sự:
                  </span>
                  <ul className="space-y-1.5 text-slate-600">
                    <li className="flex items-center justify-between">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Shield className="h-3 w-3 text-purple-600" /> Chủ tịch:
                      </span>
                      <span className="font-medium text-slate-900 truncate max-w-[150px]">
                        {chairUser?.fullName || "Chưa chọn"}
                      </span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span className="text-slate-500 flex items-center gap-1">
                        <FileText className="h-3 w-3 text-blue-600" /> Thư ký:
                      </span>
                      <span className="font-medium text-slate-900 truncate max-w-[150px]">
                        {secretaryUser?.fullName || "Chưa chọn"}
                      </span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Users className="h-3 w-3 text-slate-500" /> Ủy viên:
                      </span>
                      <span className="font-medium text-slate-900">
                        {validMemberCount} người
                      </span>
                    </li>
                  </ul>
                </div>

                {/* Submit Actions */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <Button
                    type="submit"
                    disabled={isPending || totalMembersCount < 3}
                    className="w-full bg-[#21409A] hover:bg-[#1b347d] text-white text-xs h-9 font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                        Đang thành lập...
                      </>
                    ) : (
                      <>
                        <Shield className="mr-1.5 h-4 w-4" />
                        Thành lập Hội đồng
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate(-1)}
                    disabled={isPending}
                    className="w-full border-slate-200 text-slate-600 hover:bg-slate-100 text-xs h-9 cursor-pointer"
                  >
                    Hủy bỏ
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
