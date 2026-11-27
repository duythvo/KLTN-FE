import { INNOVATION_STATUS_CONFIG as S } from "@/features/innovations/status";

/** Bước xử lý trên dashboard — nhãn lấy đúng nhãn trạng thái sáng kiến để thống nhất toàn hệ thống. */
export const DASHBOARD_STAGE_OPTIONS = [
  { value: "STAGE_faculty", label: "Hồ sơ đã nộp có chấm điểm" },
  { value: "STAGE_khoa", label: S.PENDING_KHOA_REVIEW.label },
  { value: "STAGE_truong", label: S.PENDING_TRUONG_REVIEW.label },
  { value: "STAGE_truong-approved", label: S.TRUONG_APPROVED.label },
  { value: "STAGE_recognized", label: S.FINAL_APPROVED.label },
  { value: "STAGE_khoa-rejected", label: S.KHOA_REJECTED.label },
  { value: "STAGE_truong-rejected", label: S.TRUONG_REJECTED.label },
];
