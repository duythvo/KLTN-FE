import { Button } from "@/components/ui/button";
import { Card,CardContent,CardHeader,CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useInnovationOperationWindow } from "@/features/innovationRounds/hooks/useInnovationOperationWindow";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import type { InnovationCoInnovationRequest,InnovationCreateRequest } from "@/services/innovation.types";
import { Loader2,Plus,Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useCreateInnovation } from "../hooks/useInnovationMutations";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

interface InnovationFormProps {
  onSuccess?: (id: string) => void;
  onCancel?: () => void;
}

export function InnovationForm({ onSuccess, onCancel }: InnovationFormProps) {
  const { mutate: create, isPending } = useCreateInnovation();
  const { rounds } = useInnovationRounds({ active: true, size: 100 });
  const [coInnovators, setCoInnovators] = useState<InnovationCoInnovationRequest[]>([]);

  const { register, handleSubmit, formState: { errors }, watch, setValue } = useForm<InnovationCreateRequest>({
    defaultValues: { isScore: false, innovationRoundId: "" },
  });

  const isScore = watch("isScore");
  const roundId = watch("innovationRoundId");
  const { data: operationWindow, refetch: refreshWindow } = useInnovationOperationWindow(roundId);

  const addCoInnovator = () =>
    setCoInnovators((prev) => [
      ...prev,
      { coInnovatorFullName: "", coInnovatorDepartmentName: "", contactInfo: "" },
    ]);

  const removeCoInnovator = (idx: number) =>
    setCoInnovators((prev) => prev.filter((_, i) => i !== idx));

  const updateCoInnovator = (
    idx: number,
    field: keyof InnovationCoInnovationRequest,
    value: string
  ) =>
    setCoInnovators((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );

  const onSubmit = async (data: InnovationCreateRequest) => {
    if (!data.innovationRoundId) {
      toast.error("Vui lòng chọn đợt sáng kiến.");
      return;
    }
    const refreshed = await refreshWindow();
    if (refreshed.isError || !refreshed.data?.submissionAllowed) {
      toast.error("Đợt được chọn không trong thời gian tiếp nhận sáng kiến.");
      return;
    }
    const payload: InnovationCreateRequest = {
      ...data,
      formData: data.formData || [],
      attachments: data.attachments || [],
      coInnovations: coInnovators.filter((c) => c.coInnovatorFullName),
    };

    create(payload, {
      onSuccess: (res) => {
        toast.success("Tạo sáng kiến thành công");
        onSuccess?.(res.data.result.id);
      },
      onError: () => toast.error(COMMON_UI_MESSAGES.innovationCreateFailed),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Basic info */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold text-slate-900">
            Thông tin cơ bản
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="innovation-round">Đợt sáng kiến <span className="text-red-500">*</span></Label>
            <Select value={roundId} onValueChange={value => setValue("innovationRoundId", value)}>
              <SelectTrigger id="innovation-round"><SelectValue placeholder="Chọn đợt sáng kiến" /></SelectTrigger>
              <SelectContent>{rounds.map(round => <SelectItem key={round.id} value={round.id}>{round.name}</SelectItem>)}</SelectContent>
            </Select>
            {roundId && !operationWindow?.submissionAllowed && <p role="status" className="text-sm text-slate-600">Đợt này hiện không tiếp nhận sáng kiến.</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="innovationName" className="text-sm font-medium">
              Tên sáng kiến <span className="text-red-500">*</span>
            </Label>
            <Input
              id="innovationName"
              placeholder="Nhập tên sáng kiến..."
              {...register("innovationName", { required: "Tên sáng kiến là bắt buộc" })}
              className={errors.innovationName ? "border-red-400" : ""}
            />
            {errors.innovationName && (
              <p className="text-xs text-red-500">{errors.innovationName.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="basicText" className="text-sm font-medium">
              Nội dung tóm tắt
            </Label>
            <Textarea
              id="basicText"
              placeholder="Mô tả ngắn về sáng kiến..."
              rows={4}
              {...register("basicText")}
            />
          </div>

          <div className="flex items-center gap-3">
            <Switch
              id="isScore"
              checked={!!isScore}
              onCheckedChange={(v) => setValue("isScore", v)}
            />
            <Label htmlFor="isScore" className="cursor-pointer text-sm">
              Đăng ký chấm điểm thi đua
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Co-innovators */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <CardTitle className="text-base font-semibold text-slate-900">
            Đồng tác giả ({coInnovators.length})
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addCoInnovator}
            className="border-[#21409A] text-[#21409A] hover:bg-[#21409A] hover:text-white"
          >
            <Plus className="mr-1 h-4 w-4" />
            Thêm
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {coInnovators.length === 0 && (
            <p className="text-sm text-slate-400">Chưa có đồng tác giả. Nhấn "Thêm" để thêm.</p>
          )}
          {coInnovators.map((co, idx) => (
            <div key={idx} className="space-y-3 rounded-lg border border-slate-100 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">
                  Đồng tác giả {idx + 1}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-slate-400 hover:text-red-500"
                  onClick={() => removeCoInnovator(idx)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-500">Họ tên</Label>
                  <Input
                    placeholder="Nguyễn Văn A"
                    value={co.coInnovatorFullName}
                    onChange={(e) => updateCoInnovator(idx, "coInnovatorFullName", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-500">Đơn vị</Label>
                  <Input
                    placeholder="Khoa CNTT"
                    value={co.coInnovatorDepartmentName ?? ""}
                    onChange={(e) =>
                      updateCoInnovator(idx, "coInnovatorDepartmentName", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs text-slate-500">Liên hệ</Label>
                  <Input
                    placeholder="Email hoặc SĐT"
                    value={co.contactInfo ?? ""}
                    onChange={(e) => updateCoInnovator(idx, "contactInfo", e.target.value)}
                  />
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Separator />

      {/* Actions */}
      <div className="flex justify-end gap-3">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Hủy
          </Button>
        )}
        <Button
          type="submit"
          disabled={isPending || !operationWindow?.submissionAllowed}
          className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
        >
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Lưu sáng kiến
        </Button>
      </div>
    </form>
  );
}
