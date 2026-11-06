import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { scanDocx, compileDocx } from "../../src/lib/docx-scan";
import { candidateAtSlot, documentSlots, mergeCandidates } from "../../src/lib/docx-scan/review";
import JSZip from "jszip";
import { descendants, W } from "../../src/lib/docx-scan/xml";

describe("document slot review", () => {
  it("inherits Word paragraph alignment and indentation for a new signature slot", async () => {
    const zip = await JSZip.loadAsync(await readFile("fixtures/docx/two-signatures.docx"));
    zip.file("word/document.xml", `<w:document xmlns:w="${W}"><w:body><w:p><w:pPr><w:ind w:left="720"/><w:jc w:val="right"/></w:pPr><w:r><w:t>Signature caption</w:t></w:r></w:p><w:sectPr/></w:body></w:document>`);
    const scan = await scanDocx(await zip.generateAsync({ type: "uint8array" }));
    const field = candidateAtSlot(scan.source, documentSlots(scan.source)[0], "Signature", "signature", []);
    const output = await scanDocx(await compileDocx(scan.source, [field]));
    const paragraphs = descendants(output.source.docs.get("word/document.xml")!.documentElement, "p");
    expect(paragraphs).toHaveLength(2);
    expect(descendants(paragraphs[1], "jc")[0].getAttributeNS(W, "val")).toBe("right");
    expect(descendants(paragraphs[1], "ind")[0].getAttributeNS(W, "left")).toBe("720");
  });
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
