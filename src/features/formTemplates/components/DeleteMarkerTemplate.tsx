import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { formTemplateApi } from "../api";

/** Nút xóa biểu mẫu kèm hộp xác nhận. */
export function DeleteMarkerTemplate({
  id,
  name,
  disabled,
  onDeleted,
}: {
  id: string;
  name: string;
  disabled?: boolean;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirm, confirmDialog] = useConfirmDialog();
  const cache = useQueryClient();
  const remove = async () => {
    const ok = await confirm({
      title: "Xóa template?",
      description: (
        <>
          Template <strong className="break-words text-slate-900 [overflow-wrap:anywhere]">{name}</strong> cùng các
          phiên bản, dữ liệu điền và tài liệu đã tạo sẽ bị xóa vĩnh viễn.
        </>
      ),
    });
    if (!ok) return;
    setBusy(true);
    try {
      await formTemplateApi.delete(id);
      await cache.invalidateQueries();
      onDeleted();
    } catch {
      toast.error("Không thể xóa template");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button variant="dangerSoft" disabled={disabled || busy} onClick={() => void remove()}>
        <Trash2 className="mr-2 size-4" />
        {busy ? "Đang xóa…" : "Xóa template"}
      </Button>
      {confirmDialog}
    </>
  );
}
