import type { ProgressStep } from "@/components/common/ProgressSteps";
import type { InnovationStatus } from "@/services/innovation.types";

const STEPS: ProgressStep[] = [
  { key: "draft", label: "Soạn hồ sơ" },
  { key: "khoa", label: "Hội đồng Khoa xét" },
  { key: "truong", label: "Hội đồng Trường xét" },
  { key: "done", label: "Đã công nhận" },
];

/** Sáng kiến không chấm điểm (2026-12-15): Khoa duyệt thẳng, không qua hội đồng → ký Mẫu 2 → QLKH công bố. */
const DIRECT_STEPS: ProgressStep[] = [
  { key: "draft", label: "Soạn hồ sơ" },
  { key: "khoa", label: "Khoa duyệt" },
  { key: "done", label: "Đã công nhận" },
];

/**
 * Bước hiện tại của sáng kiến; bị từ chối thì dừng ở bước đó và báo lỗi (viền đỏ).
 * Không chấm điểm (isScore = false): Khoa duyệt thẳng rồi chờ QLKH công bố.
 */
export function innovationSteps(status?: InnovationStatus, isScore = true) {
  if (!isScore) {
    const current =
      status === "SUBMITTED" || status === "KHOA_REJECTED"
        ? 1
        : status === "KHOA_APPROVED"
          ? 2
          : status === "FINAL_APPROVED"
            ? DIRECT_STEPS.length
            : 0;
    return { steps: DIRECT_STEPS, current, error: status === "KHOA_REJECTED" };
  }
  const current =
    status === "SUBMITTED" || status === "PENDING_KHOA_REVIEW" || status === "KHOA_REJECTED"
      ? 1
      : status === "KHOA_APPROVED" || status === "PENDING_TRUONG_REVIEW" || status === "TRUONG_REJECTED"
        ? 2
        : // Trường đạt nhưng chưa có quyết định công nhận: đang ở bước cuối, chưa xong
          status === "TRUONG_APPROVED"
          ? 3
          : status === "FINAL_APPROVED"
            ? STEPS.length
            : 0;
  return { steps: STEPS, current, error: status === "KHOA_REJECTED" || status === "TRUONG_REJECTED" };
}
