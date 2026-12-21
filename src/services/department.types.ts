/** Thông tin khoa / đơn vị. */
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

/** Yêu cầu tạo / sửa khoa. */
export interface DepartmentRequest {
  departmentName: string;
  departmentCode: string;
}
