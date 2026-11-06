import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import { compileDocx, loadDocx, paragraphText, scanDocx } from "../../src/lib/docx-scan";
import { atPath, descendants, elementPath, W } from "../../src/lib/docx-scan/xml";
import { handwritingRanges, uncoveredHandwriting } from "../../src/lib/docx-scan/handwriting";
import { candidateFromSelection } from "../../src/lib/docx-scan/visual";
import { hydrateSignatureSlots, signatureSlot } from "../../src/lib/docx-scan/signatureSlots";
import { newFieldFormatting } from "../../src/lib/docx-scan/formatting";

async function fixture(){
  const zip=await JSZip.loadAsync(await readFile("fixtures/docx/two-signatures.docx"));
  const cell=(title:string,name:string)=>`<w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr><w:p><w:r><w:t>${title}</w:t></w:r></w:p><w:p><w:r><w:t>(Ký, ghi rõ họ tên)</w:t></w:r></w:p><w:p><w:r><w:t>${name}</w:t></w:r></w:p></w:tc>`;
  zip.file("word/document.xml",`<w:document xmlns:w="${W}"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>1. Nội dung: ............</w:t></w:r></w:p><w:p><w:r><w:t>Chờ... kết quả 1.23</w:t></w:r></w:p><w:p><w:pPr><w:tabs><w:tab w:val="left" w:leader="dot" w:pos="9000"/></w:tabs></w:pPr><w:r><w:tab/></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="600" w:hRule="exact"/></w:trPr>${cell("Xác nhận","Nguyễn Văn A")}${cell("Tác giả","Trần Văn B")}</w:tr></w:tbl><w:sectPr/></w:body></w:document>`);
  return loadDocx(await zip.generateAsync({type:"uint8array"}));
}
describe("digitized handwriting and signature spaces",()=>{
  it("recognizes writing blanks while retaining prose punctuation and decimal numbers",()=>{
    expect(handwritingRanges("Tên: ............")).toHaveLength(1);
    expect(handwritingRanges("Tên: …")).toHaveLength(1);
    expect(handwritingRanges("____")).toHaveLength(1);
    expect(handwritingRanges("Chờ... kết quả 1.23")).toEqual([]);
    expect(uncoveredHandwriting([{from:1,to:8}],[{from:3,to:3},{from:5,to:7}])).toEqual([{from:1,to:3},{from:3,to:5},{from:7,to:8}]);
  });
  it("removes dots/tab writing lines only in digitization mode and keeps labels and properties",async()=>{
    const source=await fixture(),text="1. Nội dung:";
    const field=candidateFromSelection(source,{text,start:{part:"word/document.xml",paragraphPath:[0,0],offset:0},end:{part:"word/document.xml",paragraphPath:[0,0],offset:text.length}},[]);
    const original=new XMLSerializer().serializeToString(source.docs.get("word/document.xml")!);
    const kept=await loadDocx(await compileDocx(source,[field]));expect(paragraphText(atPath(kept.docs.get("word/document.xml")!,[0,0])).text).toContain("............");
    const cleaned=await loadDocx(await compileDocx(source,[field],{cleanHandwriting:true})),doc=cleaned.docs.get("word/document.xml")!;
    expect(paragraphText(atPath(doc,[0,0])).text).toBe(text+"{{noi_dung}} ");
    expect(paragraphText(atPath(doc,[0,1])).text).toBe("Chờ... kết quả 1.23");expect(paragraphText(atPath(doc,[0,2])).text).toBe("");
    expect(new XMLSerializer().serializeToString(source.docs.get("word/document.xml")!)).toBe(original);
    expect(descendants(doc,"p")).toHaveLength(descendants(source.docs.get("word/document.xml")!.documentElement,"p").length);
  });
  it("creates two slots between instruction and name in separate cells, and recovers them after reload",async()=>{
    const source=await fixture(),doc=source.docs.get("word/document.xml")!;
    const captions=descendants(doc.documentElement,"p").filter(p=>paragraphText(p).text==="(Ký, ghi rõ họ tên)");
    const left=signatureSlot(source,{part:"word/document.xml",paragraphPath:elementPath(captions[0]),offset:0},"signature",[]);
    const right=signatureSlot(source,{part:"word/document.xml",paragraphPath:elementPath(captions[1]),offset:0},"file",[left]);
    const compiled=await compileDocx(source,[left,right]);const scan=await scanDocx(compiled);
    const cells=descendants(scan.source.docs.get("word/document.xml")!.documentElement,"tc");
    expect(cells).toHaveLength(2);
    for(const [i,cell]of cells.entries()){
      const paras=descendants(cell,"p");expect(paras).toHaveLength(4);
      expect(paragraphText(paras[1]).text).toBe("(Ký, ghi rõ họ tên)");expect(paragraphText(paras[2]).text).toContain(i===0?"{{sig:":"{{tep_");
      const spacing=descendants(paras[2],"spacing")[0];expect(spacing.getAttributeNS(W,"line")).toBe("1440");expect(spacing.getAttributeNS(W,"lineRule")).toBe("atLeast");
      expect(paragraphText(paras[3]).text).toBe(i===0?"Nguyễn Văn A":"Trần Văn B");expect(descendants(cell,"tcW")[0].getAttributeNS(W,"w")).toBe("4500");
    }
    expect(descendants(scan.source.docs.get("word/document.xml")!.documentElement,"trHeight")[0].getAttributeNS(W,"hRule")).toBe("atLeast");
    const restored=hydrateSignatureSlots(scan.source,scan.candidates.filter(c=>c.detector==="marker").map(c=>({...c,field:[left,right].find(f=>f.field.name===c.field.name)!.field})));
    expect(restored.every(f=>f.bindings[0].slot?.heightPt===72)).toBe(true);
    const savedAgain=await loadDocx(await compileDocx(scan.source,restored));expect(descendants(savedAgain.docs.get("word/document.xml")!.documentElement,"p")).toHaveLength(descendants(doc.documentElement,"p").length+2);
    expect(signatureSlot(source,{part:"word/document.xml",paragraphPath:elementPath(captions[0]),offset:0},"signature",[left],true).bindings[0].slot?.heightPt).toBe(84);
  });
  it("applies formatting defaults to new text fields but never images or legacy objects",()=>{
    const old={name:"legacy",label:"Legacy",type:"text" as const,confidence:1};expect(old).not.toHaveProperty("textStyle");
    expect(newFieldFormatting(old).textStyle).toEqual({fontSizePt:13,lineSpacing:1.15});
    expect(newFieldFormatting({...old,type:"signature"})).not.toHaveProperty("textStyle");
  });
});
