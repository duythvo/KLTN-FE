import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Plus, Users, Shield, Clock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CouncilList } from "@/features/councils/components/CouncilList";
import { useAuth } from "@/context/AuthContext";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { useUsers } from "@/features/users/hooks/useUsers";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import { useCreateDeptCouncil } from "@/features/councils/hooks/useCouncils";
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
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

function CreateFacultyCouncilForm({
  onSuccess,
  onCancel,
}: {
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { user } = useAuth();
  const { rounds = [] } = useInnovationRounds({ page: 0, size: 50 });
  const { users = [] } = useUsers({ page: 0, size: 100 });
  const { departments = [] } = useAllDepartments();

  const [selectedRoundId, setSelectedRoundId] = useState<string>("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>("");

  // Sync default department if user has departmentName
  useEffect(() => {
    if (!selectedDepartmentId && user?.departmentName && departments.length > 0) {
      const matched = departments.find((d) => d.departmentName === user.departmentName);
      if (matched) setSelectedDepartmentId(matched.id);
    }
  }, [user, departments, selectedDepartmentId]);

  const [chairUserId, setChairUserId] = useState<string>("");
  const [secretaryUserId, setSecretaryUserId] = useState<string>("");
  const [memberUserIds, setMemberUserIds] = useState<string[]>([]);

  const { mutate: createDept, isPending } = useCreateDeptCouncil();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ code?: string; name: string; finishAt?: string }>();

  const addMemberRow = () => setMemberUserIds((prev) => [...prev, ""]);
  const removeMemberRow = (idx: number) => setMemberUserIds((prev) => prev.filter((_, i) => i !== idx));
  const updateMemberUser = (idx: number, uId: string) =>
    setMemberUserIds((prev) => prev.map((id, i) => (i === idx ? uId : id)));

  const onSubmit = (data: { code?: string; name: string; finishAt?: string }) => {
    if (!chairUserId) {
      toast.error("Vui lòng chọn Chủ tịch Hội đồng");
      return;
    }
    if (!secretaryUserId) {
      toast.error("Vui lòng chọn Thư ký Hội đồng");
      return;
    }

    const membersPayload = [
      { userId: chairUserId, role: "CHU_TICH" as const },
      { userId: secretaryUserId, role: "THU_KY" as const },
      ...memberUserIds.filter(Boolean).map((uId) => ({
        userId: uId,
        role: "UY_VIEN" as const,
      })),
    ];

    if (membersPayload.length < 3) {
      toast.error("Hội đồng thẩm định cần tối thiểu 3 thành viên");
      return;
    }

    createDept(
      {
        code: data.code || undefined,
        name: data.name,
        finishAt: data.finishAt ? new Date(data.finishAt).toISOString() : undefined,
        roundId: selectedRoundId || undefined,
        departmentId: selectedDepartmentId || undefined,
        members: membersPayload,
      },
      {
        onSuccess: () => {
          toast.success("Thành lập Hội đồng cấp Khoa thành công");
          onSuccess();
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || "Thành lập hội đồng thất bại");
        },
      }
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1 max-h-[75vh] overflow-y-auto pr-1">
      <div className="space-y-1.5 rounded-lg border border-blue-100 bg-blue-50/40 p-3">
        <Label className="text-xs font-semibold text-[#21409A]">
          Khoa / Đơn vị thẩm định
        </Label>
        <Select value={selectedDepartmentId} onValueChange={setSelectedDepartmentId}>
          <SelectTrigger className="h-8 text-xs bg-white">
            <SelectValue placeholder="Chọn Khoa phụ trách" />
          </SelectTrigger>
          <SelectContent>
            {departments.map((dept) => (
              <SelectItem key={dept.id} value={dept.id} className="text-xs">
                {dept.departmentName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

        <div className="space-y-1.5">
          <Label htmlFor="finishAt" className="text-xs font-semibold text-slate-700">Hạn hoàn thành</Label>
          <Input id="finishAt" type="date" {...register("finishAt")} className="h-8 text-xs" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="council-name" className="text-xs font-semibold text-slate-700">
          Tên Hội đồng Khoa <span className="text-red-500">*</span>
        </Label>
        <Input
          id="council-name"
          placeholder="Ví dụ: Hội đồng thẩm định sáng kiến Khoa CNTT 2026 – 2027"
          {...register("name", { required: "Vui lòng nhập tên hội đồng" })}
          className="h-8 text-xs"
        />
        {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-[#21409A]" />
          Nhân sự Hội đồng (Tối thiểu 3 người)
        </span>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="w-24 text-xs font-semibold text-slate-600">Chủ tịch HĐ:</span>
            <Select value={chairUserId} onValueChange={setChairUserId}>
              <SelectTrigger className="h-8 text-xs bg-white flex-1">
                <SelectValue placeholder="Chọn Chủ tịch Hội đồng" />
              </SelectTrigger>
              <SelectContent>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id} className="text-xs">
                    {u.fullName} ({u.personalId})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-24 text-xs font-semibold text-slate-600">Thư ký HĐ:</span>
            <Select value={secretaryUserId} onValueChange={setSecretaryUserId}>
              <SelectTrigger className="h-8 text-xs bg-white flex-1">
                <SelectValue placeholder="Chọn Thư ký Hội đồng" />
              </SelectTrigger>
              <SelectContent>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id} className="text-xs">
                    {u.fullName} ({u.personalId})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {memberUserIds.map((mUserId, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-24 text-xs font-medium text-slate-500">Ủy viên {idx + 1}:</span>
              <Select value={mUserId} onValueChange={(val) => updateMemberUser(idx, val)}>
                <SelectTrigger className="h-8 text-xs bg-white flex-1">
                  <SelectValue placeholder="Chọn Ủy viên" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id} className="text-xs">
                      {u.fullName} ({u.personalId})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => removeMemberRow(idx)}
                className="h-8 w-8 p-0 text-slate-400 hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addMemberRow}
            className="text-xs text-[#21409A] gap-1 mt-1"
          >
            <Plus className="h-3.5 w-3.5" /> Thêm Ủy viên
          </Button>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} className="text-xs">
          Hủy
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isPending}
          className="bg-[#21409A] hover:bg-[#1b347d] text-white text-xs min-w-[120px]"
        >
          {isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
          Thành lập hội đồng
        </Button>
      </div>
    </form>
  );
}

export default function FacultyCouncilsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showCreate, setShowCreate] = useState(false);

  const tabParam = searchParams.get("tab") || "list";
  const actionParam = searchParams.get("action");

  const [activeTab, setActiveTab] = useState<string>(
    tabParam === "results" ? "results" : "list"
  );

  useEffect(() => {
    if (actionParam === "create") {
      setShowCreate(true);
    }
    if (tabParam === "results") {
      setActiveTab("results");
    } else {
      setActiveTab("list");
    }
  }, [actionParam, tabParam]);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    const q = new URLSearchParams(searchParams);
    q.set("tab", val);
    q.delete("action");
    setSearchParams(q);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Quản lý Hội đồng Khoa
            </h1>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#21409A] border border-blue-200">
              Cấp Khoa
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Quản lý việc thành lập Hội đồng thẩm định cấp Khoa, phân công sáng kiến và tổng hợp kết quả đánh giá
          </p>
        </div>
        <Button
          onClick={() => setShowCreate(true)}
          className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs gap-1.5 shrink-0"
        >
          <Plus className="h-4 w-4" />
          Thành lập hội đồng Khoa
        </Button>
      </div>

      {/* ── Tabs Navigation ── */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-4">
        <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-xl">
          <TabsTrigger value="list" className="rounded-lg text-xs font-semibold gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#21409A]" />
            Danh sách Hội đồng Khoa
          </TabsTrigger>
          <TabsTrigger value="results" className="rounded-lg text-xs font-semibold gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Kết quả Hội đồng (Đã hoàn thành)
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-0">
          <CouncilList
            level="KHOA"
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
            onCreateClick={() => setShowCreate(true)}
          />
        </TabsContent>

        <TabsContent value="results" className="mt-0">
          <CouncilList
            level="KHOA"
            statusFilter="COMPLETED"
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
          />
        </TabsContent>
      </Tabs>

      {/* ── Dialog Thành lập hội đồng Khoa ── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-[#21409A] text-base font-bold flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Thành lập Hội đồng Thẩm định Cấp Khoa
            </DialogTitle>
          </DialogHeader>
          <CreateFacultyCouncilForm
            onSuccess={() => setShowCreate(false)}
            onCancel={() => setShowCreate(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
