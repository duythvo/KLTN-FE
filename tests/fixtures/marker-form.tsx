import React from "react";
import {createRoot} from "react-dom/client";
import {MarkerTemplateForm} from "../../src/features/formTemplates/components/MarkerTemplateForm";
import type {FieldSchema} from "../../src/services/formTemplate.types";
import "../../src/index.css";
const fields:FieldSchema[]=[
 {name:"name",label:"Họ tên",type:"text",required:true,confidence:1},
 {name:"note",label:"Nội dung",type:"textarea",confidence:1},
 {name:"date",label:"Ngày sinh",type:"date",required:true,confidence:1},
 {name:"count",label:"Số lượng",type:"number",required:true,confidence:1},
 {name:"money",label:"Kinh phí",type:"currency",confidence:1},
 {name:"phone",label:"Điện thoại",type:"tel",confidence:1},
 {name:"email",label:"Email",type:"email",confidence:1},
 {name:"id",label:"CCCD",type:"idNumber",required:true,confidence:1},
 {name:"select",label:"Đơn vị",type:"select",options:["Khoa A","Khoa B"],required:true,confidence:1},
 {name:"radio",label:"Lựa chọn",type:"radio",options:["Có","Không"],required:true,confidence:1},
 {name:"agree",label:"Đồng ý",type:"checkbox",required:true,confidence:1},
 {name:"signature",label:"Chữ ký",type:"signature",required:true,confidence:1},
 {name:"rows",label:"Thành viên",type:"table",columns:[{name:"fullName",label:"Tên",type:"text",required:true,confidence:1},{name:"email",label:"Email",type:"email",required:true,confidence:1}],required:true,confidence:1},
];
createRoot(document.getElementById("root")!).render(<main className="mx-auto max-w-4xl p-6"><MarkerTemplateForm fields={fields} onSubmit={async values=>{localStorage.setItem("marker-form-submitted",JSON.stringify(values));}}/></main>);
