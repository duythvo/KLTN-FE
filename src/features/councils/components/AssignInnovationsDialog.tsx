import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { councilApi } from "@/features/councils/api";
import { useAssignInnovations } from "@/features/councils/hooks/useCouncils";
import { getErrorMessage } from "@/lib/utils";

/** Chọn tay sáng kiến chưa có hội đồng vào hội đồng này. Tác giả ngồi trong hội đồng: chỉ cảnh báo, vẫn chọn được. */
export function AssignInnovationsDialog({
  councilId,
  open,
  onOpenChange,
}: {
  councilId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const list = useQuery({
    queryKey: ["councils", "assignable", councilId],
    queryFn: async () => (await councilApi.assignable(councilId)).data.result ?? [],
    enabled: open,
  });
  const assign = useAssignInnovations(councilId);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const conflicts = (list.data ?? []).filter((i) => picked.includes(i.innovationId) && i.authorMembers > 0).length;

  const submit = () =>
    assign.mutate(picked, {
      onSuccess: () => {
        toast.success(
          `Đã thêm ${picked.length} sáng kiến${conflicts ? ` (${conflicts} bài có tác giả trong hội đồng)` : ""}`,
        );
        setPicked([]);
        onOpenChange(false);
      },
      onError: (e) => toast.error(getErrorMessage(e, "Không thể thêm sáng kiến")),
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setPicked([]);
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-[#21409A]">Thêm sáng kiến</DialogTitle>
        </DialogHeader>
        {list.isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        ) : !list.data?.length ? (
          <p className="py-6 text-center text-sm text-slate-500">Không còn sáng kiến nào chưa có hội đồng.</p>
        ) : (
          <ul className="max-h-[55vh] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {list.data.map((i) => (
              <li key={i.innovationId}>
                <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-[#21409A]"
                    checked={picked.includes(i.innovationId)}
                    onChange={() => toggle(i.innovationId)}
                    aria-label={i.innovationName}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-900">{i.innovationName}</span>
                    <span className="block text-xs text-slate-500">
                      {i.authorName}
                      {i.departmentName ? ` · ${i.departmentName}` : ""}
                    </span>
                  </span>
                  {i.authorMembers > 0 && (
                    <Badge
                      variant="outline"
                      className="shrink-0 gap-1 border-amber-200 bg-amber-50 text-amber-700"
                      title="Tác giả / đồng tác giả là thành viên hội đồng này — vẫn chấm được"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      Tác giả trong HĐ
                    </Badge>
                  )}
                  {i.authorMembers === 0 && i.sameDepartmentMembers > 0 && (
                    <Badge variant="outline" className="shrink-0 border-slate-200 text-slate-600">
                      {i.sameDepartmentMembers} cùng khoa
                    </Badge>
                  )}
                </label>
              </li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          <Button
            disabled={!picked.length || assign.isPending}
            onClick={submit}
            className="bg-[#21409A] text-white hover:bg-[#21409A]/90"
          >
            {assign.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Thêm {picked.length || ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
