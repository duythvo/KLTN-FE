import { differenceInCalendarDays, parseISO } from "date-fns";

/** Số ngày từ hôm nay tới hạn (âm: đã qua). */
export function daysUntil(date: string | Date, today: Date = new Date()) {
  return differenceInCalendarDays(typeof date === "string" ? parseISO(date) : date, today);
}

/** Màu theo độ gấp: >7 ngày xanh chủ đạo, ≤7 vàng, ≤2 / hôm nay đỏ, đã qua xám. */
export function deadlineTone(days: number) {
  if (days < 0) return "border-slate-200 bg-slate-50 text-slate-500";
  if (days <= 2) return "border-rose-200 bg-rose-50 text-rose-700";
  if (days <= 7) return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-blue-200 bg-blue-50 text-[#21409A]";
}

/** Chữ cho số ngày còn lại tới hạn. */
export function daysLabel(days: number) {
  if (days < 0) return "đã qua";
  if (days === 0) return "hôm nay";
  return `còn ${days} ngày`;
}
