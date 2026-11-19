import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminError } from "@/features/systemAdmin/api";
import type { PartyCell, PartyCellRequest } from "@/services/user.types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Edit2, Flag, Loader2, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { partyCellApi } from "./api";
import { partyCellKeys, usePartyCells } from "./hooks/usePartyCells";
import { useUsers } from "./hooks/useUsers";

const NONE = "__none__";

/** Admin dialog: list, create and edit party cells (Chi bộ). Members are set on each user account. */
export function PartyCellsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: cells = [], isLoading } = usePartyCells();
  const [editing, setEditing] = useState<PartyCell | "new" | null>(null);

  return (
    <Dialog open={open} onOpenChange={(value) => { onOpenChange(value); if (!value) setEditing(null); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-[#21409A] flex items-center gap-2">
            <Flag className="h-5 w-5" />
            Quản lý Chi bộ
          </DialogTitle>
        </DialogHeader>
        {editing ? (
          <PartyCellForm cell={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">
              Đảng viên được gán vào Chi bộ trong form sửa từng tài khoản.
            </p>
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#21409A]" />
            ) : cells.length === 0 ? (
              <p className="text-sm text-slate-500">Chưa có Chi bộ nào.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100">
                {cells.map((cell) => (
                  <li key={cell.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span>
                      <span className="font-mono text-xs text-[#21409A]">{cell.code}</span>{" "}
                      <span className="text-slate-900">{cell.name}</span>
                    </span>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(cell)} aria-label={`Sửa ${cell.name}`}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex justify-end">
              <Button onClick={() => setEditing("new")} className="bg-[#21409A] hover:bg-[#1b347d] text-white gap-1.5" size="sm">
                <Plus className="h-3.5 w-3.5" />
                Thêm Chi bộ
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PartyCellForm({ cell, onDone }: { cell: PartyCell | null; onDone: () => void }) {
  const qc = useQueryClient();
  const { users: secretaries } = useUsers({ roleName: "BI_THU_CHI_BO", size: 200 });
  const [form, setForm] = useState<PartyCellRequest>({
    code: cell?.code ?? "",
    name: cell?.name ?? "",
    description: cell?.description ?? "",
    secretaryId: cell?.secretaryId ?? "",
  });
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: (body: PartyCellRequest) => (cell ? partyCellApi.update(cell.id, body) : partyCellApi.create(body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: partyCellKeys });
      toast.success(cell ? "Đã cập nhật Chi bộ" : "Đã thêm Chi bộ");
      onDone();
    },
    onError: (e) => setError(adminError(e)),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        save.mutate(form);
      }}
    >
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="cell-code">Mã</Label>
          <Input id="cell-code" required maxLength={50} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="CB_CNTT" />
        </div>
        <div className="col-span-2 space-y-1.5">
          <Label htmlFor="cell-name">Tên Chi bộ</Label>
          <Input id="cell-name" required maxLength={255} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cell-secretary">Bí thư (tài khoản có vai trò Bí thư Chi bộ)</Label>
        <Select value={form.secretaryId || NONE} onValueChange={(v) => setForm({ ...form, secretaryId: v === NONE ? "" : v })}>
          <SelectTrigger id="cell-secretary">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>Chưa chọn</SelectItem>
            {secretaries.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.fullName} ({u.personalId})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cell-description">Mô tả</Label>
        <Input id="cell-description" value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </div>
      <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
        <Button type="button" variant="outline" onClick={onDone}>Quay lại</Button>
        <Button type="submit" disabled={save.isPending} className="bg-[#21409A] hover:bg-[#21409A]/90 text-white">
          {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Lưu
        </Button>
      </div>
    </form>
  );
}
