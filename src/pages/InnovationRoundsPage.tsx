import { useState } from "react";
import { Plus, CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { RoundList } from "@/features/innovationRounds/components/RoundList";
import { useCreateInnovationRound } from "@/features/innovationRounds/hooks/useInnovationRounds";
import type { InnovationRoundCreationRequest } from "@/services/innovationRound.types";
import { useAuth } from "@/context/AuthContext";
import { canManageRounds } from "@/lib/roleUtils";
import { toast } from "sonner";

function CreateRoundForm({
  onSuccess,
  onCancel,
}: {
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { mutate: create, isPending } = useCreateInnovationRound();
  const { register, handleSubmit, formState: { errors } } = useForm<{
    name: string;
    startDate?: string;
    endDate?: string;
    description?: string;
    decisionNumber?: string;
    title?: string;
  }>();

  type FormData = {
    name: string;
    startDate?: string;
    endDate?: string;
    description?: string;
    decisionNumber?: string;
    title?: string;
  };

  const onSubmit = (data: FormData) => {
    const body: InnovationRoundCreationRequest = {
      name: data.name,
      startDate: data.startDate || undefined,
      endDate: data.endDate || undefined,
      description: data.description || undefined,
      innovationRoundStatus: "INACTIVE",
      innovationPhaseRequests: [],
      innovationDecisionRequest:
        data.decisionNumber
          ? { 
              decisionNumber: data.decisionNumber, 
              title: data.title,
              scoringCriteriaRequests: []
            }
          : undefined,
    };

    create(body, {
      onSuccess: () => {
        toast.success("Tạo đợt sáng kiến thành công");
        onSuccess();
      },
      onError: () => toast.error("Tạo đợt sáng kiến thất bại"),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2 max-h-[70vh] overflow-y-auto pr-1">
      <div className="space-y-1.5">
        <Label htmlFor="round-name" className="text-sm font-medium">
          Tên đợt <span className="text-red-500">*</span>
        </Label>
        <Input
          id="round-name"
          placeholder="VD: Đợt sáng kiến 2024-2025"
          {...register("name", { required: "Tên đợt là bắt buộc" })}
          className={errors.name ? "border-red-400" : ""}
        />
        {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="startDate" className="text-sm font-medium">Ngày bắt đầu</Label>
          <Input id="startDate" type="date" {...register("startDate")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="endDate" className="text-sm font-medium">Ngày kết thúc</Label>
          <Input id="endDate" type="date" {...register("endDate")} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="round-desc" className="text-sm font-medium">Mô tả</Label>
        <Textarea id="round-desc" rows={3} {...register("description")} />
      </div>

      <div className="rounded-lg border border-gray-100 p-4 space-y-3">
        <p className="text-sm font-medium text-gray-700">Quyết định (tùy chọn)</p>
        <div className="space-y-1.5">
          <Label className="text-xs text-gray-500">Số quyết định</Label>
          <Input placeholder="VD: 123/QĐ-IUH" {...register("decisionNumber")} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-gray-500">Tiêu đề quyết định</Label>
          <Input placeholder="Tiêu đề quyết định ban hành" {...register("title")} />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Hủy</Button>
        <Button
          type="submit"
          disabled={isPending}
          className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
        >
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Tạo đợt
        </Button>
      </div>
    </form>
  );
}

export default function InnovationRoundsPage() {
  const { user } = useAuth();
  const [showCreate, setShowCreate] = useState(false);
  const canCreate = canManageRounds(user);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 md:text-3xl">Đợt Sáng kiến</h1>
          <p className="mt-2 text-sm text-gray-500">
            Quản lý các đợt thu thập và xét duyệt sáng kiến
          </p>
        </div>
        {canCreate && (
          <Button
            id="btn-create-round"
            onClick={() => setShowCreate(true)}
            className="bg-[#21409A] hover:bg-[#21409A]/90 text-white shadow-sm"
          >
            <Plus className="mr-2 h-4 w-4" />
            Tạo đợt mới
          </Button>
        )}
      </div>

      <RoundList />

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[#21409A]">
              <CalendarRange className="mr-2 inline h-5 w-5" />
              Tạo đợt sáng kiến mới
            </DialogTitle>
          </DialogHeader>
          <CreateRoundForm
            onSuccess={() => setShowCreate(false)}
            onCancel={() => setShowCreate(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
