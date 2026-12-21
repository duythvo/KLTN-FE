import type { ApiResponse } from "./auth.types";
import type { PageResponse } from "./innovation.types";

// ─── Enums ────────────────────────────────────────────────────────────────────

export type ReviewCouncilLevel = "KHOA" | "TRUONG";
export interface SchoolVoteSummary {
  eligibleCount: number;
  yes: number;
  no: number;
  pending: number;
  requiredYes: number;
  ownVote: boolean | null;
  canVote: boolean;
  status: string;
  blockedReason: string | null;
}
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
  progress?: { passed: number; rejected: number; pending: number; trackingOnly: number };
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
  schoolVote?: SchoolVoteSummary | null;
  /** Số phiếu lệch đang chờ người quản lý hội đồng xử lý. */
  pendingDeviations?: number | null;
  /** Phiếu của chính mình: RESCORE_REQUESTED = được yêu cầu chấm lại. */
  ownDeviationStatus?: string | null;
  ownRescoreReason?: string | null;
  isScore?: boolean;
  coAuthorCount?: number;
  coInnovations?: import("./innovation.types").InnovationCoInnovationRequest[];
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
  eligibleMemberCount?: number;
  canScore?: boolean;
  ownScoreId?: string | null;
  /** Người xem là tác giả / đồng tác giả — chỉ cảnh báo, vẫn chấm được. */
  viewerIsAuthor?: boolean | null;
  /** Số thành viên hội đồng là tác giả / đồng tác giả của bài. */
  authorMembers?: number | null;
  /** Id tác giả + đồng tác giả — để cảnh báo khi chuyển sang hội đồng có tác giả. */
  authorUserIds?: string[] | null;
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
  /** Kiểm tra chấm lệch (so với trung vị phiếu của các thành viên khác). */
  deviationStatus?: DeviationStatus;
  deviationValue?: number | null;
  deviationDetail?: DeviationDetail | null;
  deviationReason?: string | null;
  rescoreCount?: number;
}

export type DeviationStatus = "NONE" | "FLAGGED" | "RESCORE_REQUESTED" | "ACCEPTED" | "EXPIRED";
export interface DeviationDetail {
  /** Trung vị tổng điểm của hội đồng (2 phiếu: điểm phiếu còn lại). */
  median: number;
  flipsResult: boolean;
  criteria: { criterionId: string; name: string; score: number; median: number; gap: number; maxScore: number }[];
}
export interface CouncilDeviationSheet {
  scoreId: string;
  innovationId: string;
  innovationName: string;
  memberUserId: string;
  memberName: string;
  actualScore: number;
  deviation: number | null;
  detail: DeviationDetail | null;
  status: DeviationStatus;
  reason: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  rescoreCount: number;
}
export interface CouncilDeviationResponse {
  threshold: number;
  criterionPct: number;
  sheets: CouncilDeviationSheet[];
  members: { memberUserId: string; memberName: string; sheets: number; averageDeviation: number; flagged: number }[];
}

