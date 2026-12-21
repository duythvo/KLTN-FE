import { useAuth } from "@/context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { CouncilCriterionScore } from "@/services/council.types";
import type { ScoringCriteriaResponse } from "@/services/innovationRound.types";
interface ReviewMember {
  memberId: string;
  name: string;
  role: string;
  eligible: boolean;
  submitted: boolean;
  score: number | null;
  approved: boolean | null;
  comment: string | null;
  content: { criteriaScores?: CouncilCriterionScore[] } | null;
  updatedAt: string | null;
  /** Yêu cầu chấm lại / chấp nhận phiếu lệch (cũ → mới); rỗng với tác giả. */
  deviationEvents?: { action: "RESCORE_REQUESTED" | "DEVIATION_ACCEPTED"; at: string; reason: string | null }[];
}
/** Kết quả xét duyệt của một hội đồng đối với sáng kiến. */
export interface ReviewGroup {
  councilId: string;
  councilName: string;
  level: "KHOA" | "TRUONG";
  status: string;
  passingScore: number;
  averageScore: number | null;
  eligibleCount: number;
  submittedCount: number;
  provisional: boolean;
  yes: number;
  no: number;
  canScore: boolean;
  canVote: boolean;
  /** Hội đồng Trường bỏ phiếu cũ; false = chấm điểm */ voting?: boolean;
  criteria: ScoringCriteriaResponse[];
  members: ReviewMember[];
}
/** Kết quả xét duyệt của một sáng kiến theo từng hội đồng. */
export function useInnovationReviews(id?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["innovation-reviews", user?.id, id],
    queryFn: async () => (await apiClient.get<{ result: ReviewGroup[] }>(`/api/innovations/${id}/reviews`)).data.result,
    enabled: !!id,
  });
}
