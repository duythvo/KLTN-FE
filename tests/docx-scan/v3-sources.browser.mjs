import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
const server=await createServer({server:{host:"127.0.0.1",port:0},logLevel:"error"});let browser;
let reversed=false,revision=0,saved;const calls=[];
try{
await server.listen();const base=`http://127.0.0.1:${server.httpServer.address().port}`;
browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||"msedge"});const page=await browser.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.route("**/test-api/**",async route=>{const body=route.request().postDataJSON();const path=new URL(route.request().url()).pathname;
if(path.endsWith("/saved")){saved=body;return route.fulfill({json:{code:1000,result:true}});}
assert.ok(path.endsWith("/resolve"));calls.push(body);const ids=Array.from({length:10},(_,n)=>`i${n}`);if(reversed)ids.reverse();
const prior=new Map((body.context.rowBindings?.ideas??[]).map((id,n)=>[id,body.values.ideas[n].note]));
const ideas=ids.map(id=>{const n=Number(id.slice(1));return {name:`Idea ${n} v${revision}`,authors:`Author ${n}\nCo ${n} A\nCo ${n} B`,score:80+n,note:prior.get(id)??""};});
await route.fulfill({json:{code:1000,result:{values:{ideas},context:{roundId:"r1",rowBindings:{ideas:ids}},warnings:[],lockedPaths:["ideas.$rows"]}}});});
await page.goto(base+"/tests/fixtures/v3-sources.html");await page.getByLabel("Tên sáng kiến dòng 10",{exact:true}).waitFor();
assert.equal(await page.locator("tbody tr").count(),10);assert.equal(await page.getByLabel("Tác giả dòng 1",{exact:true}).inputValue(),"Author 0\nCo 0 A\nCo 0 B");
assert.equal(await page.getByLabel("Tên sáng kiến dòng 1",{exact:true}).isDisabled(),true);assert.equal(await page.getByLabel("Điểm dòng 1",{exact:true}).isDisabled(),true);
await page.getByLabel("Ghi chú dòng 1",{exact:true}).fill("Keep idea 0 note");reversed=true;revision=1;await page.getByRole("button",{name:"Cập nhật dữ liệu",exact:true}).click();
await page.getByLabel("Tên sáng kiến dòng 10",{exact:true}).filter({visible:true}).waitFor();await page.waitForFunction(()=>document.getElementById("field-ideas.9.name")?.value==="Idea 0 v1");
assert.equal(await page.getByLabel("Ghi chú dòng 10",{exact:true}).inputValue(),"Keep idea 0 note");assert.equal(await page.getByRole("button",{name:/Thêm dòng|Xóa dòng|Điền dữ liệu mẫu/}).filter({visible:true}).count(),0);
await page.getByRole("button",{name:"Tạo & tải Word",exact:true}).click();await page.waitForTimeout(300);assert.equal(saved.values.ideas.length,10);assert.equal(saved.context.rowBindings.ideas[9],"i0");assert.equal(saved.values.ideas[9].note,"Keep idea 0 note");assert.ok(calls.length>=3);assert.deepEqual(errors,[]);
console.log("DYNAMIC SOURCES BROWSER TEST: PASS (10 rows, locked sources, notes by innovationId, fresh submit)");
}finally{await browser?.close();await server.close();}
