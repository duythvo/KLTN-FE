import type { PhaseItem } from "@/components/common/PhaseTimeline";
import type { PeriodResponseDto } from "@/services/evaluation.types";
import { NO_SCHOOL, SIMPLE_SCHOOL } from "@/features/evaluation/schoolMode";

/** The stages of an evaluation period, in order (deploy_v6 NO_SCHOOL: only the first three). */
const ALL_STAGES = [
  { key: "STAGE_1_INDIVIDUAL", title: "Cá nhân kê khai" },
  { key: "STAGE_2_PARTY_REVIEW", title: NO_SCHOOL ? "Chi bộ nhận xét" : "Chi bộ nhận xét & đơn vị duyệt hồ sơ" },
  { key: "STAGE_3_UNIT_MEETING", title: NO_SCHOOL ? "Bình xét thi đua cá nhân, đơn vị" : "Đơn vị họp bình xét" },
  { key: "STAGE_4_COUNCIL_APPRAISAL", title: SIMPLE_SCHOOL ? "Nhà trường duyệt hồ sơ" : "Hội đồng trường thẩm định" },
  { key: "STAGE_5_DECISION_ARCHIVE", title: "Quyết định & lưu trữ" },
] as const;
export const EVALUATION_STAGES = NO_SCHOOL ? ALL_STAGES.slice(0, 3) : ALL_STAGES;

/** Mô tả mặc định của thẻ giai đoạn (tạo đợt). */
export const PHASE_DESCRIPTIONS: Record<string, string> = {
  STAGE_1_INDIVIDUAL: "Viên chức kê khai phiếu tự đánh giá (Mẫu 01/02, Mẫu 6 nếu đăng ký CSTĐCS), ký và nộp. Nộp xong hồ sơ vào danh sách bình xét.",
  STAGE_2_PARTY_REVIEW: "Chi bộ nhận xét (Mẫu 03) hồ sơ viên chức quản lý là Đảng viên; nhận xét xong hồ sơ vào danh sách bình xét. Hết giai đoạn này danh sách được chốt.",
  STAGE_3_UNIT_MEETING: "Trưởng khoa đặt lịch bỏ phiếu online (vòng 1 xếp loại, vòng 2 CSTĐCS, vòng 3 tuỳ chọn khi bằng phiếu); sau đó đánh giá tập thể (Mẫu 07), tờ trình và ký hoàn tất bộ hồ sơ. Hết giai đoạn này đợt tự kết thúc.",
};
/** Thẻ giai đoạn mặc định khi tạo đợt. */
export const defaultPhases = () => EVALUATION_STAGES.map((s) => ({ key: s.key as string, name: s.title as string, description: PHASE_DESCRIPTIONS[s.key] ?? "" }));

const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "");

/** Index of the running stage; CLOSED = stage 5 running (decision not issued yet); 5 once archived (all done); -1 for a draft. */
export function evaluationStageIndex(period?: Pick<PeriodResponseDto, "status" | "activeStage"> | null): number {
  if (!period || period.status === "DRAFT") return -1;
  if (period.status === "ARCHIVED") return EVALUATION_STAGES.length;
  if (period.status === "CLOSED") return EVALUATION_STAGES.length - 1;
  const i = EVALUATION_STAGES.findIndex(s => s.key === period.activeStage);
  // NO_SCHOOL: giai đoạn sau bình xét (4, 5) = đã xong cả 3
  if (i < 0 && NO_SCHOOL && /^STAGE_[45]_/.test(period.activeStage ?? "")) return EVALUATION_STAGES.length;
  return i < 0 ? 0 : i;
}

/** Done stages count fully, the running one half; 100% once closed. */
export function evaluationProgress(period?: PeriodResponseDto | null): number {
  const i = evaluationStageIndex(period);
  if (i < 0) return 0;
  return Math.min(100, Math.round(((i + (i < EVALUATION_STAGES.length ? 0.5 : 0)) / EVALUATION_STAGES.length) * 100));
}

/** Stage cards for PhaseTimeline; each stage shows the deadline window it works in. */
export function evaluationStageItems(period?: PeriodResponseDto | null): PhaseItem[] {
  const current = evaluationStageIndex(period);
  const windows = period ? [
    `${day(period.startDate)} – ${day(period.personalDeadline)}`,
    `${day(period.personalDeadline)} – ${day(period.reviewDeadline ?? period.unitDeadline)}`,
    `${day(period.reviewDeadline ?? period.personalDeadline)} – ${day(period.unitDeadline)}`,
    `Từ ${day(period.unitDeadline)}`,
    "Khi ban hành quyết định",
  ] : [];
  return EVALUATION_STAGES.map((stage, i) => ({
    key: stage.key,
    eyebrow: `Giai đoạn ${i + 1}`,
    title: period?.phases?.find((p) => p.key === stage.key)?.name || stage.title,
    dateText: windows[i],
    status: i < current ? "COMPLETED" : i === current ? "ACTIVE" : "UPCOMING",
  }));
}
