import type { ProgressStep } from "@/components/common/ProgressSteps";
import type { TimelineEvent } from "@/components/common/StepTimeline";
import type { EvaluationAction, EvaluationActionLogDto } from "@/services/evaluation.types";

/** Các bước của hồ sơ tự đánh giá cá nhân và bước hiện tại theo trạng thái (steps.length = đã xong hết). */
export function dossierSteps(status: string | undefined, history: EvaluationActionLogDto[] | undefined, needsParty: boolean) {
  const lastAt = (...actions: EvaluationAction[]) =>
    [...(history ?? [])].reverse().find((h) => actions.includes(h.action))?.createdAt;
  const steps: ProgressStep[] = [
    { key: "draft", label: "Kê khai" },
    { key: "submit", label: "Nộp hồ sơ", at: lastAt("SUBMITTED", "RESUBMITTED") },
    ...(needsParty ? [{ key: "party", label: "Chi bộ nhận xét", at: lastAt("PARTY_REVIEWED") }] : []),
    { key: "unit", label: "Đơn vị duyệt", at: lastAt("APPROVED") },
    { key: "meeting", label: "Bình xét tại đơn vị" },
    { key: "school", label: "Trường phê duyệt" },
  ];
  const idx = (key: string) => steps.findIndex((s) => s.key === key);
  const current =
    status === "SUBMITTED" ? idx(needsParty ? "party" : "unit")
    : status === "PARTY_REVIEWED" ? idx("unit")
    : status === "UNIT_APPROVED" ? idx("meeting")
    : status === "UNIT_REVIEWED" ? idx("school")
    : status === "FINAL_APPROVED" ? steps.length
    : 0;
  return { steps, current };
}

/** Nhãn tiếng Việt của trạng thái hồ sơ cá nhân. */
export const DOSSIER_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Bản nháp",
  SUBMITTED: "Đã nộp",
  PARTY_REVIEWED: "Chi bộ đã nhận xét",
  UNIT_APPROVED: "Đơn vị đã duyệt",
  UNIT_REVIEWED: "Đơn vị đã bình xét",
  FINAL_APPROVED: "Trường đã phê duyệt",
  RETURNED: "Bị trả về",
};

const EVENT: Record<string, Pick<TimelineEvent, "step" | "label" | "tone">> = {
  SUBMITTED: { step: "submit", label: "Nộp hồ sơ" },
  RESUBMITTED: { step: "submit", label: "Nộp lại sau khi sửa" },
  PARTY_REVIEWED: { step: "party", label: "Chi bộ nhận xét (Mẫu 03)" },
  APPROVED: { step: "unit", label: "Đơn vị duyệt vào danh sách bình xét", tone: "success" },
  RETURNED: { step: "unit", label: "Đơn vị trả về để sửa", tone: "danger" },
};

/** Lịch sử hồ sơ cá nhân gắn vào từng bước của dossierSteps. */
export function dossierEvents(history: EvaluationActionLogDto[] | undefined, createdAt?: string): TimelineEvent[] {
  return [
    ...(createdAt ? [{ step: "draft", label: "Tạo hồ sơ", at: createdAt }] : []),
    ...(history ?? []).map((h) => ({
      ...(EVENT[h.action] ?? { step: "submit", label: h.action }),
      at: h.createdAt,
      actor: h.actorName || h.actorPersonalId,
      note: h.note,
    })),
  ];
}
