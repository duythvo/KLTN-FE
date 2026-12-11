import { apiClient } from "@/lib/axios";

/** AI kiểm tra trùng sáng kiến (Phase 19) — kết quả chỉ mang tính tham khảo. */
export type DuplicateLevel = "NONE" | "SAME_TOPIC" | "SUSPECTED" | "DUPLICATE";
export type SectionKey = "overview" | "problem" | "solution" | "result" | "other";

export interface DuplicateCandidate {
  documentId: string;
  title: string;
  roundId?: string | null;
  academicYear?: string | null;
  departmentName?: string | null;
  recognized: boolean;
  score: number;
  sections: Partial<Record<SectionKey, number>>;
  copiedRatio: number;
  level: DuplicateLevel;
  /** BE gắn theo người xem: bài kia là của người xem / hai bài chung tác giả / bài kia bị từ chối */
  mine?: boolean;
  sameAuthor?: boolean;
  otherStatus?: "KHOA_REJECTED" | "TRUONG_REJECTED" | null;
  /** mức theo điểm tương đồng, trước khi LLM đọc lại (level có thể khác) */
  embedLevel?: DuplicateLevel;
  /** LLM: đã có lời giải thích · ON_DEMAND: bấm [Giải thích] · UNAVAILABLE: hết hạn mức / lỗi */
  explanationSource?: "LLM" | "ON_DEMAND" | "UNAVAILABLE" | null;
  explanation?: string | null;
  overlappingSections?: SectionKey[];
}

export interface DuplicateCheckView {
  enabled: boolean;
  /** null: chưa kiểm tra lần nào */
  status: "PENDING" | "DONE" | "FAILED" | "LIMITED" | null;
  level: DuplicateLevel | null;
  checkedAt: string | null;
  error: string | null;
  result: { level: DuplicateLevel; candidates: DuplicateCandidate[] } | null;
}

export interface CompareSection {
  section: SectionKey;
  similarity: number | null;
  copiedRatio: number;
  a: { text: string; spans: [number, number][] };
  b: { text: string; spans: [number, number][] };
}

/** otherHidden: tác giả xem sáng kiến cùng đợt chưa công nhận — chỉ có phần của mình. */
export interface CompareResult { sections: CompareSection[]; otherHidden?: boolean }

export interface Explanation {
  level: DuplicateLevel;
  overlappingSections: SectionKey[];
  explanation: string;
  score: number;
}

/** Lời giải thích đã lưu (không tốn phí): cached=false khi chưa có hoặc một trong hai bài đã đổi nội dung. */
export type CachedExplanation = ({ cached: true } & Explanation) | { cached: false };

type Api<T> = { result: T };
const base = (id: string) => `/api/innovations/${id}/duplicate-check`;

export const duplicateCheckApi = {
  get: async (id: string) => (await apiClient.get<Api<DuplicateCheckView>>(base(id))).data.result,
  recheck: async (id: string) => (await apiClient.post(base(id))).data,
  /** Bản nháp: chạy ngay (1–3 giây), không lưu. */
  checkDraft: async (id: string) =>
    (await apiClient.post<Api<{ level: DuplicateLevel; candidates: DuplicateCandidate[] }>>(`${base(id)}/draft`)).data.result,
  compare: async (id: string, otherId: string) =>
    (await apiClient.get<Api<CompareResult>>(`${base(id)}/compare/${otherId}`)).data.result,
  explain: async (id: string, otherId: string) =>
    (await apiClient.post<Api<Explanation>>(`${base(id)}/explain/${otherId}`)).data.result,
  cachedExplanation: async (id: string, otherId: string) =>
    (await apiClient.get<Api<CachedExplanation>>(`${base(id)}/explain/${otherId}`)).data.result,
  /** Bản nháp (nội dung đã lưu nháp): chữ bên kia chỉ có khi sáng kiến đó đã công nhận. */
  compareDraft: async (id: string, otherId: string) =>
    (await apiClient.post<Api<CompareResult>>(`${base(id)}/draft/compare/${otherId}`)).data.result,
  explainDraft: async (id: string, otherId: string) =>
    (await apiClient.post<Api<Omit<Explanation, "score">>>(`${base(id)}/draft/explain/${otherId}`)).data.result,
  levels: async (ids: string[]) =>
    (await apiClient.get<Api<Record<string, DuplicateLevel>>>("/api/innovations/duplicate-levels", { params: { ids: ids.join(",") } })).data.result,
};

