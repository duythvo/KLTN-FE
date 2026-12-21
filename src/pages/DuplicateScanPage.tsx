import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { pageHeading } from "@/constants/navigation";
import { format } from "date-fns";
import { DatabaseZap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { aiAdminApi } from "@/features/duplicateCheck/api";

const errorMessage = (e: unknown) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "AI tạm thời không phản hồi.";

/** Kho đối chiếu AI (QLKH / ADMIN): kéo lại kho đối chiếu từ BE (tự chạy 2 giờ sáng) và xem chi phí AI tháng này. */
export default function DuplicateScanPage() {
  const qc = useQueryClient();
  const [confirm, confirmDialog] = useConfirmDialog();
  const sync = useQuery({
    queryKey: ["duplicate-sync"],
    queryFn: aiAdminApi.syncStatus,
    refetchInterval: (q) => (q.state.data?.running ? 3_000 : false),
  });
  const usage = useQuery({
    queryKey: ["ai-usage"],
    queryFn: aiAdminApi.usage,
    refetchInterval: sync.data?.running ? 3_000 : false,
  });
  const startSync = useMutation({
    mutationFn: (force: boolean) => aiAdminApi.sync(force),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["duplicate-sync"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        {...pageHeading("duplicateScan")}
        help="Kho gồm sáng kiến đã công nhận và sáng kiến đã nộp của các đợt. Hệ thống tự đồng bộ lúc 2 giờ sáng; bấm đồng bộ khi cần cập nhật ngay."
      />
      <Card className="border border-slate-200 shadow-xs">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-4">
            <Button
              variant="soft"
              disabled={sync.data?.running || startSync.isPending}
              onClick={() => startSync.mutate(false)}
            >
              {sync.data?.running ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <DatabaseZap className="mr-1.5 h-4 w-4" />
              )}
              Đồng bộ kho đối chiếu
            </Button>
            {!sync.data?.running && (sync.data?.removalBlocked ?? 0) > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="border-rose-300 text-rose-700"
                disabled={startSync.isPending}
                onClick={async () => {
                  if (
                    await confirm({
                      title: "Xoá khỏi kho đối chiếu?",
                      description: (
                        <>
                          Xoá <b>{sync.data?.removalBlocked} sáng kiến</b> mà BE không còn trả về; chỉ xác nhận khi chắc
                          dữ liệu đúng.
                        </>
                      ),
                    })
                  )
                    startSync.mutate(true);
                }}
              >
                Vẫn xoá {sync.data?.removalBlocked} sáng kiến
              </Button>
            )}
          </div>
          <div className="space-y-0.5 text-xs text-slate-500">
            {sync.data?.finishedAt && !sync.data.running && (
              <p>
                Đồng bộ lần cuối {format(new Date(sync.data.finishedAt), "HH:mm dd/MM/yyyy")}
                {sync.data.error ? ` — ${sync.data.error}` : ` — ${sync.data.indexed ?? 0} sáng kiến`}
              </p>
            )}
            {usage.data?.ai?.reason && (
              <p role="status" className="text-amber-700">
                AI đang lỗi: {usage.data.ai.reason}. Hệ thống tạm tìm theo đoạn chữ trùng và tự thử lại AI.
              </p>
            )}
            {!!usage.data?.missingVectors && (
              <p>{usage.data.missingVectors} sáng kiến chưa có dữ liệu AI, sẽ được bổ sung ở lần đồng bộ sau.</p>
            )}
            {usage.data && (
              <p>
                Chi phí AI tháng {usage.data.month}: <b className="text-slate-800">{usage.data.costUsd.toFixed(4)} $</b>{" "}
                / {usage.data.budgetMonthlyUsd} $
              </p>
            )}
          </div>
        </CardContent>
      </Card>
      {confirmDialog}
    </div>
  );
}
