/**
 * Điều gì xảy ra với phần việc đang mở khi phiên kết thúc (token hết hạn và không làm mới được):
 * - các trang đăng ký hook lưu phần chưa lưu (vd. bản nháp của trình soạn biểu mẫu) trước khi chuyển trang;
 * - trang hiện tại được ghi nhớ, và trang đăng nhập sẽ quay lại đó.
 */

type BeforeSignOut = () => Promise<void> | void;
const hooks = new Set<BeforeSignOut>();

/** Chạy `hook` trước khi phiên hết hạn chuyển sang trang đăng nhập; trả về hàm hủy đăng ký. */
export function onBeforeSignOut(hook: BeforeSignOut): () => void {
  hooks.add(hook);
  return () => {
    hooks.delete(hook);
  };
}

/** Chờ mọi hook đã đăng ký chạy xong (có giới hạn: vẫn phải chuyển trang nếu một hook bị treo). */
export async function runBeforeSignOut(timeoutMs = 5000): Promise<void> {
  const all = Promise.allSettled([...hooks].map(async (h) => h()));
  await Promise.race([all, new Promise((r) => setTimeout(r, timeoutMs))]);
}

const RETURN_KEY = "kltn:return-to";
const RETURN_TTL_MS = 24 * 60 * 60_000;

/** Ghi nhớ trang để quay lại sau khi đăng nhập. */
export function rememberReturnPath(path: string): void {
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/login")) return;
  try {
    localStorage.setItem(RETURN_KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    /* storage đầy / bị tắt */
  }
}

/** Trang của phiên vừa hết hạn (chỉ đọc: được xóa khi trang đó hiện lại). */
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
/** Trang mở sau khi đăng nhập: `?next=` an toàn, trang đã ghi nhớ, hoặc "/". */
export function loginTarget(search: string): string {
  const next = new URLSearchParams(search).get("next");
  return isSafePath(next) ? next : (returnPath() ?? "/"); // "/" chọn trang đầu theo đợt đánh giá đang mở (HomeRedirect)
}

/** Xóa trang đã ghi nhớ. */
export function clearReturnPath(): void {
  try {
    localStorage.removeItem(RETURN_KEY);
  } catch {
    /* ignore */
  }
}
