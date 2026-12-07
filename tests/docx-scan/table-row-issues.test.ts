import { describe, expect, it } from "vitest";
import { valueIssues } from "../../src/features/formTemplates/markerFormValidation";
import type { FieldSchema } from "../../src/services/formTemplate.types";

// SK-12: bấm Tiếp ở Mẫu 1 khi dòng đồng tác giả của Bảng 2 còn trống — lỗi phải chỉ rõ bảng và dòng nào
describe("table row issues", () => {
  const bang2: FieldSchema = { name: "bang_2", label: "Bảng 2", type: "table", confidence: 1, columns: [
    { name: "ho_va_ten", label: "Họ và tên", type: "text", confidence: 1 },
    { name: "ngay_sinh", label: "Ngày tháng năm sinh", type: "text", required: true, confidence: 1 },
  ] };
  it("names the table and the row of a missing cell", () => {
    const issues = valueIssues([bang2], { bang_2: [{ ho_va_ten: "A", ngay_sinh: "1/1/1990" }, { ho_va_ten: "ThS. Lâm Gia Huy" }] });
    expect(issues).toHaveLength(1);
    expect(issues[0].path).toEqual(["bang_2", 1, "ngay_sinh"]);
    expect(issues[0].message).toBe("Bảng 2 – dòng 2: Ngày tháng năm sinh: bắt buộc nhập");
  });
});
