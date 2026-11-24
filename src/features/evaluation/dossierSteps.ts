import { NO_SCHOOL } from "@/features/evaluation/schoolMode";
import type { ProgressStep } from "@/components/common/ProgressSteps";
import type { TimelineEvent } from "@/components/common/StepTimeline";
import type { EvaluationAction, EvaluationActionLogDto } from "@/services/evaluation.types";
import { RATING_LABELS } from "./exportDossier";

/** Hồ sơ của tôi sau bước bình xét (GET /periods/{id}/my-journey). */
export interface MyJourney {
  rounds: { kind: string; closedAt?: string | null; passed: boolean; ratio?: number | null }[];
  dossierStatus?: string | null;
  dossierSubmittedAt?: string | null;
  schoolReviewed: boolean;
  decisionNumber?: string | null;
  decisionSignDate?: string | null;
  /** Biên bản họp đơn vị đang chờ chính mình (thư ký cuộc họp) điền và ký. */
  pendingMinutes?: { dossierId: string; departmentName: string }[];
}

/**
 * Các bước của hồ sơ tự đánh giá cá nhân và bước hiện tại theo trạng thái (steps.length = đã xong hết).
 * Có `journey` thì giai đoạn trường biết đang ở bước nào (khoa nộp lên trường → Hội đồng thẩm định → quyết định).
 */
export function dossierSteps(status: string | undefined, history: EvaluationActionLogDto[] | undefined, needsParty: boolean, journey?: MyJourney | null) {
  const lastAt = (...actions: EvaluationAction[]) =>
    [...(history ?? [])].reverse().find((h) => actions.includes(h.action))?.createdAt;
  const steps: ProgressStep[] = [
    { key: "draft", label: "Kê khai", waiting: "Hoàn thành kê khai rồi ký và nộp" },
    { key: "submit", label: "Nộp hồ sơ", at: lastAt("SUBMITTED", "RESUBMITTED") },
    ...(needsParty ? [{ key: "party", label: "Chi bộ nhận xét", at: lastAt("PARTY_REVIEWED"), waiting: "Đang chờ Bí thư Chi bộ nhận xét (Mẫu 03)" }] : []),
    // deploy_v6: không còn bước đơn vị duyệt và cấp Trường — nộp (chi bộ nhận xét) là vào danh sách, khoa ký nộp là xong
    ...(NO_SCHOOL ? [] : [{ key: "unit", label: "Đơn vị duyệt", at: lastAt("APPROVED"), waiting: "Đang chờ Trưởng đơn vị duyệt hồ sơ" }]),
    { key: "meeting", label: "Bình xét tại đơn vị", waiting: "Đang chờ đơn vị họp bình xét và bỏ phiếu" },
    { key: "dossier", label: NO_SCHOOL ? "Đơn vị duyệt" : "Khoa nộp lên trường", at: journey?.dossierSubmittedAt ?? undefined,
      waiting: NO_SCHOOL ? "Đang chờ đơn vị tổng hợp, ký và hoàn tất hồ sơ" : "Đang chờ đơn vị tổng hợp, ký và nộp hồ sơ lên trường" },
    ...(NO_SCHOOL ? [] : [
      { key: "council", label: "Trường thẩm định", waiting: "Hội đồng Thi đua – Khen thưởng trường đang thẩm định hồ sơ đơn vị" },
      { key: "decision", label: "Quyết định công nhận", at: journey?.decisionSignDate ?? undefined, waiting: "Đang chờ Hiệu trưởng ký ban hành quyết định" },
    ]),
  ];
  const idx = (key: string) => steps.findIndex((s) => s.key === key);
  const ds = journey?.dossierStatus;
  const current =
    status === "SUBMITTED" ? idx(needsParty ? "party" : NO_SCHOOL ? "meeting" : "unit")
    : status === "PARTY_REVIEWED" ? idx(NO_SCHOOL ? "meeting" : "unit")
    : status === "UNIT_APPROVED" ? idx("meeting")
    : status === "UNIT_REVIEWED" ? (
      NO_SCHOOL ? (journey?.dossierSubmittedAt ? steps.length : idx("dossier"))
      : journey?.decisionNumber ? steps.length
      : ds === "COUNCIL_APPROVED" ? idx("decision")
      : ds === "SUBMITTED" || ds === "PENDING_COUNCIL_EXCEPTION" ? idx("council")
      : idx("dossier"))
    : status === "FINAL_APPROVED" ? steps.length
    : 0;
  return { steps, current };
}

