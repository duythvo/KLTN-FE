
/**
 * Ô nhập công văn và 5 mốc thời gian của đợt đánh giá — dùng chung cho Tạo đợt và Sửa đợt (chỉ đợt nháp).
 * Mốc chỉ chọn ngày ("YYYY-MM-DD"): ngày bắt đầu tính từ 00:00, các hạn tính hết 23:59:59 của ngày đó.
 * Kiểm tra ngay khi nhập (backend kiểm tra lại cùng quy tắc):
 * - mốc từ hôm nay trở đi (mốc không đổi khi sửa thì bỏ qua);
 * - hạn nạp điểm < bắt đầu < hạn cá nhân < hạn duyệt < hạn đơn vị, mỗi mốc khác ngày mốc trước;
 * - giai đoạn bình xét (hạn duyệt → hạn đơn vị) ≥ MIN_MEETING_DAYS ngày: 3 vòng bỏ phiếu online (mỗi vòng ≥ 1 ngày) + 1 ngày hoàn tất;
 * - không có ngày kết thúc: đợt kết thúc khi ban hành quyết định khen thưởng;
 * - nhập xong (và đúng) mốc trước mới mở mốc sau.
 */
export type MilestoneKey = "ratingDeadline" | "startDate" | "personalDeadline" | "reviewDeadline" | "unitDeadline";
export type Milestones = Record<MilestoneKey, string>;

import { NO_SCHOOL } from "@/features/evaluation/schoolMode";

const ALL_MILESTONES: { key: MilestoneKey; label: string; hint?: string }[] = [
  { key: "ratingDeadline", label: "Hạn nạp điểm tháng", hint: "Hạn khoa nạp và gửi danh sách xếp loại tháng cho Phòng TC-HC." },
  { key: "startDate", label: "Ngày bắt đầu" },
  { key: "personalDeadline", label: "Hạn nộp hồ sơ cá nhân" },
  { key: "reviewDeadline", label: "Hạn duyệt hồ sơ (chốt DS bình xét)",
    hint: "Chi bộ nhận xét, trưởng đơn vị duyệt / trả về đến hết ngày này; sau đó bắt đầu giai đoạn bình xét." },
  { key: "unitDeadline", label: "Hạn nộp hồ sơ đơn vị",
    hint: NO_SCHOOL ? "Hết ngày này đợt tự kết thúc." : "Sau mốc này là giai đoạn cấp Trường; đợt kết thúc khi ban hành quyết định khen thưởng." },
];
/** deploy_v6: nạp điểm tháng không còn là giai đoạn — bỏ mốc hạn nạp điểm (backend tự đặt trước ngày bắt đầu). */
export const MILESTONES = NO_SCHOOL ? ALL_MILESTONES.filter((m) => m.key !== "ratingDeadline") : ALL_MILESTONES;

export const EMPTY_MILESTONES: Milestones = {
  ratingDeadline: "", startDate: "", personalDeadline: "", reviewDeadline: "", unitDeadline: "",
};

const pad = (n: number) => String(n).padStart(2, "0");
export const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (day: string, n: number) => { const d = new Date(`${day}T00:00`); d.setDate(d.getDate() + n); return localDay(d); };
const nextDay = (day: string) => addDays(day, 1);
/** Giai đoạn bình xét tối thiểu (đồng bộ với backend EvaluationPeriodServiceImpl.MIN_MEETING_DAYS). */
export const MIN_MEETING_DAYS = 4;

/** Ngày đã lưu (ISO) → "YYYY-MM-DD" theo giờ máy. */
export const isoToDay = (iso?: string) => (iso ? localDay(new Date(iso)) : "");
/** "YYYY-MM-DD" → ISO gửi backend: ngày bắt đầu 00:00, các hạn 23:59:59. */
export const dayToIso = (key: MilestoneKey, day: string) =>
  new Date(`${day}T${key === "startDate" ? "00:00:00" : "23:59:59"}`).toISOString();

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
  const today = localDay(new Date());
  MILESTONES.forEach(({ key }, i) => {
    const day = v[key];
    if (!day) return;
    const prev = i > 0 ? MILESTONES[i - 1] : null;
    if ((!original || day !== original[key]) && day < today) errors[key] = "Phải từ hôm nay trở đi.";
    else if (prev && v[prev.key] && day <= v[prev.key]) errors[key] = `Phải sau ngày ${prev.label.toLowerCase()} (không trùng ngày).`;
    else if (key === "unitDeadline" && v.reviewDeadline && day < addDays(v.reviewDeadline, MIN_MEETING_DAYS))
      errors[key] = `Giai đoạn bình xét phải dài ít nhất ${MIN_MEETING_DAYS} ngày (3 vòng bỏ phiếu, mỗi vòng ≥ 1 ngày, và 1 ngày hoàn tất) — từ ${addDays(v.reviewDeadline, MIN_MEETING_DAYS).split("-").reverse().join("/")}.`;
  });
  return errors;
}

/** Ngày nhỏ nhất chọn được (thuộc tính min): hôm nay, hoặc ngày sau mốc trước. */
export function milestoneMin(v: Milestones, key: MilestoneKey): string {
  const i = MILESTONES.findIndex(m => m.key === key);
  const today = localDay(new Date());
  const prev = i > 0 ? v[MILESTONES[i - 1].key] : "";
  const after = prev ? (key === "unitDeadline" ? addDays(prev, MIN_MEETING_DAYS) : nextDay(prev)) : "";
  return after && after > today ? after : today;
}

export const milestonesValid = (v: Milestones, original?: Milestones) =>
  MILESTONES.every(({ key }) => !!v[key]) && Object.keys(milestoneErrors(v, original)).length === 0;

export function guidanceErrors(number: string, date: string) {
  const errors: { number?: string; date?: string } = {};
  if (!number.trim()) errors.number = "Nhập số công văn hướng dẫn của Trường.";
  if (!date) errors.date = "Chọn ngày công văn.";
  return errors;
}
