import { useState } from "react";
import { draftKey, readDraft, useAutoSaveDraft } from "@/lib/localDraft";
import { useAuth } from "@/context/AuthContext";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { extensionRequestApi } from "./api";
import { getErrorMessage } from "@/lib/utils";

/** Khoa đề nghị Phòng QLKH gia hạn: gửi thông báo cho QLKH (QLKH sửa đợt thì khoa được báo lại). */
export function ExtensionRequestDialog({
  roundId,
  departmentId,
  frameEnd,
  open,
  onOpenChange,
}: {
  roundId: string;
  departmentId: string;
  frameEnd?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  // đang viết dở lưu ở trình duyệt; xoá khi gửi xong
  const localKey = draftKey(useAuth().user?.id, `extension-request:${roundId}:${departmentId}`);
  const [until, setUntil] = useState(() => readDraft<{ until: string; reason: string }>(localKey)?.value.until ?? "");
  const [reason, setReason] = useState(
    () => readDraft<{ until: string; reason: string }>(localKey)?.value.reason ?? "",
  );
  const discardLocal = useAutoSaveDraft(localKey, { until, reason }, { isEmpty: (d) => !d.until && !d.reason.trim() });
  const send = useMutation({
    mutationFn: () => extensionRequestApi.send(roundId, departmentId, { until, reason: reason.trim() }),
    onSuccess: () => {
      discardLocal();
      toast.success("Đã gửi đề nghị tới Phòng QLKH");
      setUntil("");
      setReason("");
      onOpenChange(false);
    },
    onError: (e) => toast.error(getErrorMessage(e, "Không gửi được đề nghị")),
  });
  const tooEarly = !!until && !!frameEnd && until <= frameEnd;
  const valid = !!until && !tooEarly && reason.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Đề nghị gia hạn</DialogTitle>
          <DialogDescription>Gửi tới Phòng QLKH. Khi đợt được sửa, khoa sẽ nhận thông báo.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) send.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="ext-until">
              Gia hạn đến <span className="text-red-600">*</span>
            </Label>
            <Input
              id="ext-until"
              type="date"
              required
              value={until}
              min={frameEnd ?? undefined}
              onChange={(e) => setUntil(e.target.value)}
              aria-invalid={tooEarly || undefined}
              aria-describedby={tooEarly ? "ext-until-err" : undefined}
            />
            {tooEarly && (
              <p id="ext-until-err" className="text-sm text-red-700">
                Chọn ngày sau hạn hiện tại của khung Trường giao.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="ext-reason">
              Lý do <span className="text-red-600">*</span>
            </Label>
            <Textarea
              id="ext-reason"
              required
              rows={3}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Huỷ
            </Button>
            <Button
              type="submit"
              className="bg-[#21409A] text-white hover:bg-[#21409A]/90"
              disabled={!valid || send.isPending}
            >
              {send.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Gửi đề nghị
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
