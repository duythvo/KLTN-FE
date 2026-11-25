/** Mã danh hiệu là CSTĐCS (TITLE_CSTDCS, CHIEN_SI…, "CSTĐCS"…). */
export const isCstdcs = (t?: string | null) => !!t && /CSTD|CSTĐ|CHIEN_SI/i.test(t);

/**
 * Danh hiệu hiển thị: danh hiệu cao nhất. Đăng ký / đề nghị CSTĐCS lưu kèm LĐTT (để tính trần 15%, tỷ lệ LĐTT…)
 * nhưng chỉ hiện CSTĐCS.
 */
export function highestTitles<T>(items: T[] | null | undefined, code: (x: T) => string | null | undefined = (x) => x as unknown as string): T[] {
  const list = items ?? [];
  return list.some((x) => isCstdcs(code(x))) ? list.filter((x) => isCstdcs(code(x))) : list;
}
