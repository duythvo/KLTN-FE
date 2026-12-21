import { useQuery } from "@tanstack/react-query";
import { innovationRoundApi } from "../api";

/** Hôm nay đợt đang mở thao tác nào (nộp, chấm Khoa, chấm Trường, công bố). */
export function useInnovationOperationWindow(roundId?: string) {
  return useQuery({
    queryKey: ["innovation-operation-window", roundId],
    queryFn: async () => (await innovationRoundApi.getOperationWindow(roundId!)).data.result,
    enabled: !!roundId,
    staleTime: 0,
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always",
  });
}
