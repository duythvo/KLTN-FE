import { describe, expect, it } from "vitest";
import { applyPreset } from "@/features/formTemplates/validationPresets";
import { valueIssues } from "@/features/formTemplates/markerFormValidation";
import { entriesFor, fieldFromEntry, groupedEntries, suggestEntry, type DataCatalog } from "@/features/templateEditorV3/eesCatalog";
import type { FieldSchema } from "@/services/formTemplate.types";

const text: FieldSchema = { name: "x", label: "Điểm", type: "text", confidence: 1 };

describe("validation presets", () => {
  it("switch the type, set the rule and show a readable message", () => {
    const score = { ...text, ...applyPreset(text, "score", 20) };
    expect(score).toMatchObject({ type: "number", min: 0, max: 20, preset: "score" });
    expect(valueIssues([score], { x: "21" })[0].message).toBe("Điểm: phải trong khoảng 0 – 20");
    expect(valueIssues([score], { x: "20" })).toEqual([]);

    const year = { ...text, ...applyPreset(text, "academic_year") };
    expect(valueIssues([year], { x: "2024-2026" })[0].message).toContain("năm sau phải bằng năm trước + 1");
    expect(valueIssues([year], { x: "2024" })[0].message).toContain("dạng 2024-2025");
    expect(valueIssues([year], { x: "2024-2025" })).toEqual([]);
  });

  it("clearing a choice preset drops its options", () => {
    // preset "Xếp loại" của đánh giá viên chức đã bỏ (2026-12-08): dùng preset chọn "Giới tính"
    const gender = { ...text, ...applyPreset(text, "gender") };
    expect(gender.type).toBe("select");
    expect(gender.options).toHaveLength(2);
    const cleared = { ...gender, ...applyPreset(gender, undefined) };
    expect(cleared.options).toBeUndefined();
    expect(cleared.preset).toBeUndefined();
  });
});

const catalog: DataCatalog = {
  groups: [{ id: "nguoi", label: "Người" }, { id: "thi_dua", label: "Thi đua" }, { id: "phieu", label: "Phiếu" }],
  slots: [{ code: "MAU_01", name: "Mẫu 01" }],
  entries: [
    { key: "fullName", label: "Họ và tên", group: "nguoi", type: "text", server: true, slots: ["MAU_01"] },
    { key: "politicalIdeology", label: "Chính trị tư tưởng", group: "phieu", type: "textarea", slots: ["MAU_01"] },
    { key: "proposalNumber", label: "Số tờ trình", group: "phieu", type: "text", slots: ["MAU_1_TO_TRINH"] },
    { key: "awardList", label: "Danh sách người đạt danh hiệu", group: "thi_dua", type: "table", server: true,
      params: [{ name: "stage", label: "Mốc", options: [["UNIT", "Đơn vị"], ["DECISION", "Quyết định"]] }],
      columns: [{ key: "stt", label: "STT", type: "text" }, { key: "fullName", label: "Họ và tên", type: "text" }] },
  ],
};

describe("EES data catalog", () => {
  it("offers the function's own data first and hides other functions' data", () => {
    expect(entriesFor(catalog, "MAU_01").map((e) => e.key)).toEqual(["fullName", "politicalIdeology", "awardList"]);
    expect(groupedEntries(catalog, "MAU_01")[0].entries.map((e) => e.key)).toEqual(["fullName", "politicalIdeology"]);
    expect(groupedEntries(catalog, "MAU_01", "danh sach").flatMap((g) => g.entries.map((e) => e.key))).toEqual(["awardList"]);
  });

  it("turns an entry into a system-sourced variable; a list keeps its columns", () => {
    expect(fieldFromEntry(catalog.entries[0], "ho_ten")).toMatchObject({ name: "ho_ten", type: "text", source: { kind: "system", key: "fullName" } });
    const list = fieldFromEntry(catalog.entries[3], "ds");
    expect(list.type).toBe("table");
    expect(list.source?.params).toEqual({ stage: "UNIT" });
    expect(list.columns?.map((c) => c.source?.key)).toEqual(["stt", "fullName"]);
  });

  it("suggests the entry whose label is the swept text", () => {
    expect(suggestEntry("Họ và tên:", catalog.entries)?.key).toBe("fullName");
    expect(suggestEntry("xyz", catalog.entries)).toBeUndefined();
  });
});
