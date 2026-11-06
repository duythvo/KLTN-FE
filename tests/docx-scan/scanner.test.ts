import { describe, expect, it } from "vitest";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import JSZip from "jszip";
import { compileDocx, inferType, loadDocx, paragraphText, parseMarkers, replaceRange, scanDocx, slug, uniqueName } from "../../src/lib/docx-scan";
import { W, atPath, descendants } from "../../src/lib/docx-scan/xml";
import type { FieldCandidate } from "../../src/lib/docx-scan";
import { MARKER_FIELD_TYPES } from "../../src/services/formTemplate.types";

const fixtures = resolve("fixtures/docx");
const bytes = async (name: string) => new Uint8Array(await readFile(join(fixtures, name + ".docx")));
const parse = (xml: string) => new DOMParser().parseFromString(xml, "application/xml");
const wrap = (body: string) => `<w:p xmlns:w="${W}">${body}</w:p>`;
const sourceWithBody = async (body: string) => {
  const zip = await JSZip.loadAsync(await bytes("split-runs"));
  const xml = await zip.file("word/document.xml")!.async("string");
  zip.file("word/document.xml", xml.replace(/<w:body>[\s\S]*?<w:sectPr>/, "<w:body>" + body + "<w:sectPr>"));
  return zip.generateAsync({ type: "uint8array" });
};

describe("field names and types", () => {
  it("matches the shared versioned JSON contract", async () => {
    const contract = JSON.parse(await readFile(resolve("src/lib/docx-scan/template-marker-schema.v1.json"), "utf8"));
    expect(contract.$defs.Field.properties.type.enum).toEqual([...MARKER_FIELD_TYPES]);
  });
  it.each([
    ["Đặng Thị Ánh", "dang_thi_anh"], ["Điện thoại", "dien_thoai"], ["12 tháng", "field_12_thang"], ["", "field"],
  ])("slug %s", (label, expected) => expect(slug(label)).toBe(expected));
  it("deduplicates inferred names", () => {
    const names = new Set<string>();
    expect([uniqueName("ten", names), uniqueName("ten", names), uniqueName("ten", names)]).toEqual(["ten", "ten_2", "ten_3"]);
  });
  it.each([
    ["Số điện thoại", "tel"], ["Số CCCD", "idNumber"], ["Chữ ký ngày nhận", "signature"], ["Kinh phí", "currency"],
    ["Email", "email"], ["Ngày sinh", "date"], ["Số lượng", "number"], ["Nội dung", "textarea"], ["Họ tên", "text"],
  ])("infers %s", (label, expected) => expect(inferType(label)).toBe(expected));
});

describe("OpenXML text replacement", () => {
  it("preserves run properties, prefix and suffix across runs", () => {
    const doc = parse(wrap('<w:r><w:rPr><w:b/></w:rPr><w:t>ABC {{na</w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>me}} XYZ</w:t></w:r>'));
    const p = doc.documentElement;
    const originalProperties = Array.from(doc.getElementsByTagNameNS(W, "rPr"), e => e.outerHTML);
    replaceRange(paragraphText(p).segments, 4, 12, "{{ho_ten}}");
    expect(paragraphText(p).text).toBe("ABC {{ho_ten}} XYZ");
    expect(Array.from(doc.getElementsByTagNameNS(W, "rPr"), e => e.outerHTML)).toEqual(originalProperties);
    expect(doc.getElementsByTagNameNS(W, "t")[0].getAttribute("xml:space")).toBe("preserve");
  });
  it("maps tabs and breaks and excludes deleted text", () => {
    const p = parse(wrap('<w:r><w:t>A</w:t><w:tab/><w:t>B</w:t><w:br/><w:t>C</w:t></w:r><w:del><w:r><w:delText>deleted</w:delText></w:r></w:del>')).documentElement;
    expect(paragraphText(p).text).toBe("A\tB\nC");
    replaceRange(paragraphText(p).segments, 1, 4, "--");
    expect(paragraphText(p).text).toBe("A--C");
  });
  it("handles UTF-16 offsets without dropping adjacent Vietnamese or emoji", () => {
    const p = parse(wrap('<w:r><w:t>Đặng 😀 ... cuối</w:t></w:r>')).documentElement;
    const text = paragraphText(p).text;
    const from = text.indexOf("...");
    replaceRange(paragraphText(p).segments, from, from + 3, "{{ten}}");
    expect(paragraphText(p).text).toBe("Đặng 😀 {{ten}} cuối");
    expect(() => replaceRange(paragraphText(p).segments, -1, 2, "x")).toThrow();
  });
  it("uses fallback only when no supported Choice exists", () => {
    const p = parse(wrap('<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:future="urn:future"><mc:Choice Requires="future"><w:r><w:t>unsupported</w:t></w:r></mc:Choice><mc:Fallback><w:r><w:t>fallback</w:t></w:r></mc:Fallback></mc:AlternateContent>')).documentElement;
    expect(paragraphText(p).text).toBe("fallback");
  });
  it("never reads tab stops from paragraph properties as display text", () => {
    const p = parse(wrap('<w:pPr><w:tabs><w:tab w:val="left" w:pos="4320"/></w:tabs></w:pPr><w:r><w:t>Actual text</w:t></w:r>')).documentElement;
    expect(paragraphText(p).text).toBe("Actual text");
  });
});

