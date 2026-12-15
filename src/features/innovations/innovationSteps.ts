import type { ProgressStep } from "@/components/common/ProgressSteps";
import type { InnovationStatus } from "@/services/innovation.types";

const STEPS: ProgressStep[] = [
  { key: "draft", label: "Soạn hồ sơ" },
  { key: "khoa", label: "Hội đồng Khoa xét" },
  { key: "truong", label: "Hội đồng Trường xét" },
  { key: "done", label: "Đã công nhận" },
];

/** Sáng kiến không chấm điểm: chỉ nộp để lưu theo dõi, không qua Hội đồng Khoa / Trường. */
const TRACKING_STEPS: ProgressStep[] = [
  { key: "draft", label: "Soạn hồ sơ" },
  { key: "submitted", label: "Nộp hồ sơ" },
  { key: "tracking", label: "Lưu theo dõi (không chấm điểm)" },
  { key: "closed", label: "Kết thúc đợt" },
];

/**
 * Bước hiện tại của sáng kiến; bị từ chối thì dừng ở bước đó và báo lỗi (viền đỏ).
 * Không chấm điểm (isScore = false): nộp xong là lưu theo dõi tới khi đợt kết thúc.
 */
export function innovationSteps(status?: InnovationStatus, isScore = true, roundStatus?: string) {
  if (!isScore) {
    const current = !status || status === "DRAFT" ? 0
      : roundStatus === "COMPLETE" ? TRACKING_STEPS.length
      : 2;
    return { steps: TRACKING_STEPS, current, error: false };
  }
  const current =
    status === "SUBMITTED" || status === "PENDING_KHOA_REVIEW" || status === "KHOA_REJECTED" ? 1
    : status === "KHOA_APPROVED" || status === "PENDING_TRUONG_REVIEW" || status === "TRUONG_REJECTED" ? 2
    // Trường đạt nhưng chưa có quyết định công nhận: đang ở bước cuối, chưa xong
    : status === "TRUONG_APPROVED" ? 3
    : status === "FINAL_APPROVED" ? STEPS.length
    : 0;
  return { steps: STEPS, current, error: status === "KHOA_REJECTED" || status === "TRUONG_REJECTED" };
}
