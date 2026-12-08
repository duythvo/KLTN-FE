import { apiClient } from "@/lib/axios";

/** Thông báo trong ứng dụng (backend: /api/ees/v1/notifications). */
export type NotificationType =
  | "REMINDER_DEADLINE"
  | "DOSSIER_RETURNED"
  | "DECISION_ISSUED"
  | "DOSSIER_APPROVED"
  | "MONTHLY_RATING_PUBLISHED"
  | "MONTHLY_RATING_BATCH_REJECTED"
  | "REMINDER_REVIEW_DEADLINE"
  | "PERIOD_OPENED"
  | "MONTHLY_RATING_BATCH_SUBMITTED"
  | "DOSSIER_PROXY_SUBMITTED"
  | "DOSSIER_PENDING_REVIEW"
  | "HISTORY_REVIEWED"
  | "UNIT_HEAD_ASSIGNED"
  | "VOTE_OPENED"
  | "RATING_IMPORT_REQUESTED"
  | "DUPLICATE_SUSPECTED";

export interface NotificationDto {
  id: string;
  title: string;
  content?: string | null;
  type: NotificationType;
  /** Đường dẫn trong ứng dụng để điều hướng khi bấm vào thông báo. */
  referenceLink?: string | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationPage {
  items: NotificationDto[];
  total: number;
  page: number;
  size: number;
}

type Api<T> = { result: T };
const BASE = "/api/ees/v1/notifications";

export const notificationApi = {
  list: async (page = 0, size = 10) =>
    (await apiClient.get<Api<NotificationPage>>(BASE, { params: { page, size } })).data.result,
  unreadCount: async () => (await apiClient.get<Api<number>>(`${BASE}/unread-count`)).data.result,
  markRead: async (id: string) => (await apiClient.put<Api<NotificationDto>>(`${BASE}/${id}/read`)).data.result,
  markAllRead: async () => (await apiClient.put<Api<number>>(`${BASE}/read-all`)).data.result,
};
