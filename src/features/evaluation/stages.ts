import type { PhaseItem } from "@/components/common/PhaseTimeline";
import type { PeriodResponseDto } from "@/services/evaluation.types";
import { NO_SCHOOL, SIMPLE_SCHOOL } from "@/features/evaluation/schoolMode";

/** The stages of an evaluation period, in order (deploy_v6 NO_SCHOOL: only the first three). */
const ALL_STAGES = [
  { key: "STAGE_1_INDIVIDUAL", title: "Cá nhân kê khai" },
  { key: "STAGE_2_PARTY_REVIEW", title: NO_SCHOOL ? "Chi bộ nhận xét" : "Chi bộ nhận xét & đơn vị duyệt hồ sơ" },
  { key: "STAGE_3_UNIT_MEETING", title: NO_SCHOOL ? "Bình xét thi đua cá nhân, đơn vị" : "Đơn vị họp bình xét" },
  { key: "STAGE_4_COUNCIL_APPRAISAL", title: NO_SCHOOL ? "Công bố" : SIMPLE_SCHOOL ? "Nhà trường duyệt hồ sơ" : "Hội đồng trường thẩm định" },
  { key: "STAGE_5_DECISION_ARCHIVE", title: "Quyết định & lưu trữ" },
] as const;
/** deploy_v6 + GĐ4 Công bố (2026-11-27): bốn giai đoạn; đợt kết thúc khi hết hạn công bố. */
export const EVALUATION_STAGES = NO_SCHOOL ? ALL_STAGES.slice(0, 4) : ALL_STAGES;

/** Mô tả mặc định của thẻ giai đoạn (tạo đợt). */
export const PHASE_DESCRIPTIONS: Record<string, string> = {
  STAGE_1_INDIVIDUAL: "Viên chức kê khai phiếu tự đánh giá (Mẫu 01/02, Mẫu 6 nếu đăng ký CSTĐCS), ký và nộp. Nộp xong hồ sơ vào danh sách bình xét.",
  STAGE_2_PARTY_REVIEW: "Chi bộ nhận xét (Mẫu 03) hồ sơ viên chức quản lý là Đảng viên; nhận xét xong hồ sơ vào danh sách bình xét. Hết giai đoạn này danh sách được chốt.",
  STAGE_3_UNIT_MEETING: "Trưởng khoa đặt lịch bỏ phiếu online (vòng 1 xếp loại, vòng 2 CSTĐCS, vòng 3 tuỳ chọn khi bằng phiếu); sau đó đánh giá tập thể (Mẫu 07), tờ trình và ký nộp bộ hồ sơ lên Trường. Khoa nộp sớm vẫn ở giai đoạn này tới hết hạn nộp hồ sơ đơn vị.",
  STAGE_4_COUNCIL_APPRAISAL: "Phòng TC-HC lập Hội đồng trường (chốt thành viên); thành viên bỏ phiếu Đồng ý / Không đồng ý từng khoa. Đồng ý ≥ 50% số phiếu: Trường đã duyệt, ghi lịch sử thi đua. Hết hạn công bố đợt tự kết thúc.",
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
  // NO_SCHOOL: STAGE_5 = đã xong cả 4 giai đoạn
  if (i < 0 && NO_SCHOOL && /^STAGE_5_/.test(period.activeStage ?? "")) return EVALUATION_STAGES.length;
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
    period.endDate ? `${day(period.unitDeadline)} – ${day(period.endDate)}` : `Từ ${day(period.unitDeadline)}`,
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

/**
 * Giai đoạn `key` đã tới chưa (đợt đang mở và đã tới / qua giai đoạn đó, hoặc đợt đã kết thúc — chỉ xem lại).
 * Nháp / chờ ngày bắt đầu = chưa tới giai đoạn nào. Dùng chung cho menu, trang và "Việc cần làm": chưa tới thì ẩn / báo ngày mở.
 */
export function stageReached(period: PeriodResponseDto | null | undefined, key: string): boolean {
  if (!period || period.status === "DRAFT" || period.status === "PREPARING") return false;
  const i = EVALUATION_STAGES.findIndex((s) => s.key === key);
  return i >= 0 && evaluationStageIndex(period) >= i;
}

/** Đang ở đúng giai đoạn `key` (đợt đang mở). */
export const inStage = (period: PeriodResponseDto | null | undefined, key: string) =>
  !!period && period.status === "OPEN" && stageReached(period, key) && !stageReached(period, EVALUATION_STAGES[EVALUATION_STAGES.findIndex((s) => s.key === key) + 1]?.key ?? "");

/** Ngày giai đoạn bắt đầu: GĐ1 ngày bắt đầu, các giai đoạn sau = hạn của giai đoạn trước. */
export function stageOpensOn(period: PeriodResponseDto | null | undefined, key: string): string {
  const iso = !period ? undefined : key === "STAGE_1_INDIVIDUAL" ? period.startDate : key === "STAGE_2_PARTY_REVIEW" ? period.personalDeadline
    : key === "STAGE_3_UNIT_MEETING" ? period.reviewDeadline ?? period.personalDeadline : key === "STAGE_4_COUNCIL_APPRAISAL" ? period.unitDeadline : undefined;
  return iso ? new Date(iso).toLocaleDateString("vi-VN") : "";
}

/** Đợt đang xét cho menu / trang tổng quan: đợt đang mở, không có thì đợt mới nhất đã phát hành. */
export const currentPeriod = (periods: PeriodResponseDto[]) =>
  periods.find((p) => p.status === "OPEN")
  ?? [...periods].filter((p) => p.status !== "DRAFT").sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))[0] ?? null;
