import { describe, expect, it } from "vitest";
import { getErrorMessage } from "../../src/lib/utils";

// SK-18 / SK-19: lý do BE trả về (kể cả danh sách ô còn thiếu dài) phải tới tay người nộp
describe("getErrorMessage", () => {
  const err = (message: string) => ({ response: { data: { message } } });
  it("keeps a long list of missing fields, cut after a whole item", () => {
    const items = Array.from({ length: 12 }, (_, i) => `Bảng 2 – dòng ${i + 1}: Ngày tháng năm sinh: bắt buộc nhập`);
    const text = getErrorMessage(err("Mẫu 1 - Đơn đề nghị: " + items.join("; ")), "Không thể nộp sáng kiến");
    expect(text.startsWith("Mẫu 1 - Đơn đề nghị: Bảng 2 – dòng 1")).toBe(true);
    expect(text.endsWith("; …")).toBe(true);
    expect(text.length).toBeLessThanOrEqual(305);
  });
  it("still hides technical errors", () => {
    expect(getErrorMessage(err("java.lang.NullPointerException at fit.iuh.X"), "Có lỗi")).toBe("Có lỗi");
  });
});
