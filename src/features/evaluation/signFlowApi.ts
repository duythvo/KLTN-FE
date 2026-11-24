import { apiClient } from "@/lib/axios";
import type { SourceContext } from "@/services/formTemplate.types";

/** Luồng ký nhiều bước của văn bản điền từ biểu mẫu (backend: /api/ees/v1/sign-requests). */
export interface SignCandidate { id: string; name: string; departmentName?: string | null }
export interface SignPlanStep { step: number; fieldName: string; fieldLabel: string; signerKind: string; role?: string | null; preSigned: boolean; candidates: SignCandidate[] }
export interface SignStepView {
  id: string; step: number; fieldName: string; fieldLabel?: string | null; signerKind: string; role?: string | null;
  assigneeId?: string | null; assigneeName?: string | null; status: "WAITING" | "PENDING" | "SIGNED"; signerName?: string | null; signedAt?: string | null;
}
export interface SignRequestView {
  id: string; title: string; templateId: string; templateName?: string | null; status: "SIGNING" | "RETURNED" | "COMPLETED" | "CANCELLED";
  currentStep?: number | null; createdBy: string; createdByName?: string | null; createdAt: string; returnReason?: string | null;
  returnedByName?: string | null; steps: SignStepView[]; myPendingStepId?: string | null; canCancel: boolean;
  /** ô tôi phải điền ở bước đang chờ (cột BGH chấm…) và giá trị đang có */
  myFields?: import("@/services/formTemplate.types").FieldSchema[]; myValues?: Record<string, unknown>;
}

const BASE = "/api/ees/v1/sign-requests";
type R<T> = { result: T };

export const signFlowApi = {
  plan: async (templateId: string, values: Record<string, unknown>, context?: SourceContext) =>
    (await apiClient.post<R<SignPlanStep[]>>(`${BASE}/plan`, { templateId, values, context })).data.result,
  create: async (body: { templateId: string; title: string; values: Record<string, unknown>; context?: SourceContext; picks?: Record<string, string> }) =>
    (await apiClient.post<R<SignRequestView>>(BASE, body)).data.result,
  list: async (box: "waiting" | "mine" | "all") => (await apiClient.get<R<SignRequestView[]>>(BASE, { params: { box } })).data.result,
  get: async (id: string) => (await apiClient.get<R<SignRequestView>>(`${BASE}/${id}`)).data.result,
  sign: async (id: string, stepId: string, values?: Record<string, unknown>) =>
    (await apiClient.post<R<SignRequestView>>(`${BASE}/${id}/steps/${stepId}/sign`, values ? { values } : {})).data.result,
  giveBack: async (id: string, stepId: string, reason: string) =>
    (await apiClient.post<R<SignRequestView>>(`${BASE}/${id}/steps/${stepId}/return`, { reason })).data.result,
  cancel: async (id: string) => (await apiClient.post<R<SignRequestView>>(`${BASE}/${id}/cancel`)).data.result,
  document: async (id: string) => (await apiClient.get<Blob>(`${BASE}/${id}/document`, { responseType: "blob", timeout: 60_000 })).data,
};

export const SIGN_STATUS_LABEL: Record<SignRequestView["status"], string> = {
  SIGNING: "Đang ký", RETURNED: "Bị trả lại", COMPLETED: "Đã ký xong", CANCELLED: "Đã huỷ",
};
