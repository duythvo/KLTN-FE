import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { apiClient } from "@/lib/axios";
import { getErrorMessage } from "@/lib/utils";
import type { InnovationPhaseResponse } from "@/services/innovationRound.types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FlaskConical } from "lucide-react";
import { toast } from "sonner";

/**
 * CÔNG CỤ TEST TẠM THỜI — đưa đợt sáng kiến tới một giai đoạn mà không phải chờ tới ngày (đợt nháp được kích hoạt sớm).
 * Chỉ hiện cho quản trị hệ thống khi backend bật `app.test-tools.enabled=true` (GET /api/test-tools/status có trả lời).
 * Muốn gỡ: xóa thư mục này, dòng <RoundPhaseJumpPanel/> trong RoundOverviewTab.tsx và <RoundPhaseJumpButtons/> trong
 * RoundListTab.tsx (backend: package fit.iuh.testtools).
 */
function useRoundJump(roundId?: string) {
  const { user } = useAuth();
  const admin = user?.roles?.some((r) => r.name === "ADMIN") ?? false;
  const cache = useQueryClient();
  const enabled = useQuery({
    queryKey: ["test-tools-status"],
    queryFn: async () => (await apiClient.get("/api/test-tools/status")).data.result?.enabled === true,
    enabled: admin,
    retry: false,
    staleTime: Infinity,
  });
  const jump = useMutation({
    mutationFn: async (phaseOrder: number) =>
      (await apiClient.post(`/api/test-tools/innovation-rounds/${roundId}/jump`, null, { params: { phaseOrder } }))
        .data,
    onSuccess: (res) => {
      toast.success(res.message ?? "Đã chuyển giai đoạn");
      void cache.invalidateQueries(); // ngày, trạng thái và cửa sổ thao tác đổi ở khắp nơi
    },
    onError: (err) => toast.error(getErrorMessage(err, "Không chuyển được giai đoạn")),
  });
  /** "Kết thúc đợt": ngày kết thúc thành hôm qua, chạy job hằng ngày (chốt phiếu + đóng HĐ Trường, công bố, đợt kết thúc). */
  const finish = useMutation({
    mutationFn: async () => (await apiClient.post(`/api/test-tools/innovation-rounds/${roundId}/finish`)).data,
    onSuccess: (res) => {
      toast.success(res.message ?? "Đã kết thúc đợt");
      void cache.invalidateQueries();
    },
    onError: (err) => toast.error(getErrorMessage(err, "Không kết thúc được đợt")),
  });
  return { visible: admin && !!enabled.data && !!roundId, jump, finish };
}

/** Panel công cụ test: mỗi giai đoạn một nút để đưa đợt tới giai đoạn đó ngay hôm nay. */
export function RoundPhaseJumpPanel({
  roundId,
  phases,
  active,
}: {
  roundId?: string;
  phases: InnovationPhaseResponse[];
  active: boolean;
}) {
  const { visible, jump, finish } = useRoundJump(roundId);
  if (!visible || phases.length === 0) return null;
  const busy = jump.isPending || finish.isPending;

  return (
    <section
      className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4"
      aria-label="Công cụ kiểm thử"
    >
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-900">
        <FlaskConical className="h-4 w-4" aria-hidden />
        Kiểm thử: {active ? "nhảy tới giai đoạn" : "kích hoạt sớm, bắt đầu từ giai đoạn"}
      </div>
      <div className="flex flex-wrap gap-2">
        {phases.map((p, i) => (
          <Button
            key={p.id}
            size="sm"
            variant="outline"
            disabled={busy}
            className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
            onClick={() => jump.mutate(p.phaseOrder ?? i + 1)}
          >
            {i + 1}. {p.name}
          </Button>
        ))}
        {active && (
          <Button
            size="sm"
            variant="soft"
            disabled={busy}
            className="border-red-300 bg-white text-red-800 hover:bg-red-50"
            onClick={() => {
              if (
                window.confirm(
                  "Kết thúc đợt sáng kiến? Lịch đợt sẽ dời để ngày kết thúc là hôm qua, phiếu Trường được chốt và kết quả được công bố.",
                )
              )
                finish.mutate();
            }}
          >
            Kết thúc đợt sáng kiến
          </Button>
        )}
      </div>
    </section>
  );
}

/** Bản gọn cho bảng đợt: mỗi giai đoạn một nút (đợt nháp được kích hoạt trước ngày). */
export function RoundPhaseJumpButtons({
  roundId,
  phaseCount,
  status,
}: {
  roundId: string;
  phaseCount: number;
  status: string;
}) {
  const { visible, jump } = useRoundJump(roundId);
  if (!visible || phaseCount <= 0 || (status !== "DRAFT" && status !== "ACTIVE")) return null;
  return (
    <span
      className="inline-flex items-center gap-1"
      title="Kiểm thử: dời lịch để giai đoạn bắt đầu hôm nay (đợt nháp được kích hoạt luôn)"
    >
      <FlaskConical className="h-4 w-4 text-amber-700" aria-hidden />
      {Array.from({ length: phaseCount }, (_, i) => (
        <Button
          key={i}
          size="sm"
          variant="outline"
          disabled={jump.isPending}
          aria-label={`Kiểm thử: chuyển đợt tới giai đoạn ${i + 1}`}
          className="h-7 w-7 border-amber-300 bg-amber-50 p-0 text-amber-900 hover:bg-amber-100"
          onClick={() => jump.mutate(i + 1)}
        >
          {i + 1}
        </Button>
      ))}
    </span>
  );
}
