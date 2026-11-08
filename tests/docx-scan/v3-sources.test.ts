import { describe, expect, it } from "vitest";
import type { FieldSchema } from "@/services/formTemplate.types";
import { academicYear, prefillValues, sourceLabel, suggestSource, typeForSource } from "@/features/templateEditorV3/sources";

const field = (name: string, extra: Partial<FieldSchema> = {}): FieldSchema => ({ name, label: name, type: "text", ...extra });

describe("v3 smart field sources", () => {
  it("computes the Vietnamese school year (starts in August)", () => {
    expect(academicYear(new Date(2026, 10, 8))).toBe("2026-2027");
    expect(academicYear(new Date(2027, 2, 1))).toBe("2026-2027");
    expect(academicYear(new Date(2026, 6, 31))).toBe("2025-2026");
  });

  it("prefills empty values only", () => {
    const fields = [
      field("ho_ten", { smartType: "user_data", userFieldKey: "fullName" }),
      field("email", { type: "email", smartType: "user_data", userFieldKey: "email" }),
      field("ten_sk", { smartType: "innovation_data", userFieldKey: "innovationName" }),
      field("nam_hoc", { smartType: "academic_year" }),
      field("ngay", { type: "date", smartType: "current_date" }),
      field("ghi_chu"),
    ];
    const out = prefillValues(fields, {
      user: { fullName: "Trần Thị B", email: "b@iuh.edu.vn" },
      innovation: { innovationName: "Số hoá biểu mẫu" },
      today: new Date(2026, 10, 8),
    }, { email: "da-sua@iuh.edu.vn" });
    expect(out).toEqual({
      ho_ten: "Trần Thị B", email: "da-sua@iuh.edu.vn", ten_sk: "Số hoá biểu mẫu", nam_hoc: "2026-2027", ngay: "2026-11-08",
    });
  });

  it("guesses a source from the swept label", () => {
    expect(suggestSource("Họ và tên")).toEqual({ smartType: "user_data", userFieldKey: "fullName" });
    expect(suggestSource("Tên sáng kiến")).toEqual({ smartType: "innovation_data", userFieldKey: "innovationName" });
    expect(suggestSource("Năm học")).toEqual({ smartType: "academic_year" });
    expect(suggestSource("Số điện thoại")).toEqual({ smartType: "user_data", userFieldKey: "phoneNumber" });
    expect(suggestSource("Chức vụ, chức danh")).toBeNull();
  });

  it("derives the field type a source needs", () => {
    expect(typeForSource("current_date", undefined, "text")).toBe("date");
    expect(typeForSource("user_data", "email", "text")).toBe("email");
    expect(typeForSource("user_data", "fullName", "textarea")).toBe("textarea");
    expect(typeForSource("academic_year", undefined, "number")).toBe("text");
    expect(sourceLabel(field("x", { smartType: "user_data", userFieldKey: "fullName" }))).toBe("Dữ liệu người dùng · Họ và tên");
  });
});
