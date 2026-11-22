import { CheckCircle2, CircleX, Clock3 } from "lucide-react";
import type { EligibilityResultDto } from "@/services/evaluation.types";

export type CheckState = "ok" | "fail" | "pending";

export interface CheckRow {
  key: string;
  label: string;
  state: CheckState;
  /** Số liệu ngắn hiện bên phải, ví dụ "9/11". */
  value?: string;
  /** Câu "cần làm gì" khi chưa đạt / chờ dữ liệu. */
  hint?: string;
  /** false: không khắc phục được trong năm học này. */
  fixable?: boolean;
  action?: { label: string; href: string };
}

export interface TitleCheck {
  key: "LDTT" | "CSTDCS";
  name: string;
  state: CheckState;
  rows: CheckRow[];
}

export const CHECK_STATE: Record<CheckState, { label: string; badge: "success" | "destructive" | "secondary"; icon: typeof CheckCircle2; tone: string }> = {
  ok: { label: "Đủ điều kiện", badge: "success", icon: CheckCircle2, tone: "text-emerald-600" },
  fail: { label: "Chưa đủ điều kiện", badge: "destructive", icon: CircleX, tone: "text-rose-600" },
  pending: { label: "Chờ đủ dữ liệu", badge: "secondary", icon: Clock3, tone: "text-amber-600" },
};

const GOOD_OR_BETTER = ["HOAN_THANH_TOT_NHIEM_VU", "HOAN_THANH_XUAT_SAC_NHIEM_VU"];
const NOT_FIXABLE = "Không khắc phục được trong năm học này.";
const WAIT_MONTHS = (n: unknown) =>
  `Đơn vị chưa nạp điểm ${n ?? "một số"} tháng. Điều kiện tự cập nhật khi có điểm, nếu lâu chưa thấy hãy liên hệ thư ký đơn vị.`;

const worst = (states: CheckState[]): CheckState =>
  states.includes("fail") ? "fail" : states.includes("pending") ? "pending" : "ok";

/** Trạng thái một tiêu chí theo lý do backend trả về (chuỗi lý do do EligibilityEngine sinh ra). */
function stateOf(result: EligibilityResultDto, pattern: RegExp): CheckState {
  if (result.failedReasons?.some((r) => pattern.test(r))) return "fail";
  if (result.pendingReasons?.some((r) => pattern.test(r))) return "pending";
  return "ok";
}

/** Lý do backend không khớp tiêu chí nào: vẫn hiện nguyên văn để không mất thông tin. */
function extraRows(result: EligibilityResultDto, patterns: RegExp[], skip: string[] = []): CheckRow[] {
  const unmatched = (r: string) => !patterns.some((p) => p.test(r)) && !skip.includes(r);
  return [
    ...(result.failedReasons ?? []).filter(unmatched).map((r, i) => ({ key: `extra-f${i}`, label: r, state: "fail" as const })),
    ...(result.pendingReasons ?? []).filter(unmatched).map((r, i) => ({ key: `extra-p${i}`, label: r, state: "pending" as const })),
  ];
}

const P = {
  rating: /mức xếp loại/i,
  discipline: /kỷ luật/i,
  newHire: /mới tuyển dụng/i,
  monthsCD: /loại C hoặc D/i,
  monthsA: /tháng xếp loại A|tháng chưa có kết quả/i,
  teaching: /giờ giảng dạy/i,
  nckh: /NCKH/,
  ldtt: /Không đạt tiêu chuẩn Lao động tiên tiến/i,
  allA: /dưới A|tất cả các tháng đạt loại A/i,
  basis: /Hoàn thành xuất sắc nhiệm vụ.*sáng kiến/i,
};

/**
 * Checklist điều kiện danh hiệu (CV 882). Tiêu chí phụ thuộc mức tự xếp loại tính theo lựa chọn đang có trên form
 * để người dùng thấy ngay khi đổi; các tiêu chí còn lại lấy từ kết quả thẩm định của backend.
 * Trả về null khi backend chưa thẩm định được.
 */
