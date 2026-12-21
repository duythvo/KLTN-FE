import { useQuery } from "@tanstack/react-query";
import type { TimelineEvent } from "@/components/common/StepTimeline";
import { apiClient } from "@/lib/axios";

interface HistoryEventDto {
  step: string;
  label: string;
  at: string;
  actor?: string | null;
  note?: string | null;
  tone?: TimelineEvent["tone"];
}

/** Các mốc chuyển giai đoạn của hồ sơ: Nộp → Xếp vào hội đồng → Kết luận Khoa / Trường → Công nhận. */
export function useInnovationHistory(id?: string) {
  return useQuery({
    queryKey: ["innovation-history", id],
    enabled: !!id,
    queryFn: async (): Promise<TimelineEvent[]> => {
      const res = await apiClient.get<{ result: HistoryEventDto[] }>(`/api/innovations/${id}/history`);
      return (res.data.result ?? []).map((e) => ({
        step: e.step,
        label: e.label,
        at: e.at,
        actor: e.actor ?? undefined,
        note: e.note,
        tone: e.tone ?? "default",
      }));
    },
  });
}

/**
 * "Cập nhật sáng kiến" lấy từ updatedAt — trường này đổi cả khi đổi trạng thái / chấm điểm,
 * nên chỉ hiện khi hồ sơ còn ở tay tác giả (nháp / đã nộp chưa vào hội đồng) và không trùng lúc nộp.
 */
export function showDraftUpdate(
  status: string | undefined,
  createdAt?: string,
  updatedAt?: string,
  submittedAt?: string,
) {
  if (!updatedAt || updatedAt === createdAt) return false;
  if (status !== "DRAFT" && status !== "SUBMITTED") return false;
  if (!submittedAt) return true;
  return Math.abs(new Date(updatedAt).getTime() - new Date(submittedAt).getTime()) > 60_000;
}
