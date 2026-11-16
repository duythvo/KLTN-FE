import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "vite";
import {tmpdir} from "node:os";
import {join} from "node:path";
const server=await createServer({server:{host:"127.0.0.1",port:0},logLevel:"error"});let browser,spec;
try{
 await server.listen();const base=`http://127.0.0.1:${server.httpServer.address().port}`;
 browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||"msedge"});const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/test-api/api/form-templates/v3/tables/0/apply",async route=>{const request=route.request();const form=await new Request(base,{method:"POST",headers:request.headers(),body:request.postDataBuffer()}).formData();spec=JSON.parse(await form.get("spec").text());await route.fulfill({contentType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",body:"fixture"});});
 await page.goto(base+"/tests/fixtures/v3-table-scan.html");const preview=page.getByRole("table",{name:"Xem trước bảng 1",exact:true});await preview.waitFor();
 const count=page.getByLabel("Số dòng cụm mẫu bảng 1",{exact:true}),start=page.getByLabel("Hàng bắt đầu cụm bảng 1",{exact:true});
 const apply=page.getByRole("button",{name:"Tạo biến cho bảng này",exact:true});
 assert.equal(await count.inputValue(),"5");assert.equal(await start.inputValue(),"3");assert.equal(await preview.locator('td[rowspan="5"]').count(),7);
 assert.equal(await page.getByLabel("Cách điền ô hàng 3 cột 8",{exact:true}).inputValue(),"static");assert.equal(await page.getByLabel("Cách điền ô hàng 3 cột 6",{exact:true}).inputValue(),"static");
 assert.equal(await page.getByLabel("Cách điền ô hàng 6 cột 9",{exact:true}).inputValue(),"variable");assert.equal(await page.getByLabel("Cách điền ô hàng 7 cột 9",{exact:true}).inputValue(),"static");
 await page.getByLabel("Mã biến ô hàng 3 cột 2",{exact:true}).fill("tac_gia");await count.fill("4");await page.getByRole("alert").filter({hasText:/ô gộp/}).waitFor();assert.equal(await apply.isDisabled(),true);
 await count.fill("5");assert.equal(await page.getByLabel("Mã biến ô hàng 3 cột 2",{exact:true}).inputValue(),"tac_gia");
 await start.fill("4");assert.equal(await apply.isDisabled(),true);await start.fill("3");
 const note=page.getByLabel("Cách điền ô hàng 3 cột 7",{exact:true});await note.selectOption("static");await note.selectOption("variable");
 await page.getByLabel("Mã biến ô hàng 3 cột 7",{exact:true}).fill("ghi_chu");
 await page.screenshot({path:join(tmpdir(),"kltn-table-scan-preview.png"),fullPage:true});
 await apply.click();await page.getByRole("status").filter({hasText:"Đã áp dụng"}).waitFor();
 assert.equal(spec.templateRow,2);assert.equal(spec.templateRowCount,5);assert.equal(spec.columns.filter(c=>c.gridStart===8).length,4);assert.equal(spec.columns.some(c=>c.gridStart===7||c.gridStart===5),false);assert.equal(spec.columns.find(c=>c.key==="ghi_chu").rowOffset,0);
 await page.goto(base+"/tests/fixtures/v3-table-scan.html?headerOnly=1");await page.getByLabel("Mã biến ô hàng 3 cột 2",{exact:true}).fill("header_author");
 await page.getByRole("button",{name:"Tạo biến cho bảng này",exact:true}).click();await page.getByRole("status").filter({hasText:"Đã áp dụng"}).waitFor();assert.equal(spec.templateRowCount,1);assert.equal(spec.columns.find(c=>c.gridStart===1).key,"header_author");
 assert.deepEqual(errors,[]);console.log("MULTIROW TABLE SCAN BROWSER TEST: PASS");
}finally{await browser?.close();await server.close();}
