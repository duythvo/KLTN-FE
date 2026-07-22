import type { ApiResponse } from "./auth.types";
import type { PageResponse } from "./innovation.types";

// ─── Enums ────────────────────────────────────────────────────────────────────

export type ReviewCouncilLevel = "KHOA" | "TRUONG";

// ─── Response shapes ──────────────────────────────────────────────────────────

export interface CouncilMemberResponse {
  id: string;
  userId: string;
  personalId?: string;
  fullName: string;
  roles: string[];
}

export interface CouncilResponse {
  id: string;
  name: string;
  finishAt?: string;
  reviewCouncilLevel: ReviewCouncilLevel;
  departmentId?: string;
  departmentName?: string;
  createdBy?: string;
  updatedBy?: string;
  members: CouncilMemberResponse[];
}

export interface CouncilInnovationResponse {
  id: string;
  innovationName: string;
  status: string;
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
  id: string;
  innovationId: string;
  innovationName: string;
  councilMemberId: string;
  councilMemberName: string;
  actualScore: number;
  scoreLevel?: string;
  content?: Record<string, unknown>;
  createdAt?: string;
}

// ─── Request shapes ───────────────────────────────────────────────────────────

export interface CouncilCreateRequest {
  /** Required — min 1 char */
  name: string;
  finishAt?: string;
  /** Required */
  reviewCouncilLevel: ReviewCouncilLevel;
  departmentId?: string;
  memberIds?: string[];
  chairpersonId?: string;
  secretaryId?: string;
}

export interface CouncilUpdateRequest {
  /** Required — min 1 char */
  name: string;
  finishAt?: string;
}

export interface CouncilMemberRequest {
  /** Required — min 1 char */
  userId: string;
}

export interface CouncilScoreRequest {
  /** Required */
  actualScore: number;
  scoreLevel?: string;
  content?: Record<string, unknown>;
}

// ─── Typed API response aliases ───────────────────────────────────────────────

export type ApiCouncilResponse = ApiResponse<CouncilResponse>;
export type ApiCouncilPageResponse = ApiResponse<PageResponse<CouncilResponse>>;
export type ApiCouncilInnovationPageResponse = ApiResponse<PageResponse<CouncilInnovationResponse>>;
export type ApiCouncilResultListResponse = ApiResponse<CouncilResultResponse[]>;
export type ApiCouncilScoreResponse = ApiResponse<CouncilScoreResponse>;
