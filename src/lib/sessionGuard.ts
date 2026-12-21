/**
 * What happens to open work when the session ends (token expired and could not be refreshed):
 * - pages register a hook that saves their unsaved work (e.g. the template editor's draft) before the redirect;
 * - the page is remembered, and the login page returns to it.
 */

type BeforeSignOut = () => Promise<void> | void;
const hooks = new Set<BeforeSignOut>();

/** Runs `hook` before an expired session redirects to the login page; returns the unregister function. */
export function onBeforeSignOut(hook: BeforeSignOut): () => void {
  hooks.add(hook);
  return () => {
    hooks.delete(hook);
  };
}

/** Lets every registered hook finish (bounded: the redirect must still happen if one hangs). */
export async function runBeforeSignOut(timeoutMs = 5000): Promise<void> {
  const all = Promise.allSettled([...hooks].map(async (h) => h()));
  await Promise.race([all, new Promise((r) => setTimeout(r, timeoutMs))]);
}

const RETURN_KEY = "kltn:return-to";
const RETURN_TTL_MS = 24 * 60 * 60_000;

export function rememberReturnPath(path: string): void {
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/login")) return;
  try {
    localStorage.setItem(RETURN_KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    /* storage full / disabled */
  }
}

/** The page the expired session was on (read only: it is cleared once that page is shown again). */
export function returnPath(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(RETURN_KEY) ?? "null") as { path?: string; at?: number } | null;
    if (!saved?.path || Date.now() - (saved.at ?? 0) > RETURN_TTL_MS) return null;
    return saved.path;
  } catch {
    return null;
  }
}

/** Đường dẫn trong nội bộ trang (chặn chuyển hướng ra ngoài). */
const isSafePath = (p: string | null): p is string =>
  !!p && p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/login");

/**
 * Trang mở sau khi đăng nhập: ?next= trên địa chỉ (link QR bỏ phiếu — không phụ thuộc localStorage, vốn mất khi mở link
 * trong trình duyệt nhúng của Zalo / camera rồi chuyển trình duyệt, hoặc ở chế độ ẩn danh), rồi trang đã nhớ, rồi tổng quan.
 */
// search: địa chỉ CỦA TRANG ĐĂNG NHẬP (useLocation) — window.location có thể đã đổi khi form điều hướng trước
export function loginTarget(search: string): string {
  const next = new URLSearchParams(search).get("next");
  return isSafePath(next) ? next : (returnPath() ?? "/"); // "/" chọn trang đầu theo đợt đánh giá đang mở (HomeRedirect)
}

export function clearReturnPath(): void {
  try {
    localStorage.removeItem(RETURN_KEY);
  } catch {
    /* ignore */
  }
}
