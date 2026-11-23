import { describe,expect,it } from "vitest";
import { cellColumn,resizeTableEdit,tableEditError,tableRangeError,type TableEdit } from "@/features/templateEditorV3/tableScan";
import type { V3TableAnalysis,V3TableCell } from "@/features/templateEditorV3/api";
const cell=(row:number,gridStart:number,extra:Partial<V3TableCell>={}):V3TableCell=>({row,gridStart,gridSpan:1,rowSpan:1,continuation:false,originRow:null,text:"",label:"Name",key:"name",variableKey:null,suggested:true,nested:false,...extra});
const table:V3TableAnalysis={index:0,tableKey:"ideas",dataTable:true,borderSource:"table",rowCount:4,gridColumns:3,headerRows:1,templateRow:1,templateRowCount:2,scanned:false,warnings:[],columns:[],cells:[
cell(1,0,{rowSpan:2}),cell(1,1,{text:"Novelty",suggested:false}),cell(1,2,{key:"novelty"}),cell(2,0,{continuation:true,originRow:1}),cell(2,1,{text:"Total",suggested:false}),cell(2,2,{key:"total"}),cell(3,0,{key:"next_name"}),cell(3,1,{key:"next_other"}),cell(3,2,{key:"next_score"})]};
const edit:TableEdit={key:"ideas",templateRow:1,templateRowCount:2,columns:[{gridStart:0,rowOffset:0,key:"authors",label:"Authors"},{gridStart:2,rowOffset:1,key:"total",label:"Total"}]};
describe("table scan group selection",()=>{
 it("keeps merged origins valid and rejects partial groups, nested cells and empty selection",()=>{
 expect(tableEditError(table,edit)).toBeUndefined();
 expect(tableRangeError(table,{...edit,templateRowCount:1})).toMatch(/ô gộp/);
 expect(tableRangeError(table,{...edit,templateRow:2,templateRowCount:1})).toMatch(/ô gộp/);
 expect(tableRangeError({...table,cells:[cell(1,0,{nested:true})]},edit)).toMatch(/bảng lồng/);
 expect(tableEditError(table,{...edit,columns:[]})).toMatch(/ít nhất/);
 expect(tableEditError(table,{...edit,columns:[{gridStart:0,rowOffset:1,key:"bad",label:"Bad"}]})).toMatch(/ô đầu/);
 expect(tableRangeError(table,{...edit,templateRowCount:101})).toMatch(/100/);
 });
 it("keeps renamed variables on the same absolute cells when expanding and shrinking ranges",()=>{
 const bigger=resizeTableEdit(table,edit,1,3);expect(bigger.columns[0].key).toBe("authors");expect(bigger.columns.find(c=>c.key==="next_score")?.rowOffset).toBe(2);
 const moved=resizeTableEdit(table,edit,0,3);expect(moved.columns.find(c=>c.key==="authors")?.rowOffset).toBe(1);
 expect(resizeTableEdit(table,edit,3,1).columns.some(c=>c.key==="authors")).toBe(false);
 });
 it("restores picks after passing through an intermediate range while typing",()=>{
 const away=resizeTableEdit(table,edit,3,1);expect(away.columns.some(c=>c.key==="authors")).toBe(false);
 const back=resizeTableEdit(table,away,1,2);
 expect(back.columns.find(c=>c.key==="authors")).toMatchObject({gridStart:0,rowOffset:0});
 expect(back.columns.find(c=>c.key==="total")).toMatchObject({gridStart:2,rowOffset:1});
 expect(back.columns.filter(c=>c.key.startsWith("next_"))).toHaveLength(0);
 });
 it("rejects duplicate keys, duplicate targets and changing an existing group partially",()=>{
 expect(tableEditError(table,{...edit,columns:[...edit.columns,{...edit.columns[0],key:"other"}]})).toMatch(/Một ô/);
 expect(tableEditError(table,{...edit,columns:[edit.columns[0],{...edit.columns[1],key:"authors"}]})).toMatch(/trùng/);
 expect(tableRangeError({...table,scanned:true},{...edit,templateRow:0,templateRowCount:1})).toMatch(/toàn bộ/);
 expect(cellColumn(cell(1,0),1,[{key:"name",gridStart:1,label:"Name"}]).key).toBe("name_2");
 });
});
