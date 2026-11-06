import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import { compileDocx, loadDocx, paragraphText } from "../../src/lib/docx-scan";
import { atPath, descendants, W } from "../../src/lib/docx-scan/xml";
import { candidateFromSelection, configuredName, moveOccurrence, selectionLabel, visualPreviewSource } from "../../src/lib/docx-scan/visual";
import { decorateParagraphs, identifyParagraphs, pointFromDom } from "../../src/features/formTemplates/visualPreviewDom";

const caption="1. Tên sáng kiến:";
async function source() {
  const zip=await JSZip.loadAsync(await readFile("fixtures/docx/two-signatures.docx"));
  zip.file("word/document.xml",`<w:document xmlns:w="${W}"><w:body><w:p><w:pPr><w:jc w:val="both"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>1. Tên </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>sáng kiến:</w:t></w:r></w:p><w:p><w:r><w:t>${caption}</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr><w:p><w:r><w:t>Trái</w:t></w:r></w:p></w:tc><w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr><w:p><w:r><w:t>Phải</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:sectPr/></w:body></w:document>`);
  return loadDocx(await zip.generateAsync({type:"uint8array"}));
}
function selection(path:number[],text=caption) {return {text,start:{part:"word/document.xml",paragraphPath:path,offset:0},end:{part:"word/document.xml",paragraphPath:path,offset:text.length}};}
describe("visual OpenXML model",()=>{
  it("preserves existing case-sensitive field keys and normalizes only invalid names",()=>{
    expect(configuredName("LegacyFieldName",new Set())).toBe("LegacyFieldName");
    expect(configuredName("Tên sáng kiến",new Set())).toBe("ten_sang_kien");
    expect(configuredName("legacy",new Set(["legacy"]))).toBe("legacy_2");
  });
  it.each([[caption,"Tên sáng kiến"],["3.2. Nội dung:","Nội dung"],["IV. Kết quả::","Kết quả"]])("cleans %s without changing source text",(input,label)=>expect(selectionLabel(input)).toBe(label));
  it("sweeps across formatted runs and inserts after the complete administrative caption",async()=>{
    const doc=await source();const field=candidateFromSelection(doc,selection([0,0]),[]);
    expect(field.field.name).toBe("ten_sang_kien");expect(field.bindings[0]).toMatchObject({from:caption.length,to:caption.length,expectedText:""});
    const output=await loadDocx(await compileDocx(doc,[field]));
    expect(paragraphText(atPath(output.docs.get("word/document.xml")!,[0,0])).text).toBe(caption+"{{ten_sang_kien}}");
    const properties=(d:typeof doc)=>descendants(d.docs.get("word/document.xml")!.documentElement,"rPr").map(p=>new XMLSerializer().serializeToString(p));
    expect(properties(output)).toEqual(properties(doc));
    expect(paragraphText(atPath(doc.docs.get("word/document.xml")!,[0,0])).text).toBe(caption);
    const other=candidateFromSelection(doc,selection([0,1]),[field]);expect(other.field.name).toBe("ten_sang_kien_2");
  });
  it("moves one occurrence into the chosen cell without changing any caption or table properties",async()=>{
    const doc=await source();const field=candidateFromSelection(doc,selection([0,0]),[]);
    const next=moveOccurrence(doc,[field],{fieldId:field.id,bindingIndex:0},{part:"word/document.xml",paragraphPath:[0,2,2,1,1],offset:2});
    const output=await loadDocx(await compileDocx(doc,next));
    const xml=output.docs.get("word/document.xml")!;
    expect(paragraphText(atPath(xml,[0,0])).text).toBe(caption);
    expect(paragraphText(atPath(xml,[0,2,2,1,1])).text).toBe("Ph{{ten_sang_kien}}ải");
    for(const tag of ["pPr","rPr","tblPr","tblGrid","tcPr","sectPr"]) {
      const properties=(document:typeof doc)=>descendants(document.docs.get("word/document.xml")!.documentElement,tag).map(el=>new XMLSerializer().serializeToString(el));
      expect(properties(output),tag).toEqual(properties(doc));
    }
    expect(()=>moveOccurrence(doc,next,{fieldId:field.id,bindingIndex:0},{part:"word/document.xml",paragraphPath:[0,0],offset:999})).toThrow();
    expect(()=>candidateFromSelection(doc,{...selection([0,0]),end:{...selection([0,1]).end}},[])).toThrow();
  });
  it("keeps preview identities out of the original and compiled ZIP",async()=>{
    const doc=await source();const preview=await visualPreviewSource(doc);
    const previewZip=await JSZip.loadAsync(preview.bytes);expect(await previewZip.file("word/document.xml")!.async("string")).toContain("_kltn_view_");
    const field=candidateFromSelection(doc,selection([0,0]),[]);
    const compiled=await JSZip.loadAsync(await (await compileDocx(doc,[field])).arrayBuffer());
    const xml=await compiled.file("word/document.xml")!.async("string");
    expect(Object.keys(compiled.files).sort()).toEqual(Object.keys(doc.zip.files).sort());
    expect(xml).not.toMatch(/_kltn_view_|kltn-variable|data-field|<style|<span|contenteditable|tailwind/i);
    expect(new XMLSerializer().serializeToString(doc.docs.get("word/document.xml")!)).not.toContain("_kltn_view_");
  });
  it("preserves paragraph alignment when moving an image into existing text",async()=>{
    const doc=await source();const field=candidateFromSelection(doc,selection([0,1]),[]);
    field.field={...field.field,type:"signature",signature:{widthPt:90,align:"center"}};
    field.bindings[0].markerKind="signature";
    const moved=moveOccurrence(doc,[field],{fieldId:field.id,bindingIndex:0},{part:"word/document.xml",paragraphPath:[0,0],offset:caption.length});
    expect(moved[0].field.signature).toEqual({widthPt:90,align:undefined});
    const output=await loadDocx(await compileDocx(doc,moved));
    expect(descendants(atPath(output.docs.get("word/document.xml")!,[0,0]),"jc")[0].getAttributeNS(W,"val")).toBe("both");
  });
  it("maps repeated captions by unique identity and rejects mismatched text",async()=>{
    const doc=await source();const container=document.createElement("div");
    container.innerHTML=`<p><span id="second"></span>${caption}</p><p><span id="first"></span>${caption}</p><p><span id="bad"></span>Changed text</p>`;
    const mapped=identifyParagraphs(container,new Map([["first",{part:"word/document.xml",path:[0,0],text:caption}],["second",{part:"word/document.xml",path:[0,1],text:caption}],["bad",{part:"word/document.xml",path:[0,0],text:caption}]]));
    expect(mapped.map(p=>p.path)).toEqual([[0,1],[0,0]]);expect(container.querySelectorAll("[data-mapping-unavailable]")).toHaveLength(1);
    const field=candidateFromSelection(doc,selection([0,0]),[]);decorateParagraphs(mapped,[field],{select:()=>{},remove:()=>{}});
    expect(container.querySelectorAll("[data-field-id]")).toHaveLength(1);
    const text=container.querySelector('[data-xml-key="word/document.xml:0/1"] [data-source-from]')!.firstChild!;
    expect(pointFromDom(mapped,text,2)).toMatchObject({paragraphPath:[0,1],offset:2});
  });
});
