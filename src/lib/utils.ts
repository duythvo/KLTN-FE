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
  if (axiosErr.response?.data?.message) {
    return axiosErr.response.data.message;
  }
  if (err instanceof Error && err.message && !err.message.startsWith("Request failed with status code")) {
    return err.message;
  }
  return fallback;
}
