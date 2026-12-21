import type { InnovationStatus } from "@/services/innovation.types";
import { statusFilterValue } from "./status";

/**
 * Tabs of the faculty and school innovation lists — mirrors InnovationListStage on the server.
 * Within one page the tabs are disjoint: an innovation appears in exactly one of them. Drafts are never listed.
 */
export type ListScope = "FACULTY" | "SCHOOL";

export interface ListStage {
  key: string;
  label: string;
  /** Statuses the tab can contain (offered as the tab's status filter). Empty = no status filter (the stage says it all). */
  statuses: InnovationStatus[];
}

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

export const SCHOOL_STAGES: ListStage[] = [
  { key: "khoa-stage", label: "Đang ở cấp Khoa", statuses: ["SUBMITTED", "PENDING_KHOA_REVIEW"] },
  { key: "truong-pending", label: "Chờ Trường duyệt", statuses: [] },
  { key: "awaiting-publication", label: "Chờ công nhận", statuses: [] },
  { key: "recognized", label: "Đã công nhận", statuses: [] },
  { key: "rejected", label: "Bị từ chối", statuses: ["KHOA_REJECTED", "TRUONG_REJECTED"] },
  { key: "tracking", label: "Không chấm điểm", statuses: [] },
];

export const stagesOf = (scope: ListScope) => (scope === "FACULTY" ? FACULTY_STAGES : SCHOOL_STAGES);

/** "All" is the default filter: no stage is sent, so the server lists every non-draft innovation. */
export const ALL_STAGE = "ALL";
export const stageOf = (scope: ListScope, key: string): ListStage =>
  key === ALL_STAGE
    ? { key: ALL_STAGE, label: "Tất cả sáng kiến", statuses: [] }
    : (stagesOf(scope).find((s) => s.key === key) ?? stagesOf(scope)[0]);
/** The stage to send to the API (undefined = all). */
export const stageParam = (key: string) => (key === ALL_STAGE ? undefined : key);

/** Dashboard links (`?status=STAGE_<key>`) and plain status links land on the tab that holds those innovations. */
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
