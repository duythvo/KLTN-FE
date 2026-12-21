import { apiClient } from "@/lib/axios";

/** Khoa đề nghị Phòng QLKH gia hạn (chỉ gửi thông báo). */
export const extensionRequestApi = {
  send: (roundId: string, departmentId: string, body: { until: string; reason: string }) =>
    apiClient.post<{ result: { notified: number } }>(
      `/api/innovation-rounds/${roundId}/department-schedules/${departmentId}/extension-request`,
      body,
    ),
};
