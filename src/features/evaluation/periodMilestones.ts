
/**
 * Ô nhập công văn và 5 mốc thời gian của đợt đánh giá — dùng chung cho Tạo đợt và Sửa đợt (chỉ đợt nháp).
 * Kiểm tra ngay khi nhập (backend kiểm tra lại cùng quy tắc):
 * - mốc từ hôm nay trở đi (mốc không đổi khi sửa thì bỏ qua);
 * - bắt đầu < hạn cá nhân < hạn duyệt < hạn đơn vị; hạn nạp điểm tháng ≤ hạn cá nhân;
 * - không có ngày kết thúc: đợt kết thúc khi ban hành quyết định khen thưởng;
 * - nhập xong (và đúng) mốc trước mới mở mốc sau.
 */
export type MilestoneKey = "ratingDeadline" | "startDate" | "personalDeadline" | "reviewDeadline" | "unitDeadline";
export type Milestones = Record<MilestoneKey, string>;

/** dateOnly: chỉ chọn ngày, lưu dạng "YYYY-MM-DDT00:00". after: các mốc phải đứng trước (strict: phải sau hẳn). */
export const MILESTONES: { key: MilestoneKey; label: string; hint?: string; dateOnly?: boolean;
  after: { key: MilestoneKey; strict: boolean }[] }[] = [
  { key: "ratingDeadline", label: "Hạn nạp điểm tháng", after: [],
    hint: "Hạn khoa nạp và gửi danh sách xếp loại tháng; không sau hạn nộp hồ sơ cá nhân." },
  { key: "startDate", label: "Ngày bắt đầu", dateOnly: true, after: [] },
  { key: "personalDeadline", label: "Hạn nộp hồ sơ cá nhân",
    after: [{ key: "startDate", strict: true }, { key: "ratingDeadline", strict: false }] },
  { key: "reviewDeadline", label: "Hạn duyệt hồ sơ (chốt DS bình xét)", after: [{ key: "personalDeadline", strict: true }],
    hint: "Chi bộ nhận xét, trưởng đơn vị duyệt / trả về đến mốc này; sau đó bắt đầu giai đoạn bình xét." },
  { key: "unitDeadline", label: "Hạn nộp hồ sơ đơn vị", after: [{ key: "reviewDeadline", strict: true }],
    hint: "Sau mốc này là giai đoạn cấp Trường; đợt kết thúc khi ban hành quyết định khen thưởng." },
];

export const EMPTY_MILESTONES: Milestones = {
  ratingDeadline: "", startDate: "", personalDeadline: "", reviewDeadline: "", unitDeadline: "",
};

const pad = (n: number) => String(n).padStart(2, "0");
export const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStart = () => `${localDay(new Date())}T00:00`;
const labelOf = (key: MilestoneKey) => MILESTONES.find(m => m.key === key)!.label.toLowerCase();

/** "2026 - 2027", "2026/2027", "2026–2027", "26-27" → "2026-2027"; null nếu không phải hai năm liền nhau. */
export function normalizeAcademicYear(raw: string): string | null {
  const m = /^(\d{2}|\d{4})-(\d{2}|\d{4})$/.exec(raw.replace(/\s+/g, "").replace(/[/–—_.]/g, "-"));
  if (!m) return null;
  const a = Number(m[1]) < 100 ? Number(m[1]) + 2000 : Number(m[1]);
  const b = Number(m[2]) < 100 ? Number(m[2]) + 2000 : Number(m[2]);
  return b === a + 1 ? `${a}-${b}` : null;
}

export function milestoneErrors(v: Milestones, original?: Milestones) {
  const errors: Partial<Record<MilestoneKey, string>> = {};
  for (const { key, after } of MILESTONES) {
    const value = v[key];
    if (!value) continue;
    const t = new Date(value).getTime();
    if ((!original || value !== original[key]) && t < new Date(todayStart()).getTime()) {
      errors[key] = "Phải từ hôm nay trở đi.";
      continue;
    }
    const broken = after.find(a => v[a.key] && (a.strict ? t <= new Date(v[a.key]).getTime() : t < new Date(v[a.key]).getTime()));
    if (broken) errors[key] = broken.strict ? `Phải sau ${labelOf(broken.key)}.` : `Không được trước ${labelOf(broken.key)}.`;
  }
  return errors;
}

/** Giá trị nhỏ nhất cho ô nhập (thuộc tính min): hôm nay hoặc mốc đứng trước muộn nhất. */
export function milestoneMin(v: Milestones, key: MilestoneKey): string {
  const floors = MILESTONES.find(m => m.key === key)!.after.map(a => v[a.key]).filter(Boolean);
  return [todayStart(), ...floors].sort().at(-1)!;
}

export const milestonesValid = (v: Milestones, original?: Milestones) =>
  MILESTONES.every(({ key }) => !!v[key]) && Object.keys(milestoneErrors(v, original)).length === 0;

export function guidanceErrors(number: string, date: string) {
  const errors: { number?: string; date?: string } = {};
  if (!number.trim()) errors.number = "Nhập số công văn hướng dẫn của Trường.";
  if (!date) errors.date = "Chọn ngày công văn.";
  return errors;
}
