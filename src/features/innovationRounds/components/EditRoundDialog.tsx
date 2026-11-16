import { Button } from "@/components/ui/button";
import {
Dialog,
DialogContent,
DialogFooter,
DialogHeader,
DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
InnovationRoundResponse,
} from "@/services/innovationRound.types";
import { format } from "date-fns";
import {
Edit,
Loader2,
Save,
} from "lucide-react";
import { useEffect,useState } from "react";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { useUpdateInnovationRound } from "../hooks/useInnovationRounds";

interface EditRoundDialogProps {
  round: InnovationRoundResponse | null;
  isOpen: boolean;
  onClose: () => void;
}

export function EditRoundDialog({ round, isOpen, onClose }: EditRoundDialogProps) {
  const [name, setName] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");

  const { mutate: updateRound, isPending } = useUpdateInnovationRound();

  useEffect(() => {
    if (round) {
      setName(round.name || "");
      setAcademicYear(round.acedamicYear || round.academicYear || "");
      setStartDate(
        round.startDate ? format(new Date(round.startDate), "yyyy-MM-dd") : ""
      );
      setEndDate(
        round.endDate ? format(new Date(round.endDate), "yyyy-MM-dd") : ""
      );
      setDescription(round.description || "");
    }
  }, [round]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!round) return;

    if (!name.trim()) {
      toast.error("Tên đợt sáng kiến không được để trống");
      return;
    }

    updateRound(
      {
        id: round.id,
        body: {
          name: name.trim(),
          academicYear,
          acedamicYear: academicYear,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          description: description || undefined,
          innovationRoundStatus: "DRAFT",
        },
      },
      {
        onSuccess: () => {
          toast.success(COMMON_UI_MESSAGES.roundUpdated);
          onClose();
        },
        onError: (err: unknown) => {
          toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.roundUpdateFailed));
        },
      }
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-[#21409A] flex items-center gap-2">
            <Edit className="h-5 w-5" />
            Chỉnh sửa đợt sáng kiến
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {/* Tên đợt */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-800">
              Tên đợt sáng kiến <span className="text-red-500">*</span>
            </Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-white font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Năm học */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-800">
                Năm học
              </Label>
              <Input
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="VD: 2024-2025"
                className="bg-white"
              />
            </div>

          </div>

          {/* Ngày bắt đầu - Ngày kết thúc */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-800">
                Ngày bắt đầu
              </Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-800">
                Ngày kết thúc
              </Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-white"
              />
            </div>
          </div>

          {/* Mô tả */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-800">Mô tả</Label>
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="bg-white text-xs"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-[#21409A] hover:bg-[#21409A]/90 text-white font-medium gap-1.5"
            >
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              <Save className="h-4 w-4" />
              Lưu thay đổi
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
