import { useCallback, useEffect, useRef } from "react";

/**
 * Lưu tạm dữ liệu đang nhập ở trình duyệt (2026-12-15): người dùng rời trang giữa chừng thì quay lại vẫn còn.
 * Khoá theo người dùng; xoá khi đã lưu / tạo xong trên máy chủ.
 */
export interface LocalDraft<T> {
  value: T;
  at: number;
}

const PREFIX = "kltn_draft:";

/** Khóa bản nháp local theo người dùng và tên. */
export const draftKey = (userId: string | undefined | null, name: string) => `${PREFIX}${userId ?? "anon"}:${name}`;

/** Đọc bản nháp local (null nếu không có hoặc hỏng). */
export function readDraft<T>(key: string): LocalDraft<T> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalDraft<T>;
    return parsed && typeof parsed.at === "number" && "value" in parsed ? parsed : null;
  } catch {
    return null;
  }
}

/** Xóa bản nháp local. */
export function clearDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* bộ nhớ trình duyệt bị chặn: không có gì để xoá */
  }
}

/**
 * Ghi {@code value} sau mỗi lần đổi (gom 400 ms). {@code enabled = false} (vd. chưa nhập gì, đang gửi) thì không ghi.
 * {@code isEmpty}: giá trị coi như trống thì xoá bản nháp thay vì ghi.
 */
export function useAutoSaveDraft<T>(
  key: string,
  value: T,
  { enabled = true, isEmpty }: { enabled?: boolean; isEmpty?: (v: T) => boolean } = {},
) {
  const json = JSON.stringify(value);
  const latest = useRef({ key, json, enabled, isEmpty, pending: false });
  useEffect(() => {
    latest.current = { ...latest.current, key, enabled, isEmpty };
  });
  useEffect(() => {
    if (!enabled) return;
    latest.current.json = json;
    latest.current.pending = true;
    const timer = setTimeout(() => write(latest.current), 400);
    return () => clearTimeout(timer);
  }, [key, json, enabled]);
  // rời trang trước khi kịp ghi: ghi nốt (trừ khi đã discard)
  useEffect(
    () => () => {
      if (latest.current.pending && latest.current.enabled) write(latest.current);
    },
    [],
  );
  /** Đã lưu xong trên máy chủ / người dùng bỏ: xoá bản nháp và bỏ phần đang chờ ghi. */
  return useCallback(() => {
    latest.current.pending = false;
    clearDraft(latest.current.key);
  }, []);
}

function write<T>(state: { key: string; json: string; isEmpty?: (v: T) => boolean; pending: boolean }) {
  state.pending = false;
  try {
    const value = JSON.parse(state.json) as T;
    if (state.isEmpty?.(value)) localStorage.removeItem(state.key);
    else localStorage.setItem(state.key, JSON.stringify({ value, at: Date.now() }));
  } catch {
    /* hết chỗ / bị chặn: bỏ qua, không chặn việc nhập */
  }
}
