import { apiClient } from "@/lib/axios";

/** AI tìm sáng kiến tương tự (Phase 19, rút gọn 2026-12-13): 3 sáng kiến giống nhất, AI không kết luận trùng. */
export type SectionKey = "overview" | "problem" | "solution" | "result" | "other";

/** Một sáng kiến có thể trùng (kết quả AI). */
export interface DuplicateCandidate {
  documentId: string;
  title: string;
  roundId?: string | null;
  academicYear?: string | null;
  departmentName?: string | null;
  recognized: boolean;
  /** BE gắn theo trạng thái hiện tại và người xem. Bài bị từ chối / đợt đã công bố mà chưa công nhận không có trong danh sách. */
  sameRound?: boolean;
  mine?: boolean;
  sameAuthor?: boolean;
  /** false: bài cùng đợt chưa công nhận của người khác — chỉ hiện tên, không có [So sánh] */
  canCompare?: boolean;
}

/** Danh sách tìm được. method TEXT: OpenAI lỗi, tìm theo đoạn chữ trùng; không có: kết quả lưu trước 2026-12-21 (AI). */
export interface DuplicateResult {
  candidates: DuplicateCandidate[];
  method?: "AI" | "TEXT";
}

/** Kết quả kiểm tra trùng của một sáng kiến. */
export interface DuplicateCheckView {
  enabled: boolean;
  /** null: chưa kiểm tra lần nào */
  status: "PENDING" | "DONE" | "TEXT_ONLY" | "FAILED" | "LIMITED" | null;
  checkedAt: string | null;
  error: string | null;
  result: DuplicateResult | null;
}

/** So sánh một phần giữa hai sáng kiến: chữ và các đoạn trùng. */
export interface CompareSection {
  section: SectionKey;
  a: { text: string; spans: [number, number][] };
  b: { text: string; spans: [number, number][] };
}

/** Kết quả so sánh chi tiết hai sáng kiến. */
export interface CompareResult {
  sections: CompareSection[];
}

type Api<T> = { result: T };
const base = (id: string) => `/api/innovations/${id}/duplicate-check`;

/** API AI kiểm tra trùng sáng kiến. */
export const duplicateCheckApi = {
  get: async (id: string) => (await apiClient.get<Api<DuplicateCheckView>>(base(id))).data.result,
  recheck: async (id: string) => (await apiClient.post(base(id))).data,
  /** Bản nháp: chạy ngay (1–3 giây), không lưu. */
  checkDraft: async (id: string) => (await apiClient.post<Api<DuplicateResult>>(`${base(id)}/draft`)).data.result,
  compare: async (id: string, otherId: string) =>
    (await apiClient.get<Api<CompareResult>>(`${base(id)}/compare/${otherId}`)).data.result,
  /** Bản nháp (nội dung đã lưu nháp): chỉ với sáng kiến đã công nhận hoặc của chính mình. */
  compareDraft: async (id: string, otherId: string) =>
    (await apiClient.post<Api<CompareResult>>(`${base(id)}/draft/compare/${otherId}`)).data.result,
};

/** Trạng thái lượt đồng bộ kho đối chiếu của AI. */
export interface SyncStatus {
  running: boolean;
  indexed?: number;
  failed?: number;
  removed?: number;
  removalBlocked?: number;
  error?: string | null;
  finishedAt?: string;
}
/** Mức dùng AI trong tháng và ngân sách. */
export interface Usage {
  month: string;
  costUsd: number;
  budgetMonthlyUsd: number;
  budgetDailyUsd: number;
  /** Circuit breaker gọi OpenAI. reason: lỗi gần nhất, null khi AI chạy bình thường. */
  ai?: { state: "CLOSED" | "OPEN" | "HALF_OPEN"; reason: string | null };
  /** Số bài trong kho chưa có vector (lưu lúc OpenAI lỗi), đồng bộ sẽ tạo lại. */
  missingVectors?: number;
}

/** Trang Kho đối chiếu AI (QLKH / ADMIN). */
export const aiAdminApi = {
  /** force: xác nhận xoá hàng loạt sau khi lượt trước bị chặn. */
  sync: async (force = false) =>
    (await apiClient.post<Api<SyncStatus>>("/api/ai/sync", null, { params: { force } })).data.result,
  syncStatus: async () => (await apiClient.get<Api<SyncStatus>>("/api/ai/sync")).data.result,
  usage: async () => (await apiClient.get<Api<Usage>>("/api/ai/usage")).data.result,
};

/** Tên hiển thị các phần của sáng kiến khi so trùng. */
export const SECTION_LABEL: Record<SectionKey, string> = {
  overview: "Tổng quan",
  problem: "Thực trạng",
  solution: "Giải pháp",
  result: "Hiệu quả",
  other: "Khác",
};
