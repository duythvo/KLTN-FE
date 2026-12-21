import type { InnovationStatus } from "@/services/innovation.types";
import { statusFilterValue } from "./status";

/**
 * Các tab của danh sách sáng kiến cấp Khoa và cấp Trường — giống InnovationListStage ở server.
 * Trong một trang các tab không giao nhau: mỗi sáng kiến nằm đúng một tab. Không bao giờ liệt kê bản nháp.
 */
export type ListScope = "FACULTY" | "SCHOOL";

/** Một tab của danh sách sáng kiến. */
export interface ListStage {
  key: string;
  label: string;
  /** Các trạng thái tab có thể chứa (dùng làm bộ lọc trạng thái của tab). Rỗng = không lọc trạng thái (giai đoạn đã đủ rõ). */
  statuses: InnovationStatus[];
}

/** Các tab danh sách cấp Khoa. */
export const FACULTY_STAGES: ListStage[] = [
  { key: "khoa-pending", label: "Chờ Khoa duyệt", statuses: ["SUBMITTED", "PENDING_KHOA_REVIEW"] },
  {
    key: "forwarded",
    label: "Đã chuyển Trường",
    statuses: ["KHOA_APPROVED", "PENDING_TRUONG_REVIEW", "TRUONG_APPROVED", "TRUONG_REJECTED", "FINAL_APPROVED"],
  },
  { key: "khoa-rejected", label: "Khoa từ chối", statuses: [] },
  { key: "tracking", label: "Không chấm điểm", statuses: [] },
];

/** Các tab danh sách cấp Trường. */
export const SCHOOL_STAGES: ListStage[] = [
  { key: "khoa-stage", label: "Đang ở cấp Khoa", statuses: ["SUBMITTED", "PENDING_KHOA_REVIEW"] },
  { key: "truong-pending", label: "Chờ Trường duyệt", statuses: [] },
  { key: "awaiting-publication", label: "Chờ công nhận", statuses: [] },
  { key: "recognized", label: "Đã công nhận", statuses: [] },
  { key: "rejected", label: "Bị từ chối", statuses: ["KHOA_REJECTED", "TRUONG_REJECTED"] },
  { key: "tracking", label: "Không chấm điểm", statuses: [] },
];

/** Các tab của một phạm vi danh sách. */
export const stagesOf = (scope: ListScope) => (scope === "FACULTY" ? FACULTY_STAGES : SCHOOL_STAGES);

/** "Tất cả" là bộ lọc mặc định: không gửi giai đoạn, server liệt kê mọi sáng kiến khác nháp. */
export const ALL_STAGE = "ALL";
/** Tab theo khóa (khóa lạ thì lấy tab đầu). */
export const stageOf = (scope: ListScope, key: string): ListStage =>
  key === ALL_STAGE
    ? { key: ALL_STAGE, label: "Tất cả sáng kiến", statuses: [] }
    : (stagesOf(scope).find((s) => s.key === key) ?? stagesOf(scope)[0]);
/** Giai đoạn gửi lên API (undefined = tất cả). */
export const stageParam = (key: string) => (key === ALL_STAGE ? undefined : key);

/** Link từ trang thống kê (`?status=STAGE_<key>`) và link theo trạng thái đều mở đúng tab chứa các sáng kiến đó. */
const DASHBOARD_TARGETS: Record<ListScope, Record<string, { stage: string; status?: InnovationStatus }>> = {
  FACULTY: {
    faculty: { stage: "khoa-pending" },
    khoa: { stage: "khoa-pending" },
    truong: { stage: "forwarded" },
    "truong-approved": { stage: "forwarded", status: "TRUONG_APPROVED" },
    recognized: { stage: "forwarded", status: "FINAL_APPROVED" },
    "khoa-rejected": { stage: "khoa-rejected" },
    "truong-rejected": { stage: "forwarded", status: "TRUONG_REJECTED" },
  },
  SCHOOL: {
    faculty: { stage: "khoa-stage" },
    khoa: { stage: "khoa-stage" },
    truong: { stage: "truong-pending" },
    "truong-approved": { stage: "awaiting-publication" },
    recognized: { stage: "recognized" },
    "khoa-rejected": { stage: "rejected", status: "KHOA_REJECTED" },
    "truong-rejected": { stage: "rejected", status: "TRUONG_REJECTED" },
  },
};

const OWNER_OF_STATUS: Record<ListScope, Partial<Record<InnovationStatus, string>>> = {
  FACULTY: {
    SUBMITTED: "khoa-pending",
    PENDING_KHOA_REVIEW: "khoa-pending",
    KHOA_REJECTED: "khoa-rejected",
    KHOA_APPROVED: "forwarded",
    PENDING_TRUONG_REVIEW: "forwarded",
    TRUONG_APPROVED: "forwarded",
    TRUONG_REJECTED: "forwarded",
    FINAL_APPROVED: "forwarded",
  },
  SCHOOL: {
    SUBMITTED: "khoa-stage",
    PENDING_KHOA_REVIEW: "khoa-stage",
    KHOA_APPROVED: "truong-pending",
    PENDING_TRUONG_REVIEW: "truong-pending",
    TRUONG_APPROVED: "awaiting-publication",
    FINAL_APPROVED: "recognized",
    KHOA_REJECTED: "rejected",
    TRUONG_REJECTED: "rejected",
  },
};

/** Tab và trạng thái ban đầu đọc từ URL (`?stage=`, `?status=`). */
export function initialStage(scope: ListScope, params: URLSearchParams): { stage: string; status: string } {
  const stages = stagesOf(scope);
  const requestedStage = params.get("stage");
  const status = params.get("status") ?? "";
  if (requestedStage && stages.some((s) => s.key === requestedStage)) {
    return {
      stage: requestedStage,
      status: statusFilterValue(stages.find((s) => s.key === requestedStage)!.statuses, status),
    };
  }
  if (status.startsWith("STAGE_")) {
    const target = DASHBOARD_TARGETS[scope][status.slice(6)];
    if (target)
      return {
        stage: target.stage,
        status: target.status
          ? statusFilterValue(stagesOf(scope).find((s) => s.key === target.stage)!.statuses, target.status)
          : "ALL",
      };
  }
  const owner = OWNER_OF_STATUS[scope][status as InnovationStatus];
  if (owner) return { stage: owner, status: statusFilterValue(stages.find((s) => s.key === owner)!.statuses, status) };
  return { stage: ALL_STAGE, status: "ALL" };
}
