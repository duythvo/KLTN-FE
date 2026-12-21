import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";

/** Lịch con cấp khoa trong đợt: Nộp ở khoa → Chấm ở khoa (ngày dạng yyyy-MM-dd, gồm cả hai đầu). */
export type FacultyStage = "NOT_STARTED" | "SUBMISSION" | "SUBMISSION_AND_SCORING" | "SCORING" | "FINISHED";

/** Lịch của một khoa trong đợt. */
export interface DepartmentSchedule {
  departmentId: string;
  departmentName: string;
  /** false: khoa đang theo lịch đợt (chưa đặt lịch riêng). */
  custom: boolean;
  submissionStart: string | null;
  submissionEnd: string | null;
  scoringStart: string | null;
  scoringEnd: string | null;
  stage: FacultyStage;
  /** Khung QLKH: đầu giai đoạn Nộp → hết giai đoạn Chấm cấp Khoa của đợt. */
  frameStart: string | null;
  frameEnd: string | null;
  activeCouncils: number;
}

/** Yêu cầu đặt lịch riêng cho khoa. */
export interface DepartmentScheduleRequest {
  submissionStart: string;
  submissionEnd: string;
  scoringStart: string;
  scoringEnd: string;
}

const base = (roundId: string) => `/api/innovation-rounds/${roundId}/department-schedules`;

/** API lịch riêng của khoa trong đợt. */
export const departmentScheduleApi = {
  list: (roundId: string) => apiClient.get<ApiResponse<DepartmentSchedule[]>>(base(roundId)),
  save: (roundId: string, deptId: string, body: DepartmentScheduleRequest) =>
    apiClient.put<ApiResponse<DepartmentSchedule>>(`${base(roundId)}/${deptId}`, body),
  advance: (roundId: string, deptId: string) =>
    apiClient.post<ApiResponse<DepartmentSchedule>>(`${base(roundId)}/${deptId}/advance`),
  extend: (roundId: string, deptId: string, body: { submissionEnd?: string; scoringEnd?: string }) =>
    apiClient.post<ApiResponse<DepartmentSchedule>>(`${base(roundId)}/${deptId}/extend`, body),
  finish: (roundId: string, deptId: string) =>
    apiClient.post<ApiResponse<{ schedule: DepartmentSchedule; settled: number }>>(
      `${base(roundId)}/${deptId}/finish-scoring`,
    ),
  reset: (roundId: string, deptId: string) =>
    apiClient.delete<ApiResponse<DepartmentSchedule>>(`${base(roundId)}/${deptId}`),
  /** QLKH: chuyển đợt sang giai đoạn kế tiếp ngay hôm nay. */
  advanceRound: (roundId: string) => apiClient.post(`/api/innovation-rounds/${roundId}/advance-phase`),
};

/** Query key của lịch khoa theo đợt. */
export const departmentScheduleKeys = { list: (roundId: string) => ["department-schedules", roundId] as const };

/** Lịch các khoa của một đợt. */
export function useDepartmentSchedules(roundId?: string) {
  return useQuery({
    queryKey: departmentScheduleKeys.list(roundId ?? ""),
    queryFn: async () => (await departmentScheduleApi.list(roundId!)).data.result ?? [],
    enabled: !!roundId,
  });
}

/** Mọi thao tác ghi làm mới toàn bộ dữ liệu (lịch, hội đồng, trạng thái sáng kiến, cửa sổ thao tác). */
export function useDepartmentScheduleAction<T>(fn: (v: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries() });
}

/** Nhãn và màu theo giai đoạn của khoa. */
export const FACULTY_STAGE_LABEL: Record<FacultyStage, { label: string; className: string }> = {
  NOT_STARTED: { label: "Chưa mở", className: "border-slate-200 bg-slate-50 text-slate-600" },
  SUBMISSION: { label: "Đang nộp", className: "border-blue-200 bg-blue-50 text-[#21409A]" },
  SUBMISSION_AND_SCORING: {
    label: "Đang chấm · nhận nộp trễ",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  SCORING: { label: "Đang chấm", className: "border-amber-200 bg-amber-50 text-amber-700" },
  FINISHED: { label: "Đã kết thúc", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
};