describe("heuristic boundaries", () => {
  it("does not turn narrative mentions of authors or a date header into slots", async () => {
    const scan = await scanDocx(await sourceWithBody('<w:p><w:r><w:t>Đánh giá theo ý kiến của tác giả</w:t></w:r></w:p><w:p><w:r><w:t>Ngày tháng năm sinh</w:t></w:r></w:p>'));
    expect(scan.candidates).toEqual([]);
  });
  it("groups a caption, spacer and signing instruction into one signature", async () => {
    const scan = await scanDocx(await sourceWithBody('<w:p><w:r><w:t>Tác giả</w:t></w:r></w:p><w:p/><w:p><w:r><w:t>(Ký và ghi rõ họ tên)</w:t></w:r></w:p>'));
    expect(scan.candidates.map(c => c.field.name)).toEqual(["tac_gia"]);
  });
  it("structure overrides a label when a dotted input spans lines", async () => {
    const scan = await scanDocx(await sourceWithBody('<w:p><w:r><w:t>Ý kiến: ....</w:t><w:br/><w:t>........</w:t></w:r></w:p>'));
    expect(scan.candidates[0].field.type).toBe("textarea");
  });
  it("requires confirmation before replacing a fixed date year", async () => {
    const scan = await scanDocx(await sourceWithBody('<w:p><w:r><w:t>ngày ... tháng ... năm 2025</w:t></w:r></w:p>'));
    expect(scan.candidates[0].requiresConfirmation).toBe(true);
    expect(scan.warnings.map(w => w.code)).toContain("FIXED_DATE_YEAR");
  });
});

describe("marker grammar", () => {
  it("parses typed markers and table columns", () => {
    expect(parseMarkers('{{x}}{{sig:s}}{{date:d:day}}{{check:c:yes}}{{#table:rows}}{{rows.name}}{{/table:rows}}').map(m => [m.name, m.kind])).toEqual([
      ["x", "value"], ["s", "signature"], ["d", "date"], ["c", "check"], ["rows", "tableStart"], ["rows", "value"], ["rows", "tableEnd"],
    ]);
  });
  it.each(["{{bad:name}}", "{{123}}", "{{date:d:hour}}", "{{check:a:}}", "{{x.y.z}}", "{{open", "{{}}"])("rejects %s", value => expect(() => parseMarkers(value)).toThrow());
});

