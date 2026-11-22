import type { ProgressStep } from "@/components/common/ProgressSteps";
import type { InnovationStatus } from "@/services/innovation.types";

const STEPS: ProgressStep[] = [
  { key: "draft", label: "Soạn hồ sơ" },
  { key: "khoa", label: "Hội đồng Khoa xét" },
  { key: "truong", label: "Hội đồng Trường xét" },
  { key: "done", label: "Được công nhận" },
];

/** Bước hiện tại của sáng kiến; bị từ chối thì dừng ở bước đó và báo lỗi (viền đỏ). */
export function innovationSteps(status?: InnovationStatus) {
  const current =
    status === "SUBMITTED" || status === "PENDING_KHOA_REVIEW" || status === "KHOA_REJECTED" ? 1
    : status === "KHOA_APPROVED" || status === "PENDING_TRUONG_REVIEW" || status === "TRUONG_REJECTED" ? 2
    : status === "TRUONG_APPROVED" || status === "FINAL_APPROVED" ? STEPS.length
    : 0;
  return { steps: STEPS, current, error: status === "KHOA_REJECTED" || status === "TRUONG_REJECTED" };
}
