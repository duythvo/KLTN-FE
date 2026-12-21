import { useState } from "react";
import type { InnovationRoundResponse } from "@/services/innovationRound.types";
import { useInnovationRounds } from "./useInnovationRounds";

/** Đợt đang mở và còn trong thời gian; không có thì undefined. */
export function currentRoundOf(rounds: InnovationRoundResponse[]): InnovationRoundResponse | undefined {
  const today = new Date().toISOString().slice(0, 10);
  return rounds.find(
    (r) =>
      r.innovationRoundStatus === "ACTIVE" &&
      (!r.startDate || r.startDate.slice(0, 10) <= today) &&
      (!r.endDate || r.endDate.slice(0, 10) >= today),
  );
}

/**
 * Bộ lọc đợt dùng chung: mặc định là đợt đang mở; không có đợt nào đang mở thì "Tất cả" (allValue).
 * Giá trị trên URL (initial) được ưu tiên. reset() trả về mặc định; isDefault để ẩn nút "Đặt lại".
 */
export function useRoundFilter(initial?: string | null, allValue = "ALL") {
  const { rounds = [], isLoading } = useInnovationRounds({ page: 0, size: 100 });
  const [picked, setPicked] = useState<string | null>(initial || null);
  const defaultValue = currentRoundOf(rounds)?.id ?? allValue;
  const roundId = picked ?? defaultValue;
  return {
    roundId,
    setRoundId: (value: string) => setPicked(value),
    reset: () => setPicked(null),
    isDefault: roundId === defaultValue,
    rounds,
    isLoading,
  };
}
