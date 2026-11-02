export interface DepartmentResponse {
  id: string;
  departmentName: string;
  departmentCode: string;
  userCount?: number;
  councilCount?: number;
}

export interface DepartmentRequest {
  departmentName: string;
  departmentCode: string;
}
