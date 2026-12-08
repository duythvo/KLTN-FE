import { useQuery } from "@tanstack/react-query";
import { duplicateCheckApi } from "./api";

/** Kết quả AI kiểm tra trùng của một sáng kiến (dùng chung cho dải cảnh báo và khối kết quả). Đang kiểm tra: hỏi lại mỗi 10 giây. */
export function useDuplicateCheck(innovationId: string | undefined) {
  return useQuery({
    queryKey: ["duplicate-check", innovationId],
    queryFn: () => duplicateCheckApi.get(innovationId!),
    enabled: !!innovationId,
    refetchInterval: (q) => (q.state.data?.status === "PENDING" ? 10_000 : false),
  });
}
