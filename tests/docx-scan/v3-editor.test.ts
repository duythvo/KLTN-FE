import { describe, expect, it } from "vitest";
import { variableKey } from "../../src/lib/docx-scan/markers";
import { parseTag } from "../../src/features/templateEditorV3/adapter";
import { placementAfterLabel } from "../../src/features/templateEditorV3/superDocAdapter";
import { badgeCss, cleanLabel, reconcile, suggestField } from "../../src/features/templateEditorV3/fields";
import type { PlacedVariable } from "../../src/features/templateEditorV3/adapter";

describe("v3 variable keys", () => {
  it("keeps at most four accent-free words (mirrors KLTN-BE VariableKeys)", () => {
    expect(variableKey("Biến này dài quá trời đấy")).toBe("bien_nay_dai_qua");
    expect(variableKey("Họ và tên:")).toBe("ho_va_ten");
    expect(variableKey("Đơn vị công tác")).toBe("don_vi_cong_tac");
    expect(variableKey("1. Chính trị tư tưởng")).toBe("field_1_chinh_tri_tu");
    expect(variableKey("   ")).toBe("bien");
  });
  it("suggests a unique field with a cleaned label", () => {
    expect(cleanLabel("2. Đạo đức, lối sống: ")).toBe("Đạo đức, lối sống");
    const f = suggestField("Họ và tên", ["ho_va_ten"]);
    expect(f.name).toBe("ho_va_ten_2");
    expect(f.label).toBe("Họ và tên");
    expect(f.confidence).toBe(1);
  });
});

describe("placement after a swept label", () => {
  it("skips the colon and replaces a dotted leader", () => {
    const text = "Chức vụ, chức danh: ..........";
    expect(placementAfterLabel(text, "Chức vụ, chức danh".length)).toEqual([20, 30]);
  });
  it("lands right after ': ' when no leader follows", () => {
    expect(placementAfterLabel("Họ và tên: [a]", 9)).toEqual([11, 11]);
  });
  it("keeps the caret when nothing follows", () => {
    expect(placementAfterLabel("Ngày", 4)).toEqual([4, 4]);
  });
});

describe("tag grammar", () => {
  it("parses scalar, option, table and column tags", () => {
    expect(parseTag("kltn:ho_va_ten")).toEqual({ kind: "scalar", key: "ho_va_ten" });
    expect(parseTag("kltn:gioi_tinh:nu")).toEqual({ kind: "option", key: "gioi_tinh", option: "nu" });
    expect(parseTag("kltn:table:bang_1")).toEqual({ kind: "table", key: "bang_1", tableKey: "bang_1" });
    expect(parseTag("kltn:bang_1.ho_ten")).toEqual({ kind: "column", tableKey: "bang_1", key: "ho_ten" });
    expect(parseTag("other:x")).toBeNull();
  });
});

describe("reconcile document controls with field configuration", () => {
  const placed = (p: Partial<PlacedVariable>): PlacedVariable => ({ id: "1", tag: "", kind: "scalar", key: "", controlType: "text", ...p });
  it("adds unknown controls, groups options and reports unplaced fields", () => {
    const result = reconcile(
      [{ name: "chuc_vu", label: "Chức vụ", type: "text", confidence: 1 }],
      [
        placed({ key: "ho_va_ten", alias: "Họ và tên" }),
        placed({ kind: "option", key: "gioi_tinh", option: "nam", alias: "Giới tính: Nam", controlType: "checkbox" }),
        placed({ kind: "option", key: "gioi_tinh", option: "nu", alias: "Giới tính: Nữ", controlType: "checkbox" }),
        placed({ kind: "table", key: "bang_1", tableKey: "bang_1", alias: "Bảng 1" }),
        placed({ kind: "column", key: "ho_ten", tableKey: "bang_1", alias: "Họ tên" }),
      ],
    );
    expect(result.unplaced).toEqual(["chuc_vu"]);
    const byName = Object.fromEntries(result.fields.map((f) => [f.name, f]));
    expect(byName.ho_va_ten.label).toBe("Họ và tên");
    expect(byName.gioi_tinh.type).toBe("radio");
    expect(byName.gioi_tinh.optionKeys).toEqual(["nam", "nu"]);
    expect(byName.gioi_tinh.options).toEqual(["Nam", "Nữ"]);
    expect(byName.bang_1.columns?.map((c) => c.name)).toEqual(["ho_ten"]);
  });
  it("colours pictures green and highlights the selected variable", () => {
    const css = badgeCss([{ name: "chu_ky", label: "Chữ ký", type: "signature", confidence: 1 }], "chu_ky");
    expect(css).toContain('[data-sdt-tag="kltn:chu_ky"]');
    expect(css).toContain("#dcfce7");
    expect(css).toContain("#f59e0b");
  });
});
