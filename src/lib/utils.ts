import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges Tailwind CSS class names using clsx + tailwind-merge.
 * This is the standard shadcn/ui utility used across all components.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Extracts a friendly error message from Axios / backend response or Error instance.
 */
export function getErrorMessage(err: unknown, fallback = "Có lỗi xảy ra"): string {
  if (!err) return fallback;
  const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
  const candidate = axiosErr.response?.data?.message || (err instanceof Error ? err.message : undefined);
  return candidate && isUserFacingMessage(candidate) ? shorten(candidate.trim()) : fallback;
}

/** A long business message (e.g. the list of missing fields) is cut after the last whole item that fits. */
function shorten(text: string, max = 300): string {
  if (text.length <= max) return text;
  const cut = text.lastIndexOf("; ", max);
  return (cut > 0 ? text.slice(0, cut) : text.slice(0, max)) + "; …";
}

/**
 * UI_RULES §4: never show stack traces, raw JSON or technical errors.
 * Business messages from the backend (short, human sentences) pass through.
 */
function isUserFacingMessage(message: string): boolean {
  const text = message.trim();
  if (!text || text.length > 2000) return false;
  return !/(exception|java\.|org\.|sql|jdbc|hibernate|constraint|stack|\bat\s+\w+\.|status code|network error|timeout of|undefined|null pointer|[{}[\]<>])/i.test(
    text,
  );
}

/** Pages scroll inside DashboardLayout's <main>, not window — scroll both to be safe. */
export function scrollPageToTop() {
  document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
  window.scrollTo({ top: 0, behavior: "smooth" });
}