export function buildEligibilityChecklist(input: {
  ldtt?: EligibilityResultDto | null;
  cstdcs?: EligibilityResultDto | null;
  selfRating?: string;
  /** Mặc định lấy từ kết quả thẩm định CSTĐCS của backend. */
  hasInnovation?: boolean;
}): TitleCheck[] | null {
  const { ldtt, cstdcs, selfRating } = input;
  const hasInnovation = input.hasInnovation ?? Boolean(cstdcs?.metrics?.hasApprovedInnovation);
  if (!ldtt) return null;
  const m = ldtt.metrics ?? {};

  const ratingOk = !!selfRating && GOOD_OR_BETTER.includes(selfRating);
  const monthsA = stateOf(ldtt, P.monthsA);
  const ldttRows: CheckRow[] = [
    {
      key: "rating",
      label: "Tự xếp loại từ Hoàn thành tốt nhiệm vụ trở lên",
      state: ratingOk ? "ok" : "fail",
      hint: "Chọn lại mức tự xếp loại ở mục II nếu đúng với kết quả công tác.",
      fixable: true,
      action: { label: "Sửa mức tự xếp loại", href: "#self-rating" },
    },
    {
      key: "discipline",
      label: "Không bị kỷ luật từ khiển trách trở lên",
      state: stateOf(ldtt, P.discipline),
      hint: NOT_FIXABLE,
      fixable: false,
    },
    ...(m.newHire || stateOf(ldtt, P.newHire) !== "ok"
      ? [{
          key: "newHire",
          label: "Làm việc từ 6 tháng trở lên",
          state: stateOf(ldtt, P.newHire),
          value: m.workingMonths != null ? `${m.workingMonths} tháng` : undefined,
          hint: NOT_FIXABLE,
          fixable: false,
        }]
      : []),
    {
      key: "monthsCD",
      label: "Không có tháng xếp loại C hoặc D",
      state: stateOf(ldtt, P.monthsCD),
      hint: NOT_FIXABLE,
      fixable: false,
    },
    {
      key: "monthsA",
      label: "Đủ số tháng xếp loại A",
      state: monthsA,
      value: m.achievedMonths != null && m.requiredMonthsA != null ? `${m.achievedMonths}/${m.requiredMonthsA}` : undefined,
      hint: monthsA === "pending" ? WAIT_MONTHS(m.missingMonths) : NOT_FIXABLE,
      fixable: monthsA === "pending",
    },
    ...("teachingQuotaMet" in m
      ? [{
          key: "teaching",
          label: "Đủ định mức giờ giảng",
          state: stateOf(ldtt, P.teaching),
          hint: "Liên hệ đơn vị để rà soát số giờ giảng đã ghi nhận.",
          fixable: true,
        }]
      : []),
    ...("nckhQuotaMet" in m
      ? [{
          key: "nckh",
          label: "Hoàn thành nhiệm vụ nghiên cứu khoa học",
          state: stateOf(ldtt, P.nckh),
          hint: "Liên hệ đơn vị để rà soát minh chứng NCKH đã ghi nhận.",
          fixable: true,
        }]
      : []),
  ];
  ldttRows.push(...extraRows(ldtt, Object.values(P)));
  const ldttState = worst(ldttRows.map((r) => r.state));
  const titles: TitleCheck[] = [{ key: "LDTT", name: "Lao động tiên tiến", state: ldttState, rows: ldttRows }];

  if (cstdcs) {
    const allA = stateOf(cstdcs, P.allA);
    const basisOk = selfRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU" || hasInnovation;
    const rows: CheckRow[] = [
      {
        key: "ldtt",
        label: "Đạt điều kiện Lao động tiên tiến",
        state: ldttState,
        hint: ldttState === "pending" ? "Chờ đủ dữ liệu của danh hiệu Lao động tiên tiến." : "Cần đạt Lao động tiên tiến trước.",
        fixable: ldttState === "pending",
      },
      {
        key: "allA",
        label: "Cả năm không có tháng nào dưới loại A",
        state: allA,
        hint: allA === "pending" ? WAIT_MONTHS(m.missingMonths) : NOT_FIXABLE,
        fixable: allA === "pending",
      },
      {
        key: "basis",
        label: "Hoàn thành xuất sắc nhiệm vụ, hoặc có sáng kiến được Trường công nhận",
        state: basisOk ? "ok" : "fail",
        value: hasInnovation ? "Có sáng kiến" : undefined,
        hint: "Chọn mức Hoàn thành xuất sắc nếu đúng với kết quả công tác, hoặc có sáng kiến được Hội đồng sáng kiến Trường công nhận trong năm học.",
        fixable: true,
        action: { label: "Xem sáng kiến của tôi", href: "/innovations" },
      },
    ];
    const ldttReasons = [...(ldtt.failedReasons ?? []), ...(ldtt.pendingReasons ?? [])];
    rows.push(...extraRows(cstdcs, Object.values(P), ldttReasons));
    titles.push({ key: "CSTDCS", name: "Chiến sĩ thi đua cơ sở", state: worst(rows.map((r) => r.state)), rows });
  }
  return titles;
}
