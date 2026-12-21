import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Gộp class Tailwind CSS bằng clsx + tailwind-merge.
 * Tiện ích chuẩn của shadcn/ui dùng trong mọi component.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Lấy thông báo lỗi dễ hiểu từ response của Axios / backend hoặc từ Error.
 */
export function getErrorMessage(err: unknown, fallback = "Có lỗi xảy ra"): string {
  if (!err) return fallback;
  const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
  const candidate = axiosErr.response?.data?.message || (err instanceof Error ? err.message : undefined);
  return candidate && isUserFacingMessage(candidate) ? shorten(candidate.trim()) : fallback;
}

/** Thông điệp nghiệp vụ dài (vd. danh sách trường còn thiếu) được cắt sau mục trọn vẹn cuối cùng vừa đủ chỗ. */
function shorten(text: string, max = 300): string {
  if (text.length <= max) return text;
  const cut = text.lastIndexOf("; ", max);
  return (cut > 0 ? text.slice(0, cut) : text.slice(0, max)) + "; …";
}

/**
 * UI_RULES §4: không bao giờ hiện stack trace, JSON thô hay lỗi kỹ thuật.
 * Thông điệp nghiệp vụ từ backend (câu ngắn, dễ hiểu) thì hiện nguyên.
 */
function isUserFacingMessage(message: string): boolean {
  const text = message.trim();
  if (!text || text.length > 2000) return false;
  return !/(exception|java\.|org\.|sql|jdbc|hibernate|constraint|stack|\bat\s+\w+\.|status code|network error|timeout of|undefined|null pointer|[{}[\]<>])/i.test(
    text,
  );
}

/** Trang cuộn bên trong <main> của DashboardLayout, không phải window — cuộn cả hai cho chắc. */
export function scrollPageToTop() {
  document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
  window.scrollTo({ top: 0, behavior: "smooth" });
}
