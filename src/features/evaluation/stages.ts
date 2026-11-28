import type { PhaseItem } from "@/components/common/PhaseTimeline";
import type { PeriodResponseDto } from "@/services/evaluation.types";

/** 2026-11-28: ba giai đoạn (bỏ chi bộ nhận xét); đợt kết thúc khi hết hạn công bố — backend trả STAGE_DONE. */
export const EVALUATION_STAGES = [
  { key: "STAGE_1_INDIVIDUAL", title: "Cá nhân kê khai" },
  { key: "STAGE_2_UNIT_MEETING", title: "Bình xét thi đua" },
  { key: "STAGE_3_SCHOOL_PUBLISH", title: "Hội đồng trường duyệt và công bố" },
] as const;

/** Mô tả mặc định của thẻ giai đoạn (tạo đợt). */
export const PHASE_DESCRIPTIONS: Record<string, string> = {
  STAGE_1_INDIVIDUAL: "Viên chức kê khai phiếu tự đánh giá (Mẫu 01, Mẫu 6 nếu đăng ký CSTĐCS), ký và nộp. Nộp xong hồ sơ vào danh sách bình xét. Hết hạn nộp hồ sơ cá nhân thì danh sách được chốt.",
  STAGE_2_UNIT_MEETING: "Trưởng khoa đặt lịch bỏ phiếu online (vòng 1 xếp loại, vòng 2 CSTĐCS, vòng 3 tuỳ chọn khi bằng phiếu); sau đó đánh giá tập thể (Mẫu 07), tờ trình và ký nộp bộ hồ sơ lên Trường. Khoa nộp sớm vẫn ở giai đoạn này tới hết hạn nộp hồ sơ đơn vị.",
  STAGE_3_SCHOOL_PUBLISH: "Phòng TC-HC lập Hội đồng trường (chốt thành viên); thành viên bỏ phiếu Đồng ý / Không đồng ý từng khoa. Đồng ý ≥ 50% số phiếu: Trường đã duyệt, ghi lịch sử thi đua. Hết hạn công bố đợt tự kết thúc.",
};
/** Thẻ giai đoạn mặc định khi tạo đợt. */
export const defaultPhases = () => EVALUATION_STAGES.map((s) => ({ key: s.key as string, name: s.title as string, description: PHASE_DESCRIPTIONS[s.key] ?? "" }));

const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "");

/** Index of the running stage; length once the period is over (CLOSED / ARCHIVED / STAGE_DONE); -1 for a draft. */
export function evaluationStageIndex(period?: Pick<PeriodResponseDto, "status" | "activeStage"> | null): number {
  if (!period || period.status === "DRAFT") return -1;
  if (period.status === "ARCHIVED" || period.status === "CLOSED" || period.activeStage === "STAGE_DONE") return EVALUATION_STAGES.length;
  const i = EVALUATION_STAGES.findIndex(s => s.key === period.activeStage);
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
    `${day(period.personalDeadline)} – ${day(period.unitDeadline)}`,
    period.endDate ? `${day(period.unitDeadline)} – ${day(period.endDate)}` : `Từ ${day(period.unitDeadline)}`,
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
  const iso = !period ? undefined : key === "STAGE_1_INDIVIDUAL" ? period.startDate : key === "STAGE_2_UNIT_MEETING" ? period.personalDeadline
    : key === "STAGE_3_SCHOOL_PUBLISH" ? period.unitDeadline : undefined;
  return iso ? new Date(iso).toLocaleDateString("vi-VN") : "";
}

/** Đợt đang xét cho menu / trang tổng quan: đợt đang mở, không có thì đợt mới nhất đã phát hành. */
export const currentPeriod = (periods: PeriodResponseDto[]) =>
  periods.find((p) => p.status === "OPEN")
  ?? [...periods].filter((p) => p.status !== "DRAFT").sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))[0] ?? null;
