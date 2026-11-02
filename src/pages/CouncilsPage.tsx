import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Users, Shield, FileText, CheckCircle2, History, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { CouncilList } from "@/features/councils/components/CouncilList";
import {
  useCreateDeptCouncil,
  useCreateUniversityCouncil,
} from "@/features/councils/hooks/useCouncils";
import type { CouncilCreateRequest, ReviewCouncilLevel } from "@/services/council.types";
import { useAuth } from "@/context/AuthContext";
import { canManageCouncils } from "@/lib/roleUtils";
import { toast } from "sonner";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { useUsers } from "@/features/users/hooks/useUsers";
import { Trash2 } from "lucide-react";
import type { CouncilMemberRoleRequest } from "@/services/council.types";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";

function CreateCouncilForm({
  onSuccess,
  onCancel,
}: {
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [level, setLevel] = useState<ReviewCouncilLevel>("KHOA");
  const [selectedRoundId, setSelectedRoundId] = useState<string>("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>("");

  // Role selections: Chair, Secretary, and Member list
  const [chairUserId, setChairUserId] = useState<string>("");
  const [secretaryUserId, setSecretaryUserId] = useState<string>("");
  const [memberUserIds, setMemberUserIds] = useState<string[]>([]);
  const [assignedInnovationsCountEst, setAssignedInnovationsCountEst] = useState<number>(5);

  const { rounds = [] } = useInnovationRounds({ page: 0, size: 50 });
  const { users = [] } = useUsers({ page: 0, size: 100 });
  const { departments: departmentsList = [] } = useAllDepartments();

  const { mutate: createDept, isPending: isDeptPending } = useCreateDeptCouncil();
  const { mutate: createUniv, isPending: isUnivPending } = useCreateUniversityCouncil();
  const isPending = isDeptPending || isUnivPending;

  const { register, handleSubmit, formState: { errors } } = useForm<{
    code?: string;
    name: string;
    finishAt?: string;
  }>();

  // Add an empty member row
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

  // Component Thống kê tổng thành viên & Sáng kiến sẽ được gán
  const totalMembersCount = useMemo(() => {
    let count = 0;
    if (chairUserId) count++;
    if (secretaryUserId) count++;
    count += memberUserIds.filter(Boolean).length;
    return count;
  }, [chairUserId, secretaryUserId, memberUserIds]);

  const onSubmit = (data: { code?: string; name: string; finishAt?: string }) => {
    if (!chairUserId) {
      toast.error("Vui lòng chọn Chủ tịch hội đồng");
      return;
    }
    if (!secretaryUserId) {
      toast.error("Vui lòng chọn Thư ký hội đồng");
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

    // Build member payload
    const allMembers: CouncilMemberRoleRequest[] = [
      { userId: chairUserId, role: "CHU_TICH" },
      { userId: secretaryUserId, role: "THU_KY" },
      ...validMemberIds.map((uId) => ({ userId: uId, role: "UY_VIEN" as const })),
    ];

    const finalDepartmentId = selectedDepartmentId;

    const body: CouncilCreateRequest = {
      code: data.code || undefined,
      name: data.name,
      finishAt: data.finishAt ? new Date(`${data.finishAt}T23:59:59.999Z`).toISOString() : undefined,
      level,
      reviewCouncilLevel: level,
      departmentId: level === "KHOA" ? (finalDepartmentId || undefined) : undefined,
      roundId: selectedRoundId || undefined,
      members: allMembers,
    };

    const mutate = level === "KHOA" ? createDept : createUniv;
    mutate(body, {
      onSuccess: () => {
        toast.success("Thành lập hội đồng thẩm định thành công");
        onSuccess();
      },
      onError: (err: any) => {
        toast.error(err.response?.data?.message || "Tạo hội đồng thất bại");
      },
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1 max-h-[75vh] overflow-y-auto pr-1">
      {/* 1. Cấp hội đồng */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">Cấp hội đồng</Label>
          <Select value={level} onValueChange={(v) => setLevel(v as ReviewCouncilLevel)}>
            <SelectTrigger id="council-level" className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="KHOA" className="text-xs">Hội đồng Cấp Khoa</SelectItem>
              <SelectItem value="TRUONG" className="text-xs">Hội đồng Cấp Trường</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">Đợt sáng kiến áp dụng</Label>
          <Select value={selectedRoundId} onValueChange={setSelectedRoundId}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Chọn đợt sáng kiến" />
            </SelectTrigger>
            <SelectContent>
              {rounds.map((r) => (
                <SelectItem key={r.id} value={r.id} className="text-xs">
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Khoa / Đơn vị (Chỉ hiện khi Cấp Khoa) */}
      {level === "KHOA" && (
        <div className="space-y-1.5 rounded-lg border border-blue-100 bg-blue-50/40 p-3">
          <Label className="text-xs font-semibold text-[#21409A]">
            Khoa / Đơn vị thẩm định <span className="text-red-500">*</span>
          </Label>
          <Select value={selectedDepartmentId} onValueChange={setSelectedDepartmentId}>
            <SelectTrigger id="council-department-select" className="h-8 text-xs bg-white">
              <SelectValue placeholder="Chọn Khoa phụ trách" />
            </SelectTrigger>
            <SelectContent>
              {departmentsList.map((dept) => (
                <SelectItem key={dept.id} value={dept.id} className="text-xs">
                  {dept.departmentName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Tên hội đồng */}
      <div className="space-y-1.5">
        <Label htmlFor="council-name" className="text-xs font-semibold text-slate-700">
          Tên Hội đồng <span className="text-red-500">*</span>
        </Label>
        <Input
          id="council-name"
          placeholder="Ví dụ: Hội đồng thẩm định sáng kiến Khoa CNTT 2026 – 2027"
          {...register("name", { required: "Vui lòng nhập tên hội đồng" })}
          className="h-8 text-xs"
        />
        {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
      </div>

      {/* Mã & Hạn hoàn thành */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="council-code" className="text-xs font-semibold text-slate-700">
            Mã hội đồng (tùy chọn)
          </Label>
          <Input
            id="council-code"
            placeholder="Tự sinh nếu để trống"
            {...register("code")}
            className="h-8 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="finishAt" className="text-xs font-semibold text-slate-700">
            Hạn kết thúc thẩm định
          </Label>
          <Input id="finishAt" type="date" {...register("finishAt")} className="h-8 text-xs" />
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* 2. THÀNH LẬP HỘI ĐỒNG (CHỦ TỊCH, THƯ KÝ, ỦY VIÊN)                   */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-[#21409A]" />
          Nhân sự Hội đồng Thẩm định
        </span>

        {/* Chủ tịch hội đồng */}
        <div className="space-y-1.5 bg-white p-3 rounded-lg border border-slate-200">
          <Label className="text-xs font-bold text-purple-700 flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5" />
            Chủ tịch Hội đồng <span className="text-red-500">*</span>
          </Label>
          <Select value={chairUserId} onValueChange={setChairUserId}>
            <SelectTrigger className="h-8 text-xs bg-white">
              <SelectValue placeholder="-- Chọn Chủ tịch hội đồng --" />
            </SelectTrigger>
            <SelectContent>
              {users.map((u) => (
                <SelectItem key={u.id} value={u.id} className="text-xs">
                  {u.fullName} ({u.email || u.personalId})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Thư ký hội đồng */}
        <div className="space-y-1.5 bg-white p-3 rounded-lg border border-slate-200">
          <Label className="text-xs font-bold text-blue-700 flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            Thư ký Hội đồng <span className="text-red-500">*</span>
          </Label>
          <Select value={secretaryUserId} onValueChange={setSecretaryUserId}>
            <SelectTrigger className="h-8 text-xs bg-white">
              <SelectValue placeholder="-- Chọn Thư ký hội đồng --" />
            </SelectTrigger>
            <SelectContent>
              {users.map((u) => (
                <SelectItem key={u.id} value={u.id} className="text-xs">
                  {u.fullName} ({u.email || u.personalId})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Thành viên hội đồng (Ủy viên) */}
        <div className="space-y-2 bg-white p-3 rounded-lg border border-slate-200">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-bold text-slate-700">
              Ủy viên Hội đồng ({memberUserIds.length})
            </Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addMemberRow}
              className="h-6 text-[11px] border-slate-300 text-[#21409A]"
            >
              <Plus className="mr-1 h-3 w-3" /> Thêm ủy viên
            </Button>
          </div>

          <div className="space-y-2 pt-1">
            {memberUserIds.map((userId, index) => (
              <div key={index} className="flex items-center gap-2">
                <Select
                  value={userId}
                  onValueChange={(val) => updateMemberUser(index, val)}
                >
                  <SelectTrigger className="h-8 text-xs bg-white flex-1">
                    <SelectValue placeholder={`Ủy viên ${index + 1}`} />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map((u) => (
                      <SelectItem key={u.id} value={u.id} className="text-xs">
                        {u.fullName} ({u.email || u.personalId})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-slate-400 hover:text-red-500"
                  onClick={() => removeMemberRow(index)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* COMPONENT THỐNG KÊ TỔNG THÀNH VIÊN & SÁNG KIẾN ĐƯỢC GÁN             */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 space-y-2">
        <span className="text-xs font-bold text-[#21409A] flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4" />
          Thống kê thành lập hội đồng
        </span>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="bg-white p-2.5 rounded-lg border border-blue-100">
            <span className="text-[11px] text-slate-500">Tổng thành viên HĐ:</span>
            <p className="text-base font-extrabold text-[#21409A] mt-0.5">
              {totalMembersCount} thành viên
            </p>
            <p className="text-[10px] text-slate-400">
              {totalMembersCount >= 3 ? "Đạt chuẩn tối thiểu (≥ 3 người)" : "Cần tối thiểu 3 người"}
            </p>
          </div>

          <div className="bg-white p-2.5 rounded-lg border border-blue-100">
            <span className="text-[11px] text-slate-500">Sáng kiến dự kiến gán:</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Input
                type="number"
                min={1}
                max={50}
                value={assignedInnovationsCountEst}
                onChange={(e) => setAssignedInnovationsCountEst(Number(e.target.value))}
                className="h-6 w-14 text-center text-xs font-bold"
              />
              <span className="text-xs font-semibold text-slate-700">sáng kiến</span>
            </div>
            <p className="text-[10px] text-slate-400">Sẽ phân công sau khi tạo</p>
          </div>
        </div>
      </div>

      {/* Buttons */}
      <div className="flex justify-end gap-2 pt-2 border-t">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Hủy
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isPending}
          className="bg-[#21409A] hover:bg-[#21409A]/90 text-white min-w-[120px]"
        >
          {isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
          Thành lập hội đồng
        </Button>
      </div>
    </form>
  );
}

export default function CouncilsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [showCreate, setShowCreate] = useState(false);
  const canCreate = canManageCouncils(user);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý Hội đồng Khoa & Trường
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Danh sách hội đồng thẩm định hiện tại, quá khứ và kết quả đánh giá sáng kiến
          </p>
        </div>
        {canCreate && (
          <Button
            id="btn-create-council"
            onClick={() => setShowCreate(true)}
            className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs whitespace-nowrap shrink-0 text-xs gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Thành lập hội đồng mới
          </Button>
        )}
      </div>

      {/* ── Main Content: Danh sách hiện tại & quá khứ ── */}
      <Tabs defaultValue="active" className="w-full space-y-4">
        <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-xl">
          <TabsTrigger value="active" className="rounded-lg text-xs font-semibold gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#21409A]" />
            Hội đồng hiện tại (Đang hoạt động)
          </TabsTrigger>
          <TabsTrigger value="past" className="rounded-lg text-xs font-semibold gap-1.5">
            <History className="h-3.5 w-3.5 text-slate-500" />
            Hội đồng quá khứ (Đã kết thúc)
          </TabsTrigger>
          <TabsTrigger value="my-councils" className="rounded-lg text-xs font-semibold gap-1.5">
            <Users className="h-3.5 w-3.5 text-blue-600" />
            Hội đồng của tôi
          </TabsTrigger>
          <TabsTrigger value="all" className="rounded-lg text-xs font-semibold">
            Tất cả hội đồng
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Hội đồng hiện tại */}
        <TabsContent value="active" className="mt-0">
          <CouncilList
            activeFilter={true}
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
            onCreateClick={() => setShowCreate(true)}
          />
        </TabsContent>

        {/* Tab 2: Hội đồng quá khứ */}
        <TabsContent value="past" className="mt-0">
          <CouncilList
            statusFilter="COMPLETED"
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
          />
        </TabsContent>

        {/* Tab 3: Hội đồng của tôi */}
        <TabsContent value="my-councils" className="mt-0">
          <CouncilList
            isMyCouncils={true}
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
          />
        </TabsContent>

        {/* Tab 4: Tất cả */}
        <TabsContent value="all" className="mt-0">
          <CouncilList onCouncilClick={(id) => navigate(`/councils/${id}`)} />
        </TabsContent>
      </Tabs>

      {/* Modal Thành lập hội đồng */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-[#21409A] text-base font-bold flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Thành lập Hội đồng Thẩm định Sáng kiến
            </DialogTitle>
          </DialogHeader>
          <CreateCouncilForm
            onSuccess={() => setShowCreate(false)}
            onCancel={() => setShowCreate(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
