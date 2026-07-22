import { useState } from "react";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useScoreInnovation } from "../hooks/useCouncils";
import type { CouncilScoreRequest } from "@/services/council.types";
import { toast } from "sonner";

interface ScoreDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  councilId: string;
  innovationId: string;
  innovationName: string;
}

const SCORE_LEVELS = [
  { value: "EXCELLENT", label: "Xuất sắc" },
  { value: "GOOD", label: "Tốt" },
  { value: "AVERAGE", label: "Đạt" },
  { value: "BELOW_AVERAGE", label: "Không đạt" },
];

export function ScoreDialog({
  open,
  onOpenChange,
  councilId,
  innovationId,
  innovationName,
}: ScoreDialogProps) {
  const { mutate: score, isPending } = useScoreInnovation(councilId, innovationId);
  const [scoreLevel, setScoreLevel] = useState("");
  const { register, handleSubmit, formState: { errors }, reset } = useForm<{
    actualScore: number;
    comment?: string;
  }>();

  const onSubmit = (data: { actualScore: number; comment?: string }) => {
    const body: CouncilScoreRequest = {
      actualScore: Number(data.actualScore),
      scoreLevel: scoreLevel || undefined,
      content: data.comment ? { comment: data.comment } : undefined,
    };

    score(body, {
      onSuccess: () => {
        toast.success("Đã chấm điểm thành công");
        reset();
        setScoreLevel("");
        onOpenChange(false);
      },
      onError: () => toast.error("Chấm điểm thất bại"),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[#21409A]">Chấm điểm sáng kiến</DialogTitle>
          <DialogDescription className="line-clamp-2 text-sm text-gray-500">
            {innovationName}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="actualScore" className="text-sm font-medium">
              Điểm số <span className="text-red-500">*</span>
            </Label>
            <Input
              id="actualScore"
              type="number"
              min={0}
              max={100}
              placeholder="0 – 100"
              {...register("actualScore", {
                required: "Vui lòng nhập điểm",
                min: { value: 0, message: "Điểm tối thiểu là 0" },
                max: { value: 100, message: "Điểm tối đa là 100" },
              })}
              className={errors.actualScore ? "border-red-400" : ""}
            />
            {errors.actualScore && (
              <p className="text-xs text-red-500">{errors.actualScore.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Xếp loại</Label>
            <Select value={scoreLevel} onValueChange={setScoreLevel}>
              <SelectTrigger id="score-level-select">
                <SelectValue placeholder="Chọn xếp loại (tùy chọn)" />
              </SelectTrigger>
              <SelectContent>
                {SCORE_LEVELS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="comment" className="text-sm font-medium">
              Nhận xét
            </Label>
            <textarea
              id="comment"
              rows={3}
              placeholder="Nhận xét về sáng kiến (tùy chọn)"
              {...register("comment")}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Xác nhận chấm điểm
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