/** Nhãn tiếng Việt của trạng thái hồ sơ cá nhân. */
export const DOSSIER_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Bản nháp",
  SUBMITTED: "Đã nộp",
  PARTY_REVIEWED: "Chi bộ đã nhận xét",
  UNIT_APPROVED: NO_SCHOOL ? "Trong danh sách bình xét" : "Đơn vị đã duyệt",
  UNIT_REVIEWED: NO_SCHOOL ? "Đơn vị đã duyệt" : "Đơn vị đã bình xét",
  FINAL_APPROVED: "Trường đã phê duyệt",
  RETURNED: "Bị trả về",
};

const EVENT: Record<string, Pick<TimelineEvent, "step" | "label" | "tone">> = {
  SUBMITTED: { step: "submit", label: "Nộp hồ sơ" },
  RESUBMITTED: { step: "submit", label: "Nộp lại sau khi sửa" },
  PARTY_REVIEWED: { step: "party", label: "Chi bộ nhận xét (Mẫu 03)" },
  APPROVED: { step: NO_SCHOOL ? "meeting" : "unit", label: NO_SCHOOL ? "Vào danh sách bình xét" : "Đơn vị duyệt vào danh sách bình xét", tone: "success" },
  RETURNED: { step: "unit", label: "Đơn vị trả về để sửa", tone: "danger" },
};

const ROUND: Record<string, { step: string; label: string }> = {
  UNIT_RATING: { step: "meeting", label: "Bỏ phiếu xếp loại tại đơn vị" },
  UNIT_CSTDCS: { step: "meeting", label: "Bỏ phiếu đề nghị Chiến sĩ thi đua cơ sở" },
  UNIT_CSTDCS_TIE: { step: "meeting", label: "Bỏ phiếu lại (bằng phiếu) – CSTĐCS" },
  SCHOOL_CSTDCS: { step: "council", label: "Hội đồng trường bỏ phiếu CSTĐCS" },
  SCHOOL_CSTDCS_TIE: { step: "council", label: "Hội đồng trường bỏ phiếu lại (bằng phiếu) – CSTĐCS" },
};

const rating = (r?: string | null) => (r ? RATING_LABELS[r] ?? r : "");

/** Lịch sử hồ sơ cá nhân gắn vào từng bước của dossierSteps; có `result` / `journey` thì thêm kết quả bình xét, thẩm định, quyết định. */
export function dossierEvents(
  history: EvaluationActionLogDto[] | undefined,
  createdAt?: string,
  journey?: MyJourney | null,
  result?: { unitRating?: string | null; schoolRating?: string | null },
): TimelineEvent[] {
  const events: TimelineEvent[] = [
    ...(createdAt ? [{ step: "draft", label: "Tạo hồ sơ", at: createdAt }] : []),
    ...(history ?? []).map((h) => ({
      ...(EVENT[h.action] ?? { step: "submit", label: h.action }),
      at: h.createdAt,
      actor: h.actorName || h.actorPersonalId,
      note: h.note,
    })),
  ];
  if (!journey) return events;
  for (const r of journey.rounds) {
    const meta = ROUND[r.kind];
    if (!meta || !r.closedAt) continue;
    const pct = r.ratio != null ? ` (${Number(r.ratio).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}% đồng ý)` : "";
    events.push({
      step: meta.step,
      label: `${meta.label}: ${r.passed ? "Đạt" : "Không đạt"}${pct}`,
      at: r.closedAt,
      tone: r.passed ? "success" : "danger",
      note: r.kind === "UNIT_RATING" && result?.unitRating ? `Đơn vị xếp loại: ${rating(result.unitRating)}` : null,
    });
  }
  if (journey.dossierSubmittedAt) {
    events.push({ step: "dossier", label: NO_SCHOOL ? "Đơn vị đã duyệt — hoàn tất hồ sơ thi đua" : "Đơn vị đã nộp hồ sơ thi đua lên trường", at: journey.dossierSubmittedAt, tone: "success" });
  }
  if (journey.decisionNumber && journey.decisionSignDate) {
    events.push({
      step: "decision",
      label: `Quyết định số ${journey.decisionNumber}`,
      at: journey.decisionSignDate,
      tone: "success",
      note: result?.schoolRating ? `Trường xếp loại: ${rating(result.schoolRating)}` : null,
    });
  }
  return events;
}
