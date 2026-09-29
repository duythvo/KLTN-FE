import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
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
import { Trash2, UserPlus } from "lucide-react";
import type { CouncilMemberRoleRequest, CouncilMemberRole } from "@/services/council.types";

const DEPARTMENTS_LIST = [
  { id: "11111111-1111-1111-1111-111111111111", name: "Khoa Công nghệ thông tin" },
  { id: "22222222-2222-2222-2222-222222222222", name: "Khoa Điện - Điện tử" },
  { id: "33333333-3333-3333-3333-333333333333", name: "Khoa Cơ khí" },
  { id: "44444444-4444-4444-4444-444444444444", name: "Khoa Quản trị kinh doanh" },
  { id: "55555555-5555-5555-5555-555555555555", name: "Khoa Tài chính - Ngân hàng" },
  { id: "66666666-6666-6666-6666-666666666666", name: "Khoa Ngoại ngữ" },
];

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
  const [customDepartmentId, setCustomDepartmentId] = useState<string>("");
  const [members, setMembers] = useState<CouncilMemberRoleRequest[]>([]);

  const { rounds, isLoading: isRoundsLoading } = useInnovationRounds({ page: 0, size: 100 });
  const { users, isLoading: isUsersLoading } = useUsers({ page: 0, size: 100 });

  const { mutate: createDept, isPending: isDeptPending } = useCreateDeptCouncil();
  const { mutate: createUniv, isPending: isUnivPending } = useCreateUniversityCouncil();
  const isPending = isDeptPending || isUnivPending;

  const { register, handleSubmit, formState: { errors } } = useForm<{
    code?: string;
    name: string;
    finishAt?: string;
  }>();

  const addMemberRow = () => {
    setMembers((prev) => [...prev, { userId: "", role: "UY_VIEN" }]);
  };

  const removeMemberRow = (index: number) => {
    setMembers((prev) => prev.filter((_, i) => i !== index));
  };

  const updateMember = (index: number, field: keyof CouncilMemberRoleRequest, value: string) => {
    setMembers((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const onSubmit = (data: { code?: string; name: string; finishAt?: string }) => {
    const validMembers = members.filter((m) => m.userId.trim() !== "");
    const finalDepartmentId = selectedDepartmentId === "CUSTOM" ? customDepartmentId : selectedDepartmentId;

    const body: CouncilCreateRequest = {
      code: data.code || undefined,
      name: data.name,
      finishAt: data.finishAt ? new Date(`${data.finishAt}T23:59:59.999Z`).toISOString() : undefined,
      level: level,
      reviewCouncilLevel: level,
      departmentId: level === "KHOA" ? (finalDepartmentId || undefined) : undefined,
      roundId: selectedRoundId || undefined,
      members: validMembers,
    };

    const mutate = level === "KHOA" ? createDept : createUniv;
    mutate(body, {
      onSuccess: () => {
        toast.success("Tạo hội đồng thành công");
        onSuccess();
      },
      onError: () => toast.error("Tạo hội đồng thất bại"),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2 max-h-[75vh] overflow-y-auto pr-1">
      {/* 1. Cấp hội đồng */}
      <div className="space-y-1.5">
        <Label className="text-sm font-medium">Cấp hội đồng</Label>
        <Select value={level} onValueChange={(v) => setLevel(v as ReviewCouncilLevel)}>
          <SelectTrigger id="council-level">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="KHOA">Hội đồng Khoa</SelectItem>
            <SelectItem value="TRUONG">Hội đồng Trường</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Khoa / Đơn vị (Chỉ hiện khi Cấp Khoa) */}
      {level === "KHOA" && (
        <div className="space-y-2 rounded-lg border border-blue-100 bg-blue-50/50 p-3">
          <Label className="text-sm font-medium text-[#21409A]">
            Khoa / Đơn vị <span className="text-red-500">*</span>
          </Label>
          <Select value={selectedDepartmentId} onValueChange={setSelectedDepartmentId}>
            <SelectTrigger id="council-department-select" className="bg-white">
              <SelectValue placeholder="Chọn Khoa áp dụng" />
            </SelectTrigger>
            <SelectContent>
              {DEPARTMENTS_LIST.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
              <SelectItem value="CUSTOM" className="italic text-gray-500">
                + Nhập mã Khoa khác (Custom UUID)
              </SelectItem>
            </SelectContent>
          </Select>

          {selectedDepartmentId === "CUSTOM" && (
            <Input
              placeholder="Nhập mã Department ID (UUID)..."
              value={customDepartmentId}
              onChange={(e) => setCustomDepartmentId(e.target.value)}
              className="bg-white text-xs mt-1"
            />
          )}
        </div>
      )}

      {/* 2. Đợt sáng kiến (RoundId) */}
      <div className="space-y-1.5">
        <Label className="text-sm font-medium">
          Đợt sáng kiến <span className="text-[#21409A]">*</span>
        </Label>
        <Select value={selectedRoundId} onValueChange={setSelectedRoundId}>
          <SelectTrigger id="council-round-select">
            <SelectValue placeholder={isRoundsLoading ? "Đang tải đợt sáng kiến..." : "Chọn đợt sáng kiến"} />
          </SelectTrigger>
          <SelectContent>
            {rounds.map((round) => (
              <SelectItem key={round.id} value={round.id}>
                {round.name} {round.acedamicYear ? `(${round.acedamicYear})` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* 3. Mã hội đồng */}
      <div className="space-y-1.5">
        <Label htmlFor="council-code" className="text-sm font-medium">
          Mã hội đồng
        </Label>
        <Input
          id="council-code"
          placeholder="VD: HD-CNTT-2026-01"
          {...register("code")}
        />
      </div>

      {/* 4. Tên hội đồng */}
      <div className="space-y-1.5">
        <Label htmlFor="council-name" className="text-sm font-medium">
          Tên hội đồng <span className="text-red-500">*</span>
        </Label>
        <Input
          id="council-name"
          placeholder="VD: Hội đồng Thẩm định Sáng kiến Khoa CNTT 2026"
          {...register("name", { required: "Tên hội đồng là bắt buộc" })}
          className={errors.name ? "border-red-400" : ""}
        />
        {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
      </div>

      {/* 5. Ngày kết thúc */}
      <div className="space-y-1.5">
        <Label htmlFor="finishAt" className="text-sm font-medium">
          Ngày kết thúc
        </Label>
        <Input id="finishAt" type="date" {...register("finishAt")} />
      </div>

      {/* 6. Chọn Thành viên hội đồng & Vai trò */}
      <div className="rounded-lg border border-gray-200 p-3 space-y-3 bg-gray-50/50">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
            Thành viên hội đồng ({members.length})
          </Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addMemberRow}
            className="border-[#21409A] text-[#21409A] hover:bg-[#21409A] hover:text-white text-xs h-8"
          >
            <UserPlus className="mr-1 h-3.5 w-3.5" />
            Thêm thành viên
          </Button>
        </div>

        {members.length === 0 ? (
          <p className="text-xs text-gray-400 italic">Chưa chọn thành viên nào. Bấm "Thêm thành viên" để chọn.</p>
        ) : (
          <div className="space-y-2">
            {members.map((m, index) => (
              <div key={index} className="flex items-center gap-2 rounded-md border border-gray-200 bg-white p-2 shadow-sm">
                {/* Chọn người dùng */}
                <div className="flex-1">
                  <Select
                    value={m.userId}
                    onValueChange={(val) => updateMember(index, "userId", val)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder={isUsersLoading ? "Đang tải..." : "Chọn thành viên..."} />
                    </SelectTrigger>
                    <SelectContent>
                      {users.map((u) => (
                        <SelectItem key={u.id} value={u.id} className="text-xs">
                          {u.fullName} ({u.personalId ?? u.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Chọn Vai trò */}
                <div className="w-32">
                  <Select
                    value={m.role}
                    onValueChange={(val) => updateMember(index, "role", val as CouncilMemberRole)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CHU_TICH" className="text-xs font-semibold text-amber-700">Chủ tịch</SelectItem>
                      <SelectItem value="THU_KY" className="text-xs font-semibold text-blue-700">Thư ký</SelectItem>
                      <SelectItem value="UY_VIEN" className="text-xs text-gray-700">Ủy viên</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Xóa */}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-gray-400 hover:text-red-500"
                  onClick={() => removeMemberRow(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Buttons */}
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button
          type="submit"
          disabled={isPending}
          className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
        >
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Tạo hội đồng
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
    <div className="mx-auto max-w-7xl space-y-8">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 md:text-3xl">Quản lý Hội đồng</h1>
          <p className="mt-2 text-sm text-gray-500">
            Danh sách hội đồng xét duyệt sáng kiến cấp Khoa và Trường
          </p>
        </div>
        {canCreate && (
          <Button
            id="btn-create-council"
            onClick={() => setShowCreate(true)}
            className="bg-[#21409A] hover:bg-[#21409A]/90 text-white shadow-sm"
          >
            <Plus className="mr-2 h-4 w-4" />
            Tạo hội đồng mới
          </Button>
        )}
      </div>

      {/* ── Main Content ── */}
      <Tabs defaultValue="all" className="w-full">
        <TabsList className="mb-6 grid w-full grid-cols-4 sm:w-auto sm:inline-flex bg-gray-100/80 p-1">
          <TabsTrigger value="all" className="rounded-md">Tất cả</TabsTrigger>
          <TabsTrigger value="my-councils" className="rounded-md">Hội đồng của tôi</TabsTrigger>
          <TabsTrigger value="khoa" className="rounded-md">Cấp Khoa</TabsTrigger>
          <TabsTrigger value="truong" className="rounded-md">Cấp Trường</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <CouncilList onCouncilClick={(id) => navigate(`/councils/${id}`)} />
        </TabsContent>
        <TabsContent value="my-councils" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <CouncilList isMyCouncils={true} onCouncilClick={(id) => navigate(`/councils/${id}`)} />
        </TabsContent>
        <TabsContent value="khoa" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <CouncilList level="KHOA" onCouncilClick={(id) => navigate(`/councils/${id}`)} />
        </TabsContent>
        <TabsContent value="truong" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <CouncilList level="TRUONG" onCouncilClick={(id) => navigate(`/councils/${id}`)} />
        </TabsContent>
      </Tabs>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[#21409A]">Tạo hội đồng mới</DialogTitle>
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
