import { apiClient } from "@/lib/axios";

/** Thông báo trong ứng dụng (backend: /api/notifications). */
export type NotificationType =
  | "PHASE_SCHEDULE_CHANGED"
  | "EXTENSION_REQUESTED"
  | "DUPLICATE_SUSPECTED"
  | "RESCORE_REQUESTED"
  | "SCORE_DEVIATION_FLAGGED"
  | "SCORING_DEADLINE_SOON"
  | "INNOVATION_REASSIGNED"
  | "INNOVATION_RECOGNIZED";

/** Mức ưu tiên: high = việc phải làm ngay (đỏ), medium = cần xem (vàng), low = để biết (xám). */
export type NotificationPriority = "high" | "medium" | "low";
const HIGH = new Set<NotificationType>(["RESCORE_REQUESTED", "SCORING_DEADLINE_SOON"]);
const MEDIUM = new Set<NotificationType>([
  "PHASE_SCHEDULE_CHANGED",
  "EXTENSION_REQUESTED",
  "SCORE_DEVIATION_FLAGGED",
  "DUPLICATE_SUSPECTED",
  "INNOVATION_REASSIGNED",
]);
/** Mức ưu tiên của loại thông báo. */
export const priorityOf = (type: NotificationType): NotificationPriority =>
  HIGH.has(type) ? "high" : MEDIUM.has(type) ? "medium" : "low";

/** Một thông báo. */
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

/** Một trang thông báo. */
export interface NotificationPage {
  items: NotificationDto[];
  total: number;
  page: number;
  size: number;
}

type Api<T> = { result: T };
const BASE = "/api/notifications";

/** API thông báo. */
export const notificationApi = {
  list: async (page = 0, size = 10) =>
    (await apiClient.get<Api<NotificationPage>>(BASE, { params: { page, size } })).data.result,
  unreadCount: async () => (await apiClient.get<Api<number>>(`${BASE}/unread-count`)).data.result,
  markRead: async (id: string) => (await apiClient.put<Api<NotificationDto>>(`${BASE}/${id}/read`)).data.result,
  markAllRead: async () => (await apiClient.put<Api<number>>(`${BASE}/read-all`)).data.result,
};
