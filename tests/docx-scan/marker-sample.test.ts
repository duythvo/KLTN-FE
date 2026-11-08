import { describe, expect, it } from "vitest";
import { sampleValues } from "../../src/features/formTemplates/markerSampleValues";
import { valueIssues } from "../../src/features/formTemplates/markerFormValidation";
import type { FieldSchema } from "../../src/services/formTemplate.types";

const f = (name: string, type: FieldSchema["type"], extra: Partial<FieldSchema> = {}): FieldSchema => ({ name, label: name, type, confidence: 1, ...extra });
const PNG = "data:image/png;base64,iVBORw0KGgo=";

describe("Điền dữ liệu mẫu", () => {
  const fields = [
    f("ho_va_ten", "text", { required: true }), f("ngay_ky", "date"), f("cccd", "idNumber"), f("email", "email"), f("dien_thoai", "tel"),
    f("kinh_phi", "currency"), f("gioi_tinh", "radio", { options: ["Nam", "Nữ"], optionKeys: ["nam", "nu"] }),
    f("dong_y", "checkbox"), f("chu_ky", "signature"),
    f("bang_1", "table", { columns: [f("stt", "text"), f("ho_ten", "text"), f("nam_sinh", "number")] }),
  ];
  it("produces values that pass the form's own validation", () => {
    const values = sampleValues(fields, {}, PNG, new Date("2026-11-08T08:00:00Z"));
    expect(values.ho_va_ten).toBe("Nguyễn Văn A");
    expect(values.ngay_ky).toBe("2026-11-08");
    expect(values.gioi_tinh).toBe("Nam");
    expect(values.chu_ky).toBe(PNG);
    expect(values.bang_1).toEqual([{ stt: "1", ho_ten: "Nguyễn Văn A", nam_sinh: "1" }, { stt: "2", ho_ten: "Nguyễn Văn A", nam_sinh: "2" }]);
    expect(valueIssues(fields, values)).toEqual([]);
  });
  it("keeps what the user typed and skips samples that break a custom pattern", () => {
    const values = sampleValues([f("ho_va_ten", "text"), f("ma_so", "text", { pattern: "^SV\d{6}$" })], { ho_va_ten: "Trần Thị B" });
    expect(values.ho_va_ten).toBe("Trần Thị B");
    expect(values.ma_so).toBe("");
  });
});
