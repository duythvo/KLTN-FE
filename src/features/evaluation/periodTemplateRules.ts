import { EES_AUDIENCES } from "@/features/templateEditorV3/templateMeta";

/**
 * Biểu mẫu theo giai đoạn khi tạo đợt: mẫu bắt buộc của từng giai đoạn (mỗi chức năng một mẫu, khớp backend
 * PeriodTemplateService.codes()) và đối tượng điền mẫu bổ sung thêm vào giai đoạn đó.
 */
export const PERIOD_PHASES = [
  { key: "STAGE_1_INDIVIDUAL", audience: EES_AUDIENCES[0], codes: ["MAU_01", "MAU_02", "MAU_06_CSTDCS"] },
  { key: "STAGE_2_PARTY_REVIEW", audience: EES_AUDIENCES[1], codes: ["MAU_03"] },
  { key: "STAGE_3_UNIT_MEETING", audience: EES_AUDIENCES[2], codes: ["MAU_1_TO_TRINH", "MAU_2_BIEN_BAN", "MAU_4_TAP_THE_LDTT", "MAU_5_TAP_THE_LDXS", "MAU_07_DON_VI"] },
] as const;

export const REQUIRED_TEMPLATE_CODES: string[] = PERIOD_PHASES.flatMap((p) => [...p.codes]);
export const SUPPLEMENT_PREFIX = "BO_SUNG:";

/** Mã chức năng bắt buộc chưa chọn mẫu (rỗng = đủ). */
export const missingTemplateCodes = (value: Record<string, string>) => REQUIRED_TEMPLATE_CODES.filter((c) => !value[c]);
