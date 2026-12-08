import {useAuth} from "@/context/AuthContext";
import {useQuery} from "@tanstack/react-query";
import {apiClient} from "@/lib/axios";
import type {CouncilCriterionScore} from "@/services/council.types";
import type {ScoringCriteriaResponse} from "@/services/innovationRound.types";
interface ReviewMember {
  memberId:string; name:string; role:string; eligible:boolean; submitted:boolean; score:number|null; approved:boolean|null;
  comment:string|null; content:{criteriaScores?:CouncilCriterionScore[]}|null; updatedAt:string|null;
}
export interface ReviewGroup {
  councilId:string; councilName:string; level:"KHOA"|"TRUONG"; status:string; passingScore:number; averageScore:number|null;
  eligibleCount:number; submittedCount:number; provisional:boolean; yes:number; no:number; canScore:boolean; canVote:boolean; /** Hội đồng Trường bỏ phiếu cũ; false = chấm điểm */ voting?:boolean;
  criteria:ScoringCriteriaResponse[]; members:ReviewMember[];
}
export function useInnovationReviews(id?:string) {
  const {user}=useAuth();
  return useQuery({queryKey:["innovation-reviews",user?.id,id],queryFn:async () => (await apiClient.get<{result:ReviewGroup[]}>(`/api/innovations/${id}/reviews`)).data.result,enabled:!!id});
}
