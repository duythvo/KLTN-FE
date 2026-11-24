import { describe, expect, it } from "vitest";
import { sheetColumns, sheetPlan, sheetRows } from "@/features/templateEditorV3/scoreSheet";
import { computeValues } from "@/features/formTemplates/computed";
import { valueIssues } from "@/features/formTemplates/markerFormValidation";
import type { V3TableAnalysis, V3TableCell } from "@/features/templateEditorV3/api";

const HEAD = ["TT", "NỘI DUNG ĐÁNH GIÁ", "Mức đánh giá tối đa", "Đơn vị đánh giá", "Ban Giám hiệu phụ trách đánh giá", "GHI CHÚ"];
// Mẫu 07 thu gọn: [TT, nội dung, tối đa]; null TT = ô gộp dọc với dòng trên
const BODY: [string | null, string, string][] = [
  ["Tiêu chí I", "TIÊU CHÍ CHUNG", "100"], ["1", "Nội bộ đoàn kết", "20"], ["2", "Tiết kiệm", "20"],
  ["Tiêu chí II", "KẾT QUẢ ĐG VÀ THỰC HIỆN NHIỆM VỤ", "100"], ["1", "Kết quả đánh giá VC, NLĐ", "60"], ["1.1", "100% hoàn thành…", "60"], ["1.2", "100% viên chức…", "50"],
  ["2", "Thực hiện nhiệm vụ", "30"], ["3", "Nhiệm vụ khác", "10"],
  ["Tổng điểm", "Tiêu chí I", "100"], [null, "Tiêu chí II", "100"],
];
const cell = (row: number, gridStart: number, text: string, continuation = false, label = text): V3TableCell =>
  ({ row, gridStart, gridSpan: 1, rowSpan: 1, continuation, originRow: continuation ? row - 1 : null, text, label, key: "", variableKey: null, suggested: false, nested: false });
const table: V3TableAnalysis = {
  index: 0, tableKey: "bang_1", dataTable: true, borderSource: null, rowCount: BODY.length + 1, gridColumns: 6, headerRows: 1, templateRow: null,
  columns: [], scanned: false, warnings: [],
  cells: [...HEAD.map((h, g) => cell(0, g, h)), ...BODY.flatMap(([tt, label, max], i) => [
    tt === null ? cell(i + 1, 0, "", true, "Tổng điểm") : cell(i + 1, 0, tt), cell(i + 1, 1, label), cell(i + 1, 2, max), cell(i + 1, 3, ""), cell(i + 1, 4, ""), cell(i + 1, 5, "")])],
};

describe("bảng chấm điểm", () => {
  const columns = sheetColumns(table);
  const rows = sheetRows(table, columns);

  it("guesses the role of each column from its header", () => {
    expect(columns.map((c) => c.role)).toEqual(["number", "criterion", "max", "score", "score", "note"]);
    expect(columns.map((c) => c.code).slice(3, 5)).toEqual(["dv", "bgh"]);
  });

  it("builds the criteria tree: sum groups, a pick-one-level group, totals per criterion", () => {
    expect(rows.map((r) => `${r.code}:${r.kind}`)).toEqual([
      "i:sum", "i_1:score", "i_2:score", "ii:sum", "ii_1:pick", "ii_1_1:score", "ii_1_2:score", "ii_2:score", "ii_3:score", "tong_i:total", "tong_ii:total"]);
  });

  it("creates one variable per row in each score column with its maximum, and computed totals", () => {
    columns[4].fillStep = 2; // BGH chấm ở bước ký 2
    const { cells, fields } = sheetPlan(columns, rows, { required: true, used: new Set() });
    const by = Object.fromEntries(fields.map((f) => [f.name, f]));
    expect(by.dv_i_1).toMatchObject({ type: "number", min: 0, max: 20, required: true });
    expect(by.dv_ii_1_2).toMatchObject({ min: 50, max: 50, required: false }); // một mức: đúng điểm của mức
    expect(by.dv_ii_1.compute).toEqual({ op: "pick", of: ["dv_ii_1_1", "dv_ii_1_2"] });
    expect(by.dv_tong_ii.compute).toEqual({ op: "sum", of: ["dv_ii"] });
    expect(by.bgh_i_1.fillStep).toBe(2);
    expect(by.gc_tong_i).toBeUndefined(); // ghi chú không có ở dòng tổng
    expect(cells.find((c) => c.key === "dv_i_1")).toMatchObject({ row: 2, gridStart: 3 });

    const scored = computeValues(fields, { dv_i_1: "18", dv_i_2: "20", dv_ii_1_2: "50", dv_ii_2: "25", dv_ii_3: "8" }).values;
    expect([scored.dv_i, scored.dv_ii, scored.dv_tong_i, scored.dv_tong_ii]).toEqual(["38", "83", "38", "83"]);
    const issues = valueIssues(fields.filter((f) => !f.fillStep), { ...scored, dv_ii_1_1: "60", dv_i_1: "21" }).map((i) => i.message);
    expect(issues.some((m) => m.includes("chỉ chọn một mức"))).toBe(true);
    expect(issues.some((m) => m.includes("0 – 20"))).toBe(true);
  });
});
