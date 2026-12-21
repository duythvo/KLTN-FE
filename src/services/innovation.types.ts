import type { ApiResponse } from "./auth.types";

// ─── Enum trạng thái ─────────────────────────────────────────────────────────────────────

/** Trạng thái xét duyệt của sáng kiến (giống enum InnovationStatus ở BE). */
export type InnovationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "PENDING_KHOA_REVIEW"
  | "KHOA_APPROVED"
  | "KHOA_REJECTED"
  | "PENDING_TRUONG_REVIEW"
  | "TRUONG_APPROVED"
  | "TRUONG_REJECTED"
  | "FINAL_APPROVED";

// ─── Dạng response ───────────────────────────────────────────────────────────────────────

/** Thông tin sáng kiến. */
export interface InnovationResponse {
  id: string;
  innovationName: string;
  basicText?: string;
  authorId?: string;
  authorName?: string;
  authorEmail?: string;
  departmentName?: string;
  /** Quyết định công bố (chưa công bố: trống). */
  recognitionDecisionId?: string;
  recognitionDecisionNumber?: string;
  recognitionIssuedDate?: string;
  /** Nộp trong khoảng "Nộp trễ đến" */
  lateSubmitted?: boolean;
  status: InnovationStatus;
  isScore?: boolean;
  coInnovations?: InnovationCoInnovationRequest[];
  coAuthorCount?: number;
  createdAt: string;
  updatedAt?: string;
  createdBy?: string;
  updateBy?: string;
  innovationRoundResponse?: any;
}

// ─── Dạng request ────────────────────────────────────────────────────────────────────────

/** Một file đính kèm khi tạo sáng kiến. */
export interface InnovationAttachmentRequest {
  fileName: string;
  pathUrl: string;
  type: string;
  fileSize?: number;
}

/** Một đồng tác giả khi tạo / sửa sáng kiến. */
export interface InnovationCoInnovationRequest {
  userId?: string;
  coInnovatorFullName: string;
  coInnovatorDepartmentName?: string;
  contactInfo?: string;
}

/** Dữ liệu biểu mẫu dạng cũ. */
export interface InnovationFormDataRequest {
  fieldKey: string;
  value: string;
}

/** Yêu cầu tạo / sửa sáng kiến. */
export interface InnovationCreateRequest {
  innovationRoundId?: string;
  /** Bắt buộc — tối thiểu 1 ký tự */
  innovationName: string;
  basicText?: string;
  action?: string;
  isScore?: boolean;
  sourceType?: string;
  formData?: InnovationFormDataRequest[];
  attachments?: InnovationAttachmentRequest[];
  coInnovations?: InnovationCoInnovationRequest[];
}

// ─── Response có phân trang ──────────────────────────────────────────────────────────────

/** Một trang dữ liệu. */
export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

/** Response một sáng kiến. */
export type ApiInnovationResponse = ApiResponse<InnovationResponse>;
/** Response một trang sáng kiến. */
export type ApiInnovationPageResponse = ApiResponse<PageResponse<InnovationResponse>>;

// ─── Thống kê ────────────────────────────────────────────────────────────────────────────

/** Số lượng theo tháng. */
export interface MonthlyCount {
  month: string;
  count: number;
}

/** Số lượng và tỉ lệ theo trạng thái. */
export interface StatusCountItem {
  status: string;
  count: number;
  percentage: number;
}

/** Số liệu thống kê sáng kiến. */
export interface InnovationStatisticsResult {
  submitted: number;
  waitingKhoa: number;
  waitingTruong: number;
  trackingOnly: number;
  stages: { key: string; label: string; count: number; statuses: string[] }[];
  faculties: { id: string; name: string; passed: number; rejected: number; pending: number; provisional: boolean }[];
  totalInnovations: number;
  approved: number;
  pending: number;
  rejected: number;
  newPerMonth: MonthlyCount[];
  byStatus: StatusCountItem[];
}

/** Response thống kê sáng kiến. */
export type ApiInnovationStatisticsResponse = ApiResponse<InnovationStatisticsResult>;
