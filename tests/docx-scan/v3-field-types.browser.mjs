import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
const server=await createServer({server:{host:"127.0.0.1",port:0},logLevel:"error"});let browser;
try {
  await server.listen();const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||"msedge"});const page=await browser.newPage();const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/api/form-templates/source-catalog*",route=>route.fulfill({json:{code:1000,result:{templates:[{id:"t1",name:"Báo cáo mô tả",fields:[{name:"description",label:"Mô tả",type:"textarea"}]}],criteria:[{id:"c1",name:"Tính mới"}]}}}));
  await page.goto(base+"/tests/fixtures/v3-variable-cards.html");
  await page.getByRole("button",{name:"Sửa biến ho_ten",exact:true}).click();
  const select=page.getByRole("combobox",{name:"Loại field",exact:true});
  assert.deepEqual(await select.locator("optgroup").allTextContents().then(groups=>groups.map(g=>g.trim()).filter(Boolean)).then(groups=>groups.length),2);
  assert.equal(await select.locator('optgroup[label="Trường cơ bản"]').count(),1);
  assert.equal(await select.locator('optgroup[label="Trường thông minh"]').count(),1);
  assert.equal(await page.getByRole("combobox",{name:/^Nguồn dữ liệu/}).count(),0);
  await select.selectOption("source:innovation");await page.getByRole("combobox",{name:"Thuộc tính sáng kiến",exact:true}).selectOption("authors");
  assert.equal(await select.inputValue(),"source:innovation");
  await select.selectOption("source:reference");await page.getByRole("combobox",{name:"Mẫu nguồn",exact:true}).selectOption("t1");
  await page.getByLabel("Mô tả (description)",{exact:true}).check();assert.equal(await select.inputValue(),"source:reference");
  await select.selectOption("source:score");await page.getByRole("combobox",{name:"Loại điểm",exact:true}).selectOption("criterion");await page.getByRole("combobox",{name:"Tiêu chí cha",exact:true}).selectOption("c1");
  await select.selectOption("file");assert.equal(await page.locator("[data-source-configuration]").count(),0);assert.equal(await select.inputValue(),"file");
  await select.selectOption("source:user");await page.getByRole("combobox",{name:"Thuộc tính người dùng",exact:true}).selectOption("email");
  await select.selectOption("text");assert.equal(await page.locator("[data-source-configuration]").count(),0);
  assert.deepEqual(errors,[]);console.log("GROUPED FIELD TYPE SELECT BROWSER TEST: PASS");
} finally {await browser?.close();await server.close();}
