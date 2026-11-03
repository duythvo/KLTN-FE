import type { ApiResponse } from "./auth.types";

// ─── Status enums ─────────────────────────────────────────────────────────────

export type InnovationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "PENDING_KHOA_REVIEW"
  | "KHOA_REVIEWED"
  | "KHOA_APPROVED"
  | "KHOA_REJECTED"
  | "PENDING_TRUONG_REVIEW"
  | "TRUONG_REVIEWED"
  | "TRUONG_APPROVED"
  | "TRUONG_REJECTED"
  | "FINAL_APPROVED";

// ─── Response shapes ──────────────────────────────────────────────────────────

export interface InnovationResponse {
  id: string;
  innovationName: string;
  basicText?: string;
  status: InnovationStatus;
  isScore?: boolean;
  createdAt: string;
  updatedAt?: string;
  createdBy?: string;
  updateBy?: string;
  innovationRoundResponse?: any;
}

// ─── Request shapes ───────────────────────────────────────────────────────────

export interface InnovationAttachmentRequest {
  fileName: string;
  pathUrl: string;
  type: string;
  fileSize?: number;
}

export interface InnovationCoInnovationRequest {
  coInnovatorFullName: string;
  coInnovatorDepartmentName?: string;
  contactInfo?: string;
}

export interface InnovationFormDataRequest {
  fieldKey: string;
  value: string;
}

export interface InnovationCreateRequest {
  innovationRoundId?: string;
  /** Required — min 1 char */
  innovationName: string;
  basicText?: string;
  action?: string;
  isScore?: boolean;
  sourceType?: string;
  formData?: InnovationFormDataRequest[];
  attachments?: InnovationAttachmentRequest[];
  coInnovations?: InnovationCoInnovationRequest[];
}

// ─── Paginated response ───────────────────────────────────────────────────────

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export type ApiInnovationResponse = ApiResponse<InnovationResponse>;
export type ApiInnovationPageResponse = ApiResponse<PageResponse<InnovationResponse>>;

// ─── Statistics ───────────────────────────────────────────────────────────────

export interface MonthlyCount {
  month: string;
  count: number;
}

export interface StatusCountItem {
  status: string;
  count: number;
  percentage: number;
}

export interface InnovationStatisticsResult {
  totalInnovations: number;
  approved: number;
  pending: number;
  rejected: number;
  newPerMonth: MonthlyCount[];
  byStatus: StatusCountItem[];
}

export type ApiInnovationStatisticsResponse = ApiResponse<InnovationStatisticsResult>;
