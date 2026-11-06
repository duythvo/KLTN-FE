import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import JSZip from 'jszip';

const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const longKey='ten_bien_rat_dai_'.repeat(12),templateName='Biểu mẫu chữ ký '.repeat(12);
const zip=await JSZip.loadAsync(await readFile('fixtures/docx/two-signatures.docx'));
const cell=(title,name)=>`<w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr><w:p><w:r><w:t>${title}</w:t></w:r></w:p><w:p><w:r><w:t>(Ký, ghi rõ họ tên)</w:t></w:r></w:p><w:p><w:r><w:t>${name}</w:t></w:r></w:p></w:tc>`;
zip.file('word/document.xml',`<w:document xmlns:w="${W}"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>1. Nội dung: ............</w:t></w:r></w:p><w:p><w:r><w:t>{{${longKey}}}</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="600" w:hRule="exact"/></w:trPr>${cell('Xác nhận','Nguyễn Văn A')}${cell('Tác giả','Trần Văn B')}</w:tr></w:tbl><w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:bottom="1440" w:left="1440" w:right="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`);
const original=await zip.generateAsync({type:'nodebuffer'});
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
let browser,page,metadata,compiled,deletes=0,version=0;
try{
  await server.listen();const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  const html=await(await fetch(base+'/tests/fixtures/marker-workflow.html')).text();
  const detail=()=>({id:'slots-test',name:metadata.name,engineVersion:'v2',originalFileName:'slots.docx',status:'DRAFT',fields:[],version:{id:'v'+version,versionNumber:version,engineVersion:'v2',fieldsV2Json:metadata.fields}});
  server.middlewares.use('/test-api',async(req,res,next)=>{try{
    const url=new URL(req.url,base);res.setHeader('Content-Type','application/json');
    if(req.method==='DELETE'){deletes++;res.statusCode=deletes===1?500:200;res.end(JSON.stringify({code:1000,result:null}));return;}
    if(req.method==='POST'){
      const chunks=[];for await(const c of req)chunks.push(c);const form=await new Request(url,{method:'POST',headers:req.headers,body:Buffer.concat(chunks)}).formData();
      assert.ok(original.equals(Buffer.from(await form.get('original').arrayBuffer())));metadata=JSON.parse(await form.get('metadata').text());compiled=Buffer.from(await form.get('compiled').arrayBuffer());version++;
    }
    if(url.pathname.endsWith('/original')||url.pathname.endsWith('/compiled')){res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.end(url.pathname.endsWith('/original')?original:compiled);return;}
    res.end(JSON.stringify({code:1000,result:url.pathname.endsWith('/marker-versions')&&req.method==='GET'?[]:detail()}));
  }catch(e){next(e);}});server.middlewares.stack.unshift(server.middlewares.stack.pop());
  browser=await chromium.launch({headless:true});page=await browser.newPage({viewport:{width:1600,height:1100}});page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/templates/*/visual-editor',route=>route.fulfill({contentType:'text/html',body:html}));
  await page.goto(base+'/tests/fixtures/marker-workflow.html');
  await page.getByLabel('Tên template',{exact:true}).fill(templateName);
  await page.getByLabel('File Word',{exact:true}).setInputFiles({name:'slots.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:original});
  const frame=page.frameLocator('iframe[title="Bản xem trước Word"]');
  await frame.locator('[data-field="noi_dung"]').waitFor();
  assert.ok(!(await frame.locator('p[data-xml-key]').first().innerText()).includes('............'));
  const longBadge=frame.locator(`[data-field="${longKey}"]`);
  assert.ok((await longBadge.getAttribute('title')).includes(longKey));
  assert.ok(await longBadge.locator('.kltn-variable-label').evaluate(e=>e.scrollWidth>e.clientWidth));
  await page.getByRole('button',{name:'Chọn biến '+longKey,exact:true}).click();
  await page.getByLabel('Kiểu dữ liệu',{exact:true}).selectOption('date');
  await longBadge.waitFor();assert.equal(await longBadge.getAttribute('data-kind'),'date');
  const instruction=index=>frame.locator('td').nth(index).locator('p[data-xml-key]').filter({hasText:'(Ký, ghi rõ họ tên)'}).first();
  await page.getByRole('button',{name:'Thêm vị trí chữ ký',exact:true}).click();await instruction(0).click();
  await frame.locator('td').first().locator('[data-signature-slot]').waitFor();
  await page.getByLabel('Chiều cao khoảng trống (pt)',{exact:true}).fill('96');
  const rightOld=await frame.locator('td').nth(1).locator('[data-field]').first().getAttribute('data-field');
  await page.getByRole('button',{name:'Xóa biến '+rightOld,exact:true}).click();
  await page.getByRole('button',{name:'Thêm vị trí tệp',exact:true}).click();await instruction(1).click();
  await frame.locator('td').nth(1).locator('[data-kind="file"]').waitFor();
  await instruction(1).click();await instruction(1).press('Space');
  assert.equal(await page.getByLabel('Chiều cao khoảng trống (pt)',{exact:true}).inputValue(),'84');
  for(const index of [0,1]){
    const paragraphs=frame.locator('td').nth(index).locator('p');assert.equal(await paragraphs.count(),4);
    assert.ok((await paragraphs.nth(1).innerText()).includes('(Ký, ghi rõ họ tên)'));
    assert.ok(await paragraphs.nth(2).getAttribute('data-signature-slot'));
    assert.equal(await paragraphs.nth(3).innerText(),index===0?'Nguyễn Văn A':'Trần Văn B');
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.setViewportSize({width:390,height:900});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.setViewportSize({width:1600,height:1100});
  await page.getByLabel(/Tôi đã duyệt/).check();await page.getByRole('button',{name:'Lưu template',exact:true}).click();
  await page.waitForURL('**/templates/slots-test/visual-editor');await page.reload();
  await frame.locator('td').first().locator('[data-signature-slot]').waitFor();
  assert.equal(await frame.locator('td').first().locator('p').count(),4);
  const signature=metadata.fields.find(f=>f.type==='signature'),file=metadata.fields.find(f=>f.type==='file');
  assert.ok(signature&&file);assert.equal(file.textStyle.fontSizePt,13);
  await frame.locator(`[data-field="${signature.name}"]`).click();
  assert.equal(await page.getByLabel('Chiều cao khoảng trống (pt)',{exact:true}).inputValue(),'96');
  const xml=await(await JSZip.loadAsync(compiled)).file('word/document.xml').async('string');
  assert.ok(!/\. {4,}|\.{4,}|_kltn_view_|kltn-variable|<style|<span|data-field/.test(xml));
  assert.ok(xml.includes('Nguyễn Văn A')&&xml.includes('Trần Văn B'));
  await mkdir('artifacts/docx-scan',{recursive:true});await writeFile('artifacts/docx-scan/digitized-slots.docx',compiled);await writeFile('artifacts/docx-scan/digitized-slots.fields.json',JSON.stringify(metadata.fields));
  await page.screenshot({path:'artifacts/docx-scan/digitized-slots.png',fullPage:true});
  await page.getByRole('button',{name:'Xóa template',exact:true}).click();await page.getByRole('button',{name:'Hủy',exact:true}).click();assert.equal(deletes,0);
  await page.getByRole('button',{name:'Xóa template',exact:true}).click();await page.getByRole('button',{name:'Xác nhận xóa',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'Không xóa được template'}).waitFor();assert.equal(deletes,1);
  await page.getByRole('button',{name:'Xác nhận xóa',exact:true}).click();await page.waitForURL('**/innovation-rounds?tab=templates');assert.equal(deletes,2);
  assert.deepEqual(errors,[]);console.log('PASS writing dots cleanup, long-name wrapping/truncation, date/file/signature colors, two independent signature/file spaces, Space shortcut, resize, reload, immutable source, clean XML and confirmed delete/cancel/retry.');
}catch(e){console.error(e);if(page){console.error(await page.locator('body').innerText({timeout:3000}).catch(()=>''));await page.screenshot({path:'artifacts/docx-scan/digitization-failure.png',fullPage:true,timeout:5000}).catch(()=>{});}throw e;}
finally{await browser?.close();await server.close();}
