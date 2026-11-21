import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";

/**
 * Công cụ dữ liệu thử nghiệm của module đánh giá chỉ hiện khi backend bật `app.test-tools.enabled=true`.
 * Khi tắt (chạy thật), controller /api/ees/v1/dev không tồn tại → status trả 404 → ẩn toàn bộ nút seed / reset.
 */
export function useEvaluationDevTools(): boolean {
  const q = useQuery({
    queryKey: ["ees-dev-tools-status"],
    queryFn: async () => (await apiClient.get("/api/ees/v1/dev/status")).data?.result?.enabled === true,
    retry: false,
    staleTime: Infinity,
  });
  return q.data === true;
}
