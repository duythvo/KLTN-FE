import { useState, useEffect } from "react";
import { format } from "date-fns";
import {
  Loader2,
  Edit,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  DialogFooter,
} from "@/components/ui/dialog";
import { useUpdateInnovationRound } from "../hooks/useInnovationRounds";
import type {
  InnovationRoundResponse,
  InnovationRoundStatus,
} from "@/services/innovationRound.types";
import { toast } from "sonner";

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
  const [status, setStatus] = useState<InnovationRoundStatus>("DRAFT");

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
      setStatus(round.innovationRoundStatus || "DRAFT");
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
          innovationRoundStatus: status,
        },
      },
      {
        onSuccess: () => {
          toast.success("Cập nhật thông tin đợt sáng kiến thành công");
          onClose();
        },
        onError: (err: any) => {
          toast.error(
            err.response?.data?.message || "Cập nhật thất bại. Vui lòng thử lại."
          );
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
            <Label className="text-xs font-semibold text-gray-800">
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
              <Label className="text-xs font-semibold text-gray-800">
                Năm học
              </Label>
              <Input
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="VD: 2024-2025"
                className="bg-white"
              />
            </div>

            {/* Trạng thái */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-800">
                Trạng thái đợt
              </Label>
              <Select
                value={status}
                onValueChange={(val: InnovationRoundStatus) => setStatus(val)}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DRAFT">Bản nháp</SelectItem>
                  <SelectItem value="OPEN">Đang mở nhận hồ sơ</SelectItem>
                  <SelectItem value="ACTIVE">Đang hoạt động</SelectItem>
                  <SelectItem value="COMPLETED">Đã hoàn thành</SelectItem>
                  <SelectItem value="INACTIVE">Tạm dừng</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Ngày bắt đầu - Ngày kết thúc */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-800">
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
              <Label className="text-xs font-semibold text-gray-800">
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
            <Label className="text-xs font-semibold text-gray-800">Mô tả</Label>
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