describe("golden fixtures", async () => {
  const names = (await readdir(fixtures)).filter(n => n.endsWith(".golden.json")).map(n => n.replace(".golden.json", ""));
  for (const name of names) {
    it(`${name}: scan and marker round trip`, async () => {
      const input = await bytes(name);
      const result = await scanDocx(input);
      const golden = JSON.parse(await readFile(join(fixtures, name + ".golden.json"), "utf8"));
      expect(result.candidates.map(c => ({ name: c.field.name, type: c.field.type, detector: c.detector }))).toEqual(golden);
      const originals = new Map(await Promise.all(Object.keys(result.source.zip.files).filter(n => !result.source.zip.files[n].dir).map(async n => [n, await result.source.zip.file(n)!.async("uint8array")] as const)));
      const originalXml = new XMLSerializer().serializeToString(result.source.docs.get("word/document.xml")!);
      const blob = await compileDocx(result.source, result.candidates);
      const output = await scanDocx(blob);
      expect(output.candidates.filter(c => c.detector === "marker").map(c => c.field.name).sort()).toEqual(result.candidates.map(c => c.field.name).sort());
      expect(new XMLSerializer().serializeToString(result.source.docs.get("word/document.xml")!)).toBe(originalXml);
      for (const [entry, content] of originals) {
        if (!result.candidates.some(c => c.bindings.some(b => b.part === entry))) expect(await output.source.zip.file(entry)!.async("uint8array")).toEqual(content);
      }
      await mkdir("artifacts/docx-scan", { recursive: true });
      await writeFile(`artifacts/docx-scan/${name}.docx`, new Uint8Array(await blob.arrayBuffer()));
      await writeFile(`artifacts/docx-scan/${name}.fields.json`, JSON.stringify(result.candidates.map(c => c.field), null, 2));
    });
  }
});

describe("compiler guards and layout", () => {
  it("places both signature markers in their own cells without moving captions", async () => {
    const scan = await scanDocx(await bytes("two-signatures"));
    const compiled = await compileDocx(scan.source, scan.candidates);
    const output = await loadDocx(compiled);
    const cells = descendants(output.docs.get("word/document.xml")!.documentElement, "tc");
    expect(cells[0].textContent).toContain("Người lập{{sig:nguoi_lap}}");
    expect(cells[1].textContent).toContain("Xác nhận{{sig:xac_nhan}}");
    expect(cells[0].textContent).not.toContain("{{sig:xac_nhan}}");
    expect(cells[1].textContent).not.toContain("{{sig:nguoi_lap}}");
    expect(paragraphText(descendants(cells[0], "p")[0]).text).toBe("Người lập");
    expect(paragraphText(descendants(cells[1], "p")[0]).text).toBe("Xác nhận");
    expect(paragraphText(descendants(cells[0], "p")[1]).text).toBe("{{sig:nguoi_lap}}");
  });
  it("keeps repeated explicit names as one field with multiple bindings", async () => {
    const scan = await scanDocx(await bytes("header-footer-landscape"));
    expect(scan.candidates.find(c => c.field.name === "ho_ten")!.bindings).toHaveLength(2);
    const out = await loadDocx(await compileDocx(scan.source, scan.candidates));
    expect(descendants(out.docs.get("word/document.xml")!.documentElement, "pgSz")[0].getAttributeNS(W, "orient")).toBe("landscape");
  });
  it("never clones table rows while compiling", async () => {
    const scan = await scanDocx(await bytes("list-table"));
    expect(scan.candidates[0].field.columns?.map(c => c.type)).toEqual(["text", "tel"]);
    const out = await loadDocx(await compileDocx(scan.source, scan.candidates));
    expect(descendants(out.docs.get("word/document.xml")!.documentElement, "tr")).toHaveLength(2);
    const markers = (await scanDocx(await compileDocx(scan.source, scan.candidates))).candidates[0];
    expect(markers.bindings.map(b => b.markerKind)).toContain("tableStart");
  });
  it("renames an explicit marker; ignoring removes an explicit marker only", async () => {
    const scan = await scanDocx(await bytes("split-runs"));
    const renamed: FieldCandidate = { ...scan.candidates[0], field: { ...scan.candidates[0].field, name: "ten_moi" } };
    expect((await scanDocx(await compileDocx(scan.source, [renamed]))).candidates[0].field.name).toBe("ten_moi");
    const ignored = await loadDocx(await compileDocx(scan.source, []));
    expect(paragraphText(descendants(ignored.docs.get("word/document.xml")!.documentElement, "p")[0]).text).toBe("Before  after");
  });
  it("rejects wrong-source bindings, changed ranges and duplicate fields", async () => {
    const scan = await scanDocx(await bytes("leaders-and-types"));
    const first = scan.candidates[0];
    await expect(compileDocx(scan.source, [{ ...first, sourceHash: "other" }])).rejects.toThrow("khác");
    await expect(compileDocx(scan.source, [first, first])).rejects.toThrow();
    await expect(compileDocx(scan.source, [{ ...first, bindings: first.bindings.map(b => ({ ...b, expectedText: "wrong" })) }])).rejects.toThrow("thay đổi");
    const p = atPath(scan.source.docs.get(first.bindings[0].part)!, first.bindings[0].paragraphPath);
    expect(paragraphText(p).text).toContain("........");
  });
  it("rejects overlapping ranges", async () => {
    const scan = await scanDocx(await bytes("leaders-and-types"));
    const first = scan.candidates[0];
    await expect(compileDocx(scan.source, [first, { ...first, id: "other", field: { ...first.field, name: "different" } }])).rejects.toThrow("chồng nhau");
  });
  it("rejects a ZIP that is not a DOCX", async () => {
    const zip = new JSZip(); zip.file("hello.txt", "Hello");
    await expect(loadDocx(await zip.generateAsync({ type: "uint8array" }))).rejects.toThrow("DOCX");
  });
});

