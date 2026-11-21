export interface DepartmentResponse {
  id: string;
  departmentName: string;
  departmentCode: string;
  userCount?: number;
  councilCount?: number;
  /** Trưởng đơn vị (user id) — người duy nhất được tự rà soát và duyệt hồ sơ tự đánh giá của chính mình. */
  headUserId?: string | null;
  headFullName?: string | null;
}

export interface DepartmentRequest {
  departmentName: string;
  departmentCode: string;
}
