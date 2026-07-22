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

function CreateCouncilForm({
  onSuccess,
  onCancel,
}: {
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [level, setLevel] = useState<ReviewCouncilLevel>("KHOA");
  const { mutate: createDept, isPending: isDeptPending } = useCreateDeptCouncil();
  const { mutate: createUniv, isPending: isUnivPending } = useCreateUniversityCouncil();
  const isPending = isDeptPending || isUnivPending;

  const { register, handleSubmit, formState: { errors } } = useForm<{
    name: string;
    finishAt?: string;
  }>();

  const onSubmit = (data: { name: string; finishAt?: string }) => {
    const body: CouncilCreateRequest = {
      name: data.name,
      finishAt: data.finishAt ? new Date(`${data.finishAt}T23:59:59.999Z`).toISOString() : undefined,
      reviewCouncilLevel: level,
      memberIds: [],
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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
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

      <div className="space-y-1.5">
        <Label htmlFor="council-name" className="text-sm font-medium">
          Tên hội đồng <span className="text-red-500">*</span>
        </Label>
        <Input
          id="council-name"
          placeholder="VD: Hội đồng Khoa CNTT 2024"
          {...register("name", { required: "Tên hội đồng là bắt buộc" })}
          className={errors.name ? "border-red-400" : ""}
        />
        {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="finishAt" className="text-sm font-medium">
          Ngày kết thúc
        </Label>
        <Input id="finishAt" type="date" {...register("finishAt")} />
      </div>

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
        <TabsList className="mb-6 grid w-full grid-cols-3 sm:w-auto sm:inline-flex bg-gray-100/80 p-1">
          <TabsTrigger value="all" className="rounded-md">Tất cả</TabsTrigger>
          <TabsTrigger value="khoa" className="rounded-md">Cấp Khoa</TabsTrigger>
          <TabsTrigger value="truong" className="rounded-md">Cấp Trường</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <CouncilList onCouncilClick={(id) => navigate(`/councils/${id}`)} />
        </TabsContent>
        <TabsContent value="khoa" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <CouncilList level="KHOA" onCouncilClick={(id) => navigate(`/councils/${id}`)} />
        </TabsContent>
        <TabsContent value="truong" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <CouncilList level="TRUONG" onCouncilClick={(id) => navigate(`/councils/${id}`)} />
        </TabsContent>
      </Tabs>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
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
