import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowUpCircle, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import type { FormTemplateListResponse, V3UpgradeResponse } from "@/services/formTemplate.types";
import { errorMessage } from "./templateMeta";

/**
 * "Nâng cấp lên v3" of a v2 template: a dry run shows what is converted ({{markers}} → Word content controls), then
 * the upgrade adds a v3 version (the v2 one stays in the version history). Used by the v3 workspace and by the
 * "Cấu hình biểu mẫu" tab of the innovation rounds.
 */
export function UpgradeDialog({ template, onClose, onDone }: { template: FormTemplateListResponse; onClose: () => void; onDone: (id: string) => Promise<void> }) {
  const check = useQuery({
    queryKey: ["templates-v3", "upgrade-check", template.id],
    queryFn: async () => (await markerTemplateApi.upgradeToV3(template.id, true)).data.result,
    retry: false,
  });
  const run = useMutation({
    mutationFn: async () => (await markerTemplateApi.upgradeToV3(template.id, false)).data.result,
    onSuccess: async (r: V3UpgradeResponse) => { toast.success(`Đã nâng cấp lên v3 (phiên bản ${r.version?.versionNumber}).`); await onDone(template.id); },
  });
  const report = check.data;
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !run.isPending) onClose(); }}>
      <DialogContent className="sm:max-w-lg" data-upgrade-dialog>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="size-5 text-amber-600" />Nâng cấp lên v3</DialogTitle>
          <DialogDescription className="break-words">“{template.name}”: các marker {"{{…}}"} được đổi thành biến Word (content control). Bản v2 vẫn được giữ trong lịch sử phiên bản.</DialogDescription>
        </DialogHeader>
        {check.isPending && <p role="status" className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" />Đang chạy thử chuyển đổi…</p>}
        {check.isError && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{errorMessage(check.error, "Không chuyển đổi được biểu mẫu này.")}</p>}
        {report && (
          <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" data-upgrade-report>
            <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-4" />Chạy thử thành công</p>
            <ul className="list-disc pl-5">
              <li>{report.convertedMarkers} marker sẽ thành biến Word</li>
              <li>{report.fieldCount} trường giữ nguyên cấu hình (nhãn, kiểu, bắt buộc, lựa chọn, cột bảng)</li>
            </ul>
            {report.warnings.map((w) => <p key={w} className="text-amber-800">⚠ {w}</p>)}
          </div>
        )}
        {run.isError && <p role="alert" className="text-sm text-red-700">{errorMessage(run.error, "Nâng cấp thất bại.")}</p>}
        <DialogFooter>
          <Button variant="outline" disabled={run.isPending} onClick={onClose}>Huỷ</Button>
          <Button className="bg-amber-600 text-white hover:bg-amber-700" disabled={!report || run.isPending} onClick={() => run.mutate()}>
            {run.isPending ? <><Loader2 className="size-4 animate-spin" />Đang nâng cấp…</> : <><ArrowUpCircle className="size-4" />Nâng cấp & mở trình soạn thảo</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
