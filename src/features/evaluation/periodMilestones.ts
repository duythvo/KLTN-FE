
/**
 * Ô nhập công văn và 6 mốc thời gian của đợt đánh giá — dùng chung cho Tạo đợt và Sửa đợt.
 * Kiểm tra ngay khi nhập (backend kiểm tra lại cùng quy tắc):
 * - mốc từ hôm nay trở đi (đợt nháp; mốc không đổi thì bỏ qua), đợt đã phát hành chỉ được lùi;
 * - đúng thứ tự: nạp điểm < bắt đầu < cá nhân < duyệt < đơn vị ≤ kết thúc;
 * - khớp năm học: các mốc tới hạn đơn vị trong 01/01–31/07 năm sau, kết thúc trong năm sau;
 * - nhập xong (và đúng) mốc trước mới mở mốc sau.
 */
export type MilestoneKey = "ratingDeadline" | "startDate" | "personalDeadline" | "reviewDeadline" | "unitDeadline" | "endDate";
export type Milestones = Record<MilestoneKey, string>;

export const MILESTONES: { key: MilestoneKey; label: string; hint?: string }[] = [
  { key: "ratingDeadline", label: "Hạn nạp điểm tháng" },
  { key: "startDate", label: "Ngày bắt đầu" },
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

/** Năm sau của năm học "2026-2027" → 2027; null nếu sai dạng. */
const secondYear = (academicYear: string) => {
  const m = /^(\d{4})-(\d{4})$/.exec(academicYear.trim());
  return m && Number(m[2]) === Number(m[1]) + 1 ? Number(m[2]) : null;
};

export function milestoneErrors(v: Milestones, academicYear: string, original?: Milestones, extendOnly = false) {
  const errors: Partial<Record<MilestoneKey, string>> = {};
  const y2 = secondYear(academicYear);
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
    } else if (y2 && !isEnd && (t < new Date(y2, 0, 1).getTime() || t >= new Date(y2, 7, 1).getTime())) {
      errors[key] = `Năm học ${academicYear.trim()}: phải trong 01/01/${y2} – 31/07/${y2}.`;
    } else if (y2 && isEnd && t >= new Date(y2 + 1, 0, 1).getTime()) {
      errors[key] = `Năm học ${academicYear.trim()}: ngày kết thúc phải trong năm ${y2}.`;
    }
  });
  return errors;
}

export const milestonesValid = (v: Milestones, academicYear: string, original?: Milestones, extendOnly = false) =>
  MILESTONES.every(({ key }) => !!v[key]) && Object.keys(milestoneErrors(v, academicYear, original, extendOnly)).length === 0;

export function guidanceErrors(number: string, date: string) {
  const errors: { number?: string; date?: string } = {};
  if (!number.trim()) errors.number = "Nhập số công văn hướng dẫn của Trường.";
  if (!date) errors.date = "Chọn ngày công văn.";
  else if (date > localDay(new Date())) errors.date = "Ngày công văn không được sau hôm nay.";
  return errors;
}

