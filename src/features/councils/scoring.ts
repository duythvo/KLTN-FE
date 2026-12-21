import type { CouncilCriterionScore, CouncilScoreResponse } from "@/services/council.types";

interface ScoreContent extends Record<string, unknown> {
  criteriaScores?: CouncilCriterionScore[];
  /** Nhận xét dạng chữ tự do kiểu cũ (phiếu chấm lưu trước khi có phần đánh giá theo mục). */
  comment?: string;
  strengths?: string;
  weaknesses?: string;
  recommendations?: string;
  rating?: ScoreRating;
  hasViolation?: boolean;
  violation?: string;
}

/** Đọc nội dung phiếu chấm (chuỗi JSON hoặc object) thành cấu trúc ScoreContent. */
export function readScoreContent(content: CouncilScoreResponse["content"]): ScoreContent {
  let value: unknown = content;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  const criteriaScores: CouncilCriterionScore[] = [];
  if (Array.isArray(raw.criteriaScores))
    for (const criterion of raw.criteriaScores) {
      if (!criterion || typeof criterion.id !== "string") continue;
      const note = typeof criterion.note === "string" && criterion.note.trim() ? { note: criterion.note } : {};
      if (typeof criterion.selectedLevelId === "string") {
        criteriaScores.push({ id: criterion.id, selectedLevelId: criterion.selectedLevelId, ...note });
      } else if (Array.isArray(criterion.subCriteriaScores)) {
        criteriaScores.push({
          id: criterion.id,
          subCriteriaScores: criterion.subCriteriaScores.filter(
            (sub: { id?: unknown; score?: unknown } | null) =>
              sub && typeof sub.id === "string" && Number.isInteger(sub.score),
          ),
          ...note,
        });
      } else if (Number.isInteger(criterion.score)) {
        criteriaScores.push({ id: criterion.id, score: criterion.score, ...note });
      }
    }
  const text = (key: string) =>
    typeof raw[key] === "string" && (raw[key] as string).trim() ? (raw[key] as string) : undefined;
  return {
    ...raw,
    criteriaScores: criteriaScores.length ? criteriaScores : undefined,
    comment: text("comment"),
    strengths: text("strengths"),
    weaknesses: text("weaknesses"),
    recommendations: text("recommendations"),
    rating: typeof raw.rating === "string" && raw.rating in RATING_LABELS ? (raw.rating as ScoreRating) : undefined,
    hasViolation: typeof raw.hasViolation === "boolean" ? raw.hasViolation : undefined,
    violation: typeof raw.violation === "string" ? raw.violation : undefined,
  };
}

/** Phần đánh giá bắt buộc trên mọi phiếu chấm cấp Khoa (cùng danh sách với CouncilScoringRules.EVALUATION_FIELDS). */
export const EVALUATION_FIELDS = [
  { key: "strengths", label: "Ưu điểm", placeholder: "Điểm mới, tính sáng tạo, hiệu quả mang lại…" },
  { key: "weaknesses", label: "Hạn chế", placeholder: "Những điểm còn thiếu hoặc cần làm rõ…" },
  { key: "recommendations", label: "Kiến nghị", placeholder: "Đề xuất hoàn thiện, phạm vi nhân rộng…" },
] as const;
/** Khóa của một mục đánh giá trên phiếu chấm. */
export type EvaluationKey = (typeof EVALUATION_FIELDS)[number]["key"];
/** Độ dài tối đa (ký tự) của mỗi mục nhận xét. */
export const EVALUATION_MAX = 5000;
/** Độ dài tối đa (ký tự) của ghi chú theo từng tiêu chí. */
export const CRITERION_NOTE_MAX = 2000;

/** Xếp loại phiếu chấm (do server tính từ tổng điểm). */
export type ScoreRating = "XUAT_SAC" | "TOT" | "DAT" | "KHONG_DAT";
/** Nhãn và màu của xếp loại phiếu chấm. */
export const RATING_LABELS: Record<ScoreRating, { label: string; className: string }> = {
  XUAT_SAC: { label: "Xuất sắc", className: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  TOT: { label: "Tốt", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  DAT: { label: "Đạt", className: "border-blue-200 bg-blue-50 text-[#21409A]" },
  KHONG_DAT: { label: "Không đạt", className: "border-red-200 bg-red-50 text-red-700" },
};

/** Same rule as the server: below the passing score is "Không đạt"; ≥ 90 "Xuất sắc"; ≥ 80 "Tốt"; otherwise "Đạt". */
export function scoreRating(total: number, passingScore: number): ScoreRating {
  if (total < passingScore) return "KHONG_DAT";
  if (total >= Math.max(90, passingScore)) return "XUAT_SAC";
  if (total >= Math.max(80, passingScore)) return "TOT";
  return "DAT";
}

/** Nhãn vai trò trong hội đồng (vai trò khác là Ủy viên). */
export const MEMBER_ROLE_LABELS: Record<string, string> = { CHU_TICH: "Chủ tịch", THU_KY: "Thư ký" };
/** Nhãn vai trò của thành viên hội đồng; không có vai trò thì là "Ủy viên". */
export const memberRoleLabel = (role?: string) => (role && MEMBER_ROLE_LABELS[role]) || "Ủy viên";

/** Mỗi thành viên hội đồng một dòng kèm phiếu chấm của người đó (null khi chưa chấm). */
export function memberScoreSheets<M extends { id?: string; fullName?: string }>(
  members: M[],
  scores: CouncilScoreResponse[],
) {
  return members.map((member) => {
    const score =
      scores.find(
        (s) =>
          (!!member.id && s.councilMemberId === member.id) ||
          (!!member.fullName && s.councilMemberName === member.fullName),
      ) ?? null;
    return { member, score, content: readScoreContent(score?.content) };
  });
}
