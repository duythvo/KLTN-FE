import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { scanDocx, compileDocx } from "../../src/lib/docx-scan";
import { candidateAtSlot, documentSlots, mergeCandidates } from "../../src/lib/docx-scan/review";

describe("document slot review", () => {
  it("adds explicit signature slots in distinct empty table cells", async () => {
    const scan = await scanDocx(new Uint8Array(await readFile("fixtures/docx/two-signatures.docx")));
    const slots = documentSlots(scan.source).filter(s => !s.text.trim() && s.label.includes("Bảng"));
    expect(slots.length).toBeGreaterThanOrEqual(2);
    const a = candidateAtSlot(scan.source, slots[0], "Chữ ký trái", "signature", []);
    const b = candidateAtSlot(scan.source, slots[1], "Chữ ký phải", "signature", [a]);
    const output = await scanDocx(await compileDocx(scan.source, [a, b]));
    expect(output.candidates.filter(c => c.detector === "marker").map(c => c.field.name).sort()).toEqual([a.field.name, b.field.name].sort());
    expect(a.bindings[0].paragraphPath).not.toEqual(b.bindings[0].paragraphPath);
  });
  it("merges scalar fields by bindings, without inventing document coordinates", async () => {
    const scan = await scanDocx(new Uint8Array(await readFile("fixtures/docx/leaders-and-types.docx")));
    const a = scan.candidates[0];
    const b = { ...scan.candidates[1], field: { ...scan.candidates[1].field, type: a.field.type } };
    expect(mergeCandidates(a,b).bindings).toHaveLength(a.bindings.length + b.bindings.length);
    expect(() => mergeCandidates(a,scan.candidates[1])).toThrow();
  });
});
