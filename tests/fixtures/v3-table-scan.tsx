import {useState} from "react";
import {createRoot} from "react-dom/client";
import {TablePanel} from "../../src/features/templateEditorV3/VariablePanel";
import {v3TemplateApi,type V3TableAnalysis,type V3TableCell} from "../../src/features/templateEditorV3/api";
import type {TableEdits} from "../../src/features/templateEditorV3/tableScan";
import {apiClient} from "../../src/lib/axios";
import "../../src/index.css";
apiClient.defaults.baseURL=location.origin+"/test-api";
const cells:V3TableCell[]=[];
const add=(row:number,gridStart:number,extra:Partial<V3TableCell>={})=>cells.push({row,gridStart,gridSpan:1,rowSpan:1,continuation:false,originRow:null,text:"",label:"",key:`o_${row}_${gridStart}`,variableKey:null,suggested:false,nested:false,...extra});
const labels=["TT","Tác giả","Tên sáng kiến","Hiệu quả","Nhân rộng","Căn cứ","Ghi chú","Hạng mục","Điểm"];
for(let col=0;col<9;col++)add(0,col,{text:labels[col],rowSpan:2});
for(let col=0;col<9;col++)add(1,col,{continuation:true,originRow:0});
for(let row=2;row<7;row++)for(let col=0;col<9;col++){
 const merged=col<7;const label=col===8?["Tính mới","Tính khả thi","Tính hiệu quả","Tổng điểm",""][row-2]:labels[col];
 const suggested=merged?row===2&&col!==5:col===8&&row<6;
 add(row,col,{continuation:merged&&row>2,originRow:merged&&row>2?2:null,rowSpan:merged&&row===2?5:1,
  text:col===7?["Tính mới","Tính khả thi","Tính hiệu quả","Tổng điểm",""][row-2]:row===2&&col===5?"Căn cứ cố định":"",
  label,key:col===8?`diem_${row-2}`:`cot_${col}`,suggested});
}
const table:V3TableAnalysis={index:0,tableKey:"ideas",dataTable:true,borderSource:"table",rowCount:7,gridColumns:9,headerRows:2,templateRow:2,templateRowCount:5,columns:cells.filter(c=>c.suggested).map(c=>({gridStart:c.gridStart,gridSpan:c.gridSpan,key:c.key,label:c.label,rowOffset:c.row-2})),cells,scanned:false,warnings:[]};
const shown=new URLSearchParams(location.search).has("headerOnly")?{...table,rowCount:2,templateRow:null,templateRowCount:1,cells:cells.filter(c=>c.row<2),columns:labels.map((label,gridStart)=>({label,gridStart,gridSpan:1,key:`cot_${gridStart}`,rowOffset:0}))}:table;
function App(){const [edits,setEdits]=useState<TableEdits>({0:{key:"ideas",templateRow:shown.templateRow??shown.headerRows,templateRowCount:shown.templateRowCount,columns:shown.columns}});const [done,setDone]=useState(false);
return <main className="mx-auto max-w-5xl p-5"><TablePanel tables={[shown]} edits={edits} busy={false} onEdit={setEdits} onClose={()=>{}} onApply={indexes=>{void Promise.all(indexes.map(index=>{const edit=edits[index];return v3TemplateApi.applyTable(new Blob(["fixture"]),index,edit.key,edit.columns,edit.templateRowCount,edit.templateRow);})).then(()=>setDone(true));}}/>{done&&<p role="status">Đã áp dụng</p>}</main>;}
createRoot(document.getElementById("root")!).render(<App/>);