// ─── Chia hội đồng ────────────────────────────────────────────────────────────
export interface CouncilPlanRequest {
  level: ReviewCouncilLevel;
  roundId: string;
  departmentId?: string;
  userIds?: string[];
  councilCount?: number;
}
export interface PlannedMember {
  userId: string;
  fullName: string;
  personalId?: string;
  departmentName?: string | null;
  role: CouncilMemberRole;
  sheets: number;
}
export interface PlannedInnovation {
  innovationId: string;
  innovationName: string;
  departmentName?: string | null;
  authorConflicts: number;
  sameDepartmentMembers: number;
  eligibleReviewers: number;
  authorIds: string[];
}
export interface PlannedCouncil {
  key: string;
  name: string;
  members: PlannedMember[];
  innovations: PlannedInnovation[];
}
export interface CouncilPlanResponse {
  suggestedCouncilCount: number;
  councilCount: number;
  innovationCount: number;
  candidates: {
    userId: string;
    fullName: string;
    personalId?: string;
    departmentName?: string | null;
    authored: number;
  }[];
  /** Giảng viên hệ thống chọn sẵn (ưu tiên người không có sáng kiến); chỉ có khi gọi với userIds trống. */
  suggestedUserIds?: string[];
  councils: PlannedCouncil[];
  fairness: {
    minInnovations: number;
    maxInnovations: number;
    minSheets: number;
    maxSheets: number;
    authorConflicts: number;
    sameDepartmentConflicts: number;
    underReviewed: number;
  };
  warnings: string[];
  /** Người đã ngồi hội đồng khác cùng cấp trong đợt — hiện mờ, không chọn được. */
  seated?: { userId: string; fullName: string; departmentName?: string | null; councilName: string }[];
  /** Số hội đồng mới tối đa (mỗi hội đồng phải có bài); số người mỗi hội đồng tối thiểu / tối đa. */
  maxCouncils?: number;
  minPerCouncil?: number;
  maxPerCouncil?: number;
}
/** passed: true đạt, false không đạt, null chỉ theo dõi / chưa có kết quả. */
export interface CouncilResultItem {
  innovationId: string;
  innovationName: string;
  authorName?: string | null;
  departmentName?: string | null;
  councilId: string;
  councilName: string;
  averageScore: number | null;
  scoreCount: number;
  status: string | null;
  passed: boolean | null;
}
export interface CouncilResultsSummary {
  councils: {
    id: string;
    name: string;
    departmentName?: string | null;
    innovations: number;
    passed: number;
    failed: number;
    averageScore: number | null;
  }[];
  /** Bài điểm cao nhất (toàn bộ, không chỉ trang hiện tại). */
  best: CouncilResultItem | null;
  /** Một trang của bảng xếp hạng (đã sắp điểm cao trước). */
  items: import("./innovation.types").PageResponse<CouncilResultItem>;
}
export interface CouncilBatchRequest {
  level: ReviewCouncilLevel;
  roundId: string;
  departmentId?: string;
  startDate?: string;
  endDate?: string;
  councils: { name: string; members: { userId: string; role: CouncilMemberRole }[]; innovationIds: string[] }[];
  /** Bài gỡ khỏi phương án: không tự chia khi tạo. */
  heldInnovationIds?: string[];
}

export interface CouncilDecisionResponse {
  innovationId: string;
  decision: CouncilDecisionType;
  newStatus: string;
  note?: string;
}

export interface CouncilCriterion {
  scoringMode?: "LEVEL" | "SUM";
  id: string;
  name: string;
  maxScore: number;
  subCriteria: { id: string; name: string; maxScore: number }[];
}

export interface CouncilCriterionScore {
  selectedLevelId?: string;
  id: string;
  score?: number;
  subCriteriaScores?: { id: string; score: number }[];
  /** Nhận xét ngắn cho tiêu chí này (tùy chọn). */
  note?: string;
}

/** Sáng kiến chọn được vào hội đồng (GET /api/councils/{id}/assignable-innovations). */
export interface AssignableInnovation {
  innovationId: string;
  innovationName: string;
  authorName?: string | null;
  departmentName?: string | null;
  isScore: boolean;
  /** Số thành viên hội đồng là tác giả / đồng tác giả — chỉ cảnh báo. */
  authorMembers: number;
  sameDepartmentMembers: number;
}

export interface CouncilScoringContext {
  passingScore?: number;
  criteria: CouncilCriterion[];
  ownScore: CouncilScoreResponse | null;
  canScore: boolean;
  blockedReason: string | null;
  /** Cảnh báo không chặn (vd. người chấm là tác giả của bài). */
  warning?: string | null;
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

// ─── Kiểu response API đặt sẵn ─────────────────────────────────────────────────────

export type ApiCouncilResponse = ApiResponse<CouncilResponse>;
export type ApiCouncilPageResponse = ApiResponse<PageResponse<CouncilResponse>>;
export type ApiCouncilInnovationPageResponse = ApiResponse<PageResponse<CouncilInnovationResponse>>;
export type ApiCouncilResultListResponse = ApiResponse<CouncilResultResponse[]>;
export type ApiCouncilScoreResponse = ApiResponse<CouncilScoreResponse>;
export type ApiCouncilDecisionResponse = ApiResponse<CouncilDecisionResponse>;
export type ApiCouncilAssignResponse = ApiResponse<CouncilInnovationResponse[]>;