export interface ScanMember {
  id: string;
  title: string;
  departmentName?: string | null;
  academicYear?: string | null;
  recognized: boolean;
  roundId?: string | null;
}
export interface ScanPair { a: string; b: string; score: number; level: DuplicateLevel; copiedRatio: number }
export interface Scan {
  id: number;
  roundId: string;
  status: "RUNNING" | "DONE" | "FAILED";
  progress: number;
  total: number;
  groups: { members: ScanMember[]; pairs: ScanPair[] }[];
  startedAt: string;
  finishedAt: string | null;
}
export interface SyncStatus { running: boolean; indexed?: number; failed?: number; removed?: number; removalBlocked?: number; error?: string | null; finishedAt?: string }
export interface Usage { month: string; costUsd: number; budgetMonthlyUsd: number; budgetDailyUsd: number }

/** Trang Rà soát trùng (QLKH / ADMIN). */
export const aiAdminApi = {
  latestScan: async (roundId: string) =>
    (await apiClient.get<Api<Scan | null>>("/api/ai/scans/latest", { params: { roundId } })).data.result ?? null,
  startScan: async (roundId: string) => (await apiClient.post<Api<Scan>>("/api/ai/scans", null, { params: { roundId } })).data.result,
  /** force: xác nhận xoá hàng loạt sau khi lượt trước bị chặn. */
  sync: async (force = false) => (await apiClient.post<Api<SyncStatus>>("/api/ai/sync", null, { params: { force } })).data.result,
  syncStatus: async () => (await apiClient.get<Api<SyncStatus>>("/api/ai/sync")).data.result,
  usage: async () => (await apiClient.get<Api<Usage>>("/api/ai/usage")).data.result,
  compare: async (a: string, b: string) =>
    (await apiClient.get<Api<{ sections: CompareSection[] }>>("/api/ai/pairs/compare", { params: { a, b } })).data.result,
  explain: async (a: string, b: string) =>
    (await apiClient.post<Api<Explanation>>("/api/ai/pairs/explain", null, { params: { a, b } })).data.result,
  cachedExplanation: async (a: string, b: string) =>
    (await apiClient.get<Api<CachedExplanation>>("/api/ai/pairs/explanation", { params: { a, b } })).data.result,
};

export const LEVEL_LABEL: Record<DuplicateLevel, string> = {
  NONE: "Không trùng",
  SAME_TOPIC: "Cùng chủ đề",
  SUSPECTED: "Nghi trùng",
  DUPLICATE: "Trùng cao",
};

/** Ý nghĩa từng mức (tooltip + chú giải), theo định nghĩa mức của KLTN-AI judge.py. */
export const LEVEL_HINT: Record<DuplicateLevel, string> = {
  NONE: "Không thấy điểm giống đáng kể",
  SAME_TOPIC: "Cùng lĩnh vực, giải pháp khác",
  SUSPECTED: "Giải pháp cốt lõi giống, khác chi tiết — nên đọc kỹ",
  DUPLICATE: "Giải pháp gần như giống hệt hoặc chép lại",
};

/** = KLTN-AI search.py COPIED_RATIO: từ ngưỡng này, chép nguyên văn → Trùng cao */
export const COPIED_RATIO = 0.3;

export const SECTION_LABEL: Record<SectionKey, string> = {
  overview: "Tổng quan",
  problem: "Thực trạng",
  solution: "Giải pháp",
  result: "Hiệu quả",
  other: "Khác",
};
