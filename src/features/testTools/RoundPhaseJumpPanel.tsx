import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { apiClient } from "@/lib/axios";
import { getErrorMessage } from "@/lib/utils";
import type { InnovationPhaseResponse } from "@/services/innovationRound.types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FlaskConical } from "lucide-react";
import { toast } from "sonner";

/**
 * TEMPORARY TEST TOOL — jump an innovation round to a phase without waiting for its date.
 * Shown only to system admins while the backend has `app.test-tools.enabled=true` (GET /api/test-tools/status answers).
 * Remove: delete this folder and the <RoundPhaseJumpPanel/> line in RoundOverviewTab.tsx (backend: package fit.iuh.testtools).
 */
export function RoundPhaseJumpPanel({ roundId, phases, active }: { roundId?: string; phases: InnovationPhaseResponse[]; active: boolean }) {
  const { user } = useAuth();
  const admin = user?.roles?.some((r) => r.name === "ADMIN" || r.name === "QUAN_TRI_VIEN_HE_THONG") ?? false;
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
      (await apiClient.post(`/api/test-tools/innovation-rounds/${roundId}/jump`, null, { params: { phaseOrder } })).data,
    onSuccess: (res) => {
      toast.success(res.message ?? "Đã chuyển giai đoạn");
      void cache.invalidateQueries(); // dates, statuses and windows change everywhere
    },
    onError: (err) => toast.error(getErrorMessage(err, "Không chuyển được giai đoạn")),
  });

  if (!admin || !enabled.data || !roundId || phases.length === 0) return null;

  return (
    <section className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4" aria-label="Công cụ kiểm thử">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-900">
        <FlaskConical className="h-4 w-4" aria-hidden />
        Kiểm thử: nhảy tới giai đoạn
      </div>
      {!active ? (
        <p className="text-sm text-amber-900">Mở đợt (Đang hoạt động) trước khi nhảy giai đoạn.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {phases.map((p, i) => (
            <Button key={p.id} size="sm" variant="outline" disabled={jump.isPending}
              className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
              onClick={() => jump.mutate(p.phaseOrder ?? i + 1)}>
              {i + 1}. {p.name}
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}
