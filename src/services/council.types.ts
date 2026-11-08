import type { ApiResponse } from "./auth.types";
import type { PageResponse } from "./innovation.types";

// ─── Enums ────────────────────────────────────────────────────────────────────

export type ReviewCouncilLevel = "KHOA" | "TRUONG";
export type CouncilMemberRole = "CHU_TICH" | "THU_KY" | "UY_VIEN";
export type CouncilDecisionType = "APPROVED" | "REJECTED";

// ─── Response shapes ──────────────────────────────────────────────────────────

export interface CouncilMemberResponse {
  id?: string;
  userId: string;
  personalId?: string;
  fullName: string;
  email?: string;
  role?: CouncilMemberRole | string;
  roles?: string[];
}

export interface CouncilResponse {
  id: string;
  code?: string;
  name: string;
  finishAt?: string;
  startDate?: string;
  endDate?: string;
  reviewCouncilLevel: ReviewCouncilLevel;
  status?: "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | string;
  departmentId?: string;
  departmentName?: string;
  roundId?: string;
  roundName?: string;
  assignedInnovationsCount?: number;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
  members: CouncilMemberResponse[];
}

export interface CouncilInnovationResponse {
  id: string;
  innovationId?: string;
  innovationName: string;
  status: string;
  authorName?: string;
  departmentName?: string;
  assignedAt?: string;
  assignedBy?: string;
  averageScore?: number;
  avgScore?: number;
  scoreCount?: number;
  createdBy?: string;
  createdAt?: string;
}

export interface CouncilResultResponse {
  innovationId: string;
  innovationName: string;
  totalScore?: number;
  scoreLevel?: string;
  memberScores?: {
    memberName: string;
    score: number;
  }[];
}

export interface CouncilScoreResponse {
  id?: string;
  innovationId: string;
  innovationName?: string;
  councilMemberId?: string;
  councilMemberName?: string;
  actualScore: number;
  scoreLevel?: string;
  content?: string | Record<string, unknown>;
  createdAt?: string;
}

export interface CouncilDecisionResponse {
  innovationId: string;
  decision: CouncilDecisionType;
  newStatus: string;
  note?: string;
}

// ─── Request shapes ───────────────────────────────────────────────────────────

export interface CouncilMemberRoleRequest {
  userId: string;
  role: CouncilMemberRole;
}

export interface CouncilCreateRequest {
  code?: string;
  name: string;
  finishAt?: string;
  startDate?: string;
  endDate?: string;
  level?: ReviewCouncilLevel;
  reviewCouncilLevel?: ReviewCouncilLevel;
  departmentId?: string;
  roundId?: string;
  members?: CouncilMemberRoleRequest[];
  /** Legacy fields */
  memberIds?: string[];
  chairpersonId?: string;
  secretaryId?: string;
}

export interface CouncilUpdateRequest {
  name: string;
  finishAt?: string;
  startDate?: string;
  endDate?: string;
}

export interface CouncilAssignRequest {
  innovationIds: string[];
}

export interface CouncilScoreRequest {
  actualScore: number;
  scoreLevel?: "DAT" | "KHONG_DAT" | string;
  content?: string | Record<string, unknown>;
}

export interface CouncilDecisionRequest {
  decision: CouncilDecisionType;
  note?: string;
}

// ─── Typed API response aliases ───────────────────────────────────────────────

export type ApiCouncilResponse = ApiResponse<CouncilResponse>;
export type ApiCouncilPageResponse = ApiResponse<PageResponse<CouncilResponse>>;
export type ApiCouncilInnovationPageResponse = ApiResponse<PageResponse<CouncilInnovationResponse>>;
export type ApiCouncilResultListResponse = ApiResponse<CouncilResultResponse[]>;
export type ApiCouncilScoreResponse = ApiResponse<CouncilScoreResponse>;
export type ApiCouncilDecisionResponse = ApiResponse<CouncilDecisionResponse>;
export type ApiCouncilAssignResponse = ApiResponse<CouncilInnovationResponse[]>;
