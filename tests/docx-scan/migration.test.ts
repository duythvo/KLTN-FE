import {describe,expect,it} from "vitest";
import {readFile} from "node:fs/promises";
import {scanDocx,compileDocx} from "../../src/lib/docx-scan";
import {migrationCandidates} from "../../src/lib/docx-scan/migrate";
import {documentSlots,candidateAtSlot} from "../../src/lib/docx-scan/review";
import {descendants} from "../../src/lib/docx-scan/xml";

describe("lazy v1 migration",()=>{
 it("preserves exact legacy names and requires placement for ambiguous images",async()=>{
  const scan=await scanDocx(new Uint8Array(await readFile("fixtures/docx/two-signatures.docx")));
  const fields=migrationCandidates(scan,[{name:"chu_ky_nguoi_lap",label:"Người lập",type:"IMAGE"}]);
  const old=fields.find(c=>c.field.name==="chu_ky_nguoi_lap")!;
  expect(old.field.type).toBe("signature");expect(old.bindings).toEqual([]);expect(old.requiresConfirmation).toBe(true);
  await expect(compileDocx(scan.source,fields)).rejects.toThrow();
 });
 it("keeps repeated old field tokens as one field",async()=>{
  const scan=await scanDocx(new Uint8Array(await readFile("fixtures/docx/header-footer-landscape.docx")));
  const fields=migrationCandidates(scan,[{name:"ho_ten",label:"Tên tác giả",type:"TEXT",required:true}]);
  const old=fields.find(c=>c.field.name==="ho_ten")!;expect(old.bindings).toHaveLength(2);expect(old.field.required).toBe(true);
 });
 it("replaces only the existing image explicitly chosen by the user",async()=>{
  const scan=await scanDocx(new Uint8Array(await readFile("fixtures/docx/existing-images.docx")));
  const slots=documentSlots(scan.source).filter(s=>s.drawingPath);expect(slots).toHaveLength(2);
  const selected=candidateAtSlot(scan.source,slots[1],"Chữ ký phải","signature",[]);
  const compiled=await scanDocx(await compileDocx(scan.source,[selected]));
  expect(descendants(compiled.source.docs.get("word/document.xml")!.documentElement,"drawing")).toHaveLength(1);
  expect(descendants(scan.source.docs.get("word/document.xml")!.documentElement,"drawing")).toHaveLength(2);
  expect(compiled.candidates.filter(c=>c.detector==="marker").map(c=>c.field.name)).toEqual(["chu_ky_phai"]);
 });
});
