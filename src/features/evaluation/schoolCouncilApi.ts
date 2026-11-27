import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/features/evaluation/api";

/** GĐ4 Công bố: Hội đồng trường duyệt hồ sơ các khoa. */
export interface SchoolCouncilMember { id: string; fullName: string; departmentName?: string | null }

export interface SchoolCouncilUnit {
  dossierId: string;
  departmentId: string;
  departmentName: string;
  proposalNumber?: string | null;
  submittedAt?: string | null;
  /** WAITING: chưa lập hội đồng; VOTING: đang bỏ phiếu; APPROVED / REJECTED: đã chốt. */
  result: "WAITING" | "VOTING" | "APPROVED" | "REJECTED";
  sessionId?: string | null;
  votesCast: number;
  memberCount: number;
  agree?: number | null;
  disagree?: number | null;
  ratio?: number | null;
  decidedAt?: string | null;
  hasVoted: boolean;
  canVote: boolean;
}

export interface SchoolCouncilView {
  periodId: string;
  periodName: string;
  phaseStart?: string | null;
  phaseEnd?: string | null;
  phaseOpen: boolean;
  canCreate: boolean;
  isMember: boolean;
  council: { id: string; name: string; createdAt: string; members: SchoolCouncilMember[] } | null;
  units: SchoolCouncilUnit[];
}

const base = "/api/ees/v1/school-council";

export const schoolCouncilApi = {
  view: async (periodId: string) => (await apiClient.get<ApiResponse<SchoolCouncilView>>(`${base}/${periodId}`)).data.result,
  memberCandidates: async () => (await apiClient.get<ApiResponse<SchoolCouncilMember[]>>(`${base}/member-candidates`)).data.result,
  create: async (periodId: string, body: { name: string; memberIds: string[] }) =>
    (await apiClient.post<ApiResponse<SchoolCouncilView>>(`${base}/${periodId}`, body)).data.result,
  vote: async (sessionId: string, agree: boolean) =>
    (await apiClient.post<ApiResponse<SchoolCouncilView>>(`${base}/votes/${sessionId}`, { agree })).data.result,
};
