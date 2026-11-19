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
  return candidate && isUserFacingMessage(candidate) ? candidate : fallback;
}

/**
 * UI_RULES §4: never show stack traces, raw JSON or technical errors.
 * Business messages from the backend (short, human sentences) pass through.
 */
function isUserFacingMessage(message: string): boolean {
  const text = message.trim();
  if (!text || text.length > 200) return false;
  return !/(exception|java\.|org\.|sql|jdbc|hibernate|constraint|stack|\bat\s+\w+\.|status code|network error|timeout of|undefined|null pointer|[{}[\]<>])/i.test(text);
}

/** Pages scroll inside DashboardLayout's <main>, not window — scroll both to be safe. */
export function scrollPageToTop() {
  document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
  window.scrollTo({ top: 0, behavior: "smooth" });
}
