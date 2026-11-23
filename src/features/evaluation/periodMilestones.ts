
/**
 * Ô nhập công văn và 6 mốc thời gian của đợt đánh giá — dùng chung cho Tạo đợt và Sửa đợt.
 * Kiểm tra ngay khi nhập (backend kiểm tra lại cùng quy tắc):
 * - mốc từ hôm nay trở đi (đợt nháp; mốc không đổi thì bỏ qua), đợt đã phát hành chỉ được lùi;
 * - đúng thứ tự: nạp điểm < bắt đầu < cá nhân < duyệt < đơn vị ≤ kết thúc;
 * - nhập xong (và đúng) mốc trước mới mở mốc sau.
 */
export type MilestoneKey = "ratingDeadline" | "startDate" | "personalDeadline" | "reviewDeadline" | "unitDeadline" | "endDate";
export type Milestones = Record<MilestoneKey, string>;

/** dateOnly: chỉ chọn ngày, lưu dạng "YYYY-MM-DDT00:00". */
export const MILESTONES: { key: MilestoneKey; label: string; hint?: string; dateOnly?: boolean }[] = [
  { key: "ratingDeadline", label: "Hạn nạp điểm tháng" },
  { key: "startDate", label: "Ngày bắt đầu", dateOnly: true },
  { key: "personalDeadline", label: "Hạn nộp hồ sơ cá nhân" },
  { key: "reviewDeadline", label: "Hạn duyệt hồ sơ (chốt DS bình xét)",
    hint: "Chi bộ nhận xét, trưởng đơn vị duyệt / trả về đến mốc này; sau đó bắt đầu giai đoạn bình xét." },
  { key: "unitDeadline", label: "Hạn nộp hồ sơ đơn vị" },
  { key: "endDate", label: "Ngày kết thúc" },
];

export const EMPTY_MILESTONES: Milestones = {
  ratingDeadline: "", startDate: "", personalDeadline: "", reviewDeadline: "", unitDeadline: "", endDate: "",
};

const pad = (n: number) => String(n).padStart(2, "0");
export const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStart = () => `${localDay(new Date())}T00:00`;
const fmt = (v: string) => new Date(v).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });

/** "2026 - 2027", "2026/2027", "2026–2027", "26-27" → "2026-2027"; null nếu không phải hai năm liền nhau. */
export function normalizeAcademicYear(raw: string): string | null {
  const m = /^(\d{2}|\d{4})-(\d{2}|\d{4})$/.exec(raw.replace(/\s+/g, "").replace(/[/–—_.]/g, "-"));
  if (!m) return null;
  const a = Number(m[1]) < 100 ? Number(m[1]) + 2000 : Number(m[1]);
  const b = Number(m[2]) < 100 ? Number(m[2]) + 2000 : Number(m[2]);
  return b === a + 1 ? `${a}-${b}` : null;
}

export function milestoneErrors(v: Milestones, original?: Milestones, extendOnly = false) {
  const errors: Partial<Record<MilestoneKey, string>> = {};
  MILESTONES.forEach(({ key }, i) => {
    const value = v[key];
    if (!value) return;
    const t = new Date(value).getTime();
    const prev = i > 0 ? MILESTONES[i - 1] : null;
    const isEnd = key === "endDate";
    if (extendOnly && original?.[key] && t < new Date(original[key]).getTime()) {
      errors[key] = `Đợt đã phát hành chỉ được lùi mốc (không trước ${fmt(original[key])}).`;
    } else if (!extendOnly && (!original || value !== original[key]) && t < new Date(todayStart()).getTime()) {
      errors[key] = "Phải từ hôm nay trở đi.";
    } else if (prev && v[prev.key] && (isEnd ? t < new Date(v[prev.key]).getTime() : t <= new Date(v[prev.key]).getTime())) {
      errors[key] = isEnd ? `Không được trước ${prev.label.toLowerCase()}.` : `Phải sau ${prev.label.toLowerCase()}.`;
    }
  });
  return errors;
}

export const milestonesValid = (v: Milestones, original?: Milestones, extendOnly = false) =>
  MILESTONES.every(({ key }) => !!v[key]) && Object.keys(milestoneErrors(v, original, extendOnly)).length === 0;

export function guidanceErrors(number: string, date: string) {
  const errors: { number?: string; date?: string } = {};
  if (!number.trim()) errors.number = "Nhập số công văn hướng dẫn của Trường.";
  if (!date) errors.date = "Chọn ngày công văn.";
  return errors;
}