describe("local research forms", () => {
  it.each(["mau01", "mau02", "mau03"])("%s: compile real source and preserve table geometry", async name => {
    const scan = await scanDocx(new Uint8Array(await readFile(join(fixtures, "source", name + ".docx"))));
    const golden = JSON.parse(await readFile(join(fixtures, "source", name + ".golden.json"), "utf8"));
    expect(scan.candidates.map(c => ({ name: c.field.name, type: c.field.type, detector: c.detector }))).toEqual(golden);
    const signatureCount = scan.candidates.filter(c => c.field.type === "signature").length;
    expect(signatureCount).toBeGreaterThan(0);
    const compiled = await compileDocx(scan.source, scan.candidates);
    const output = await loadDocx(compiled);
    for (const tag of ["tblPr", "tblGrid", "tcPr", "sectPr", "pPr", "rPr"]) {
      const before = descendants(scan.source.docs.get("word/document.xml")!.documentElement, tag).map(el => new XMLSerializer().serializeToString(el));
      const insertedNames = new Set(scan.candidates.filter(c => c.bindings.some(b => b.placement === "afterParagraph")).map(c => c.field.name));
      const after = descendants(output.docs.get("word/document.xml")!.documentElement, tag).filter(el => {
        let paragraph: Element | null = el.parentElement;
        while (paragraph && paragraph.localName !== "p") paragraph = paragraph.parentElement;
        const marker = paragraph ? /^\{\{sig:([^}]+)\}\}$/.exec(paragraphText(paragraph).text) : null;
        return !marker || !insertedNames.has(marker[1]);
      }).map(el => new XMLSerializer().serializeToString(el));
      expect(after, tag).toEqual(before);
    }
    const markers = (await scanDocx(compiled)).candidates.filter(c => c.detector === "marker");
    expect(markers.map(c => c.field.name).sort()).toEqual(scan.candidates.map(c => c.field.name).sort());
    await mkdir("artifacts/docx-scan", { recursive: true });
    await writeFile(`artifacts/docx-scan/${name}.docx`, new Uint8Array(await compiled.arrayBuffer()));
    await writeFile(`artifacts/docx-scan/${name}.scan.json`, JSON.stringify(scan.candidates.map(c => ({name:c.field.name,type:c.field.type,detector:c.detector,context:c.context})),null,2));
    await writeFile(`artifacts/docx-scan/${name}.fields.json`, JSON.stringify(scan.candidates.map(c => c.field), null, 2));
  });
});
