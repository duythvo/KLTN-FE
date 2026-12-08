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

export interface Explanation {
  level: DuplicateLevel;
  overlappingSections: SectionKey[];
  explanation: string;
  score: number;
}

type Api<T> = { result: T };
const base = (id: string) => `/api/innovations/${id}/duplicate-check`;

export const duplicateCheckApi = {
  get: async (id: string) => (await apiClient.get<Api<DuplicateCheckView>>(base(id))).data.result,
  recheck: async (id: string) => (await apiClient.post(base(id))).data,
  compare: async (id: string, otherId: string) =>
    (await apiClient.get<Api<{ sections: CompareSection[] }>>(`${base(id)}/compare/${otherId}`)).data.result,
  explain: async (id: string, otherId: string) =>
    (await apiClient.post<Api<Explanation>>(`${base(id)}/explain/${otherId}`)).data.result,
  levels: async (ids: string[]) =>
    (await apiClient.get<Api<Record<string, DuplicateLevel>>>("/api/innovations/duplicate-levels", { params: { ids: ids.join(",") } })).data.result,
};

export const LEVEL_LABEL: Record<DuplicateLevel, string> = {
  NONE: "Không trùng",
  SAME_TOPIC: "Cùng chủ đề",
  SUSPECTED: "Nghi trùng",
  DUPLICATE: "Trùng cao",
};

export const SECTION_LABEL: Record<SectionKey, string> = {
  overview: "Tổng quan",
  problem: "Thực trạng",
  solution: "Giải pháp",
  result: "Hiệu quả",
  other: "Khác",
};
