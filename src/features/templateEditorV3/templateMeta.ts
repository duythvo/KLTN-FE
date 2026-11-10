import type { FormTemplateDetailResponse, FormTemplateListResponse } from "@/services/formTemplate.types";

/** Shared metadata of v3 templates (loại mẫu, đối tượng) and the routes of the "Biểu mẫu Word v3" workspace. */

export const TEMPLATE_TYPES = [
  { value: "MAU_1", label: "Mẫu 1 - Đề nghị xét công nhận sáng kiến" },
  { value: "MAU_2", label: "Mẫu 2 - Báo cáo mô tả sáng kiến" },
  { value: "MAU_3", label: "Mẫu 3 - Biên bản họp đơn vị đánh giá sáng kiến" },
  { value: "MAU_4", label: "Mẫu 4 - Tổng hợp đề nghị công nhận sáng kiến" },
  { value: "MAU_5", label: "Mẫu 5 - Tổng hợp có chấm điểm" },
];

/** Đối tượng of a template (shared with the "Cấu hình biểu mẫu" tab of the innovation rounds). */
export const AUDIENCES = ["Viên chức/Người lao động", "Đơn vị/Khoa/Viện", "Phòng QLKH & HTQT", "Giảng viên", "Sinh viên"];

/** Options of an "Đối tượng" select: a value entered before (custom audience of an older template) stays selectable. */
export const audienceOptions = (current?: string | null) =>
  current && !AUDIENCES.includes(current) ? [...AUDIENCES, current] : AUDIENCES;

export const templateTypeLabel = (value?: string | null) =>
  TEMPLATE_TYPES.find((t) => t.value === (value ?? "").toUpperCase())?.label ?? value ?? "—";

/** Workspace routes (menu "Biểu mẫu Word v3"). */
export const V3_BASE = "/templates-v3";
export const v3Routes = {
  list: V3_BASE,
  create: `${V3_BASE}/new`,
  edit: (id: string) => `${V3_BASE}/${id}`,
  fill: (id: string) => `${V3_BASE}/${id}/fill`,
};

/** State handed from the "Tạo biểu mẫu mới" dialog to the editor page. */
export interface V3UploadState {
  file?: File;
  name?: string;
  innovationRoundId?: string | null;
  templateType?: string;
  targetAudience?: string;
}

const SAVED_KEY = "kltn.templates-v3.saved";

/** The editor remembers the template it just saved so the page it returns to can highlight it. */
export function rememberSavedTemplate(id: string) {
  try { sessionStorage.setItem(SAVED_KEY, id); } catch { /* storage unavailable: no highlight */ }
}

/** The template saved last (null when none). Pure read: safe in a useState initializer under StrictMode. */
export function peekSavedTemplate(): string | null {
  try { return sessionStorage.getItem(SAVED_KEY); } catch { return null; }
}

export function forgetSavedTemplate() {
  try { sessionStorage.removeItem(SAVED_KEY); } catch { /* storage unavailable */ }
}

/** The server's message (with its details list), else the error's own message. */
export const errorMessage = (e: unknown, fallback: string) => {
  const r = e as { response?: { data?: { message?: string; result?: unknown } } };
  const result = r.response?.data?.result;
  const detail = Array.isArray(result) ? `: ${result.join("; ")}` : "";
  return (r.response?.data?.message || (e instanceof Error ? e.message : fallback)) + detail;
};

export type OldTemplate = Pick<FormTemplateDetailResponse | FormTemplateListResponse, "name" | "templateType" | "targetAudience" | "innovationRoundId" | "engineVersion">;

/** State of "Tạo lại trên v3" for a template of a removed engine: the v3 editor opens with its name, type, audience and round. */
export function recreateState(t: OldTemplate): V3UploadState {
  return { name: t.name, templateType: t.templateType ?? undefined, targetAudience: t.targetAudience ?? undefined, innovationRoundId: t.innovationRoundId ?? null };
}
