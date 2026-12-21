import { apiClient } from "@/lib/axios";

/** Khoa duyệt thẳng sáng kiến không chấm điểm (không qua hội đồng). */
export const facultyDecisionApi = {
  decide: async (innovationIds: string[], approve: boolean) =>
    (await apiClient.post<{ result: { decided: number } }>("/api/faculty-decisions", { innovationIds, approve })).data
      .result,
};
