import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import JSZip from 'jszip';

const caption='1. Tên sáng kiến:';
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const source=await JSZip.loadAsync(await readFile('fixtures/docx/two-signatures.docx'));
source.file('word/document.xml',`<w:document xmlns:w="${W}"><w:body><w:p><w:pPr><w:jc w:val="both"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>1. Tên </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>sáng kiến:</w:t></w:r></w:p><w:p><w:r><w:t>${caption}</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr><w:p><w:r><w:t>Trái</w:t></w:r></w:p></w:tc><w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr><w:p><w:r><w:t>Phải</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:bottom="1440" w:left="1440" w:right="1440"/></w:sectPr></w:body></w:document>`);
const original=await source.generateAsync({type:'nodebuffer'});
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
let browser,page,metadata,compiled;
try {
  await server.listen();const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  const html=await(await fetch(base+'/tests/fixtures/marker-workflow.html')).text();
  let version=0;
  const detail=()=>({id:'visual-test',name:metadata.name,engineVersion:'v2',originalFileName:'visual.docx',status:'DRAFT',fields:[],version:{id:'version-'+version,versionNumber:version,engineVersion:'v2',fieldsV2Json:metadata.fields}});
  server.middlewares.use('/test-api',async(req,res,next)=>{try{
    const url=new URL(req.url,base);
    if(req.method==='POST'){
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const data=await new Request(url,{method:'POST',headers:req.headers,body:Buffer.concat(chunks)}).formData();
      metadata=JSON.parse(await data.get('metadata').text());compiled=Buffer.from(await data.get('compiled').arrayBuffer());
      assert.ok(original.equals(Buffer.from(await data.get('original').arrayBuffer())),'uploaded original bytes must be immutable');version++;
    }
    if(url.pathname.endsWith('/original')||url.pathname.endsWith('/compiled')){res.end(url.pathname.endsWith('/original')?original:compiled);return;}
    res.setHeader('Content-Type','application/json');res.end(JSON.stringify({code:1000,result:url.pathname.endsWith('/marker-versions')&&req.method==='GET'?[]:detail()}));
  }catch(e){next(e);}});server.middlewares.stack.unshift(server.middlewares.stack.pop());
  browser=await chromium.launch({headless:true});page=await browser.newPage({viewport:{width:1600,height:1100}});
  const mouse=await page.context().newCDPSession(page);
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/templates/*/visual-editor',route=>route.fulfill({contentType:'text/html',body:html}));
  await page.goto(base+'/tests/fixtures/marker-workflow.html');
  await page.getByLabel('Tên template',{exact:true}).fill('Visual sweep and drag');
  await page.getByLabel('File Word',{exact:true}).setInputFiles({name:'visual.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:original});
  const frame=page.frameLocator('iframe[title="Bản xem trước Word"]');
  await frame.locator('p[data-xml-key]').first().waitFor();
  const sweep=async index=>{
    const paragraph=frame.locator('p[data-xml-key]').nth(index);
    const coordinates=await paragraph.evaluate((p,length)=>{
      const spans=[...p.querySelectorAll('[data-source-from]')];
      const start=spans.find(s=>Number(s.dataset.sourceFrom)===0),end=spans.find(s=>Number(s.dataset.sourceTo)===length);
      const a=p.ownerDocument.createRange();a.setStart(start.firstChild,0);a.setEnd(start.firstChild,1);
      const b=p.ownerDocument.createRange();b.setStart(end.firstChild,end.textContent.length-1);b.setEnd(end.firstChild,end.textContent.length);
      const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return {start:{x:x.left+.2,y:x.top+x.height/2},end:{x:y.right-.2,y:y.top+y.height/2}};
    },caption.length);
    const frameBox=await page.locator('iframe').boundingBox();
    const x1=frameBox.x+coordinates.start.x,y1=frameBox.y+coordinates.start.y,x2=frameBox.x+coordinates.end.x,y2=frameBox.y+coordinates.end.y;
    await mouse.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:x1,y:y1});
    await mouse.send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,x:x1,y:y1});
    for(let step=1;step<=15;step++)await mouse.send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:x1+(x2-x1)*step/15,y:y1+(y2-y1)*step/15});
    await mouse.send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:x2,y:y2});
  };
  await sweep(0);
  await frame.locator('[data-field="ten_sang_kien"]').waitFor();
  assert.equal(await page.getByLabel('Tên trong form điền',{exact:true}).inputValue(),'Tên sáng kiến');
  assert.equal(await page.locator('input[aria-label^="Tên biến"]').inputValue(),'ten_sang_kien');
  assert.ok(await page.getByLabel('Tên trong form điền',{exact:true}).evaluate(e=>e===document.activeElement));
  assert.ok((await frame.locator('p[data-xml-key]').first().innerText()).startsWith(caption));
  await sweep(1);await frame.locator('[data-field="ten_sang_kien_2"]').waitFor();
  const canvas=await page.getByRole('region',{name:'Canvas Word'}).boundingBox(),sidebar=await page.getByRole('complementary',{name:'Cấu hình biến'}).boundingBox();
  assert.ok(sidebar.x>canvas.x+canvas.width-1,'configuration sidebar must be on the right');
  await page.getByLabel('Thu phóng',{exact:true}).selectOption('125');
  await page.getByLabel('Thu phóng',{exact:true}).selectOption('fit');
  // Actual native drag: move first badge to the second table cell.
  const moving=frame.locator('[data-field="ten_sang_kien"]');
  const target=frame.locator('td').nth(1).locator('p');
  const startBox=await moving.boundingBox(),endBox=await target.boundingBox();
  await mouse.send('Input.setInterceptDrags',{enabled:true});
  const intercepted=new Promise(resolve=>mouse.once('Input.dragIntercepted',resolve));
  const sx=startBox.x+startBox.width/3,sy=startBox.y+startBox.height/2,tx=endBox.x+15,ty=endBox.y+8;
  await mouse.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:sx,y:sy});
  await mouse.send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,x:sx,y:sy});
  await mouse.send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:sx+12,y:sy});
  await mouse.send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:tx,y:ty});
  const {data}=await Promise.race([intercepted,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Native drag did not start')),5000))]);
  await mouse.send('Input.dispatchDragEvent',{type:'dragEnter',x:tx,y:ty,data});
  await mouse.send('Input.dispatchDragEvent',{type:'dragOver',x:tx,y:ty,data});
  assert.equal(await frame.locator('[data-drop-indicator]').evaluate(e=>e.hidden),false);
  await mouse.send('Input.dispatchDragEvent',{type:'drop',x:tx,y:ty,data});
  await mouse.send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:tx,y:ty});
  await mouse.send('Input.setInterceptDrags',{enabled:false});
  await target.locator('[data-field="ten_sang_kien"]').waitFor();
  assert.equal(await frame.locator('p[data-xml-key]').first().locator('[data-field]').count(),0);
  await page.getByLabel(/Tôi đã duyệt/).check();await page.getByRole('button',{name:'Lưu template',exact:true}).click();
  await page.waitForURL('**/templates/visual-test/visual-editor');
  await page.getByRole('heading',{name:/Duyệt biến \(2\)/}).waitFor();
  await page.reload();await frame.locator('td').nth(1).locator('[data-field="ten_sang_kien"]').waitFor();
  const output=await JSZip.loadAsync(compiled);const xml=await output.file('word/document.xml').async('string');
  assert.ok(!/_kltn_view_|kltn-variable|data-field|contenteditable|<style|<span|tailwind/i.test(xml));
  assert.equal(metadata.fields.length,2);
  const texts=await page.evaluate(async bytes=>{
    const {loadDocx,paragraphText}=await import('/src/lib/docx-scan/index.ts');
    const source=await loadDocx(new Uint8Array(bytes));const xml=source.docs.get('word/document.xml');
    return [...xml.getElementsByTagNameNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main','p')].map(p=>paragraphText(p).text);
  },[...compiled]);
  assert.equal(texts[0],caption);assert.ok(texts[1].startsWith(caption));assert.ok(texts[3].includes('{{ten_sang_kien}}'));
  await frame.locator('[data-field="ten_sang_kien_2"]').click();
  await page.getByRole('button',{name:'Xóa biến ten_sang_kien_2',exact:true}).click();
  await page.getByRole('heading',{name:/Duyệt biến \(1\)/}).waitFor();
  await page.getByRole('button',{name:'Chọn biến ten_sang_kien',exact:true}).click();
  await mkdir('artifacts/docx-scan',{recursive:true});await writeFile('artifacts/docx-scan/visual-compiled.docx',compiled);
  await page.screenshot({path:'artifacts/docx-scan/visual-editor.png',fullPage:true});
  await page.goto(base+'/tests/fixtures/marker-workflow.html');
  await page.getByLabel('File Word',{exact:true}).setInputFiles('fixtures/docx/header-footer-landscape.docx');
  await frame.locator('[data-field="ho_ten"]').nth(1).waitFor();
  assert.equal(await frame.locator('[data-field="ho_ten"]').count(),2);
  assert.ok(await frame.locator('p[data-xml-key^="word/header"]').count()>0);
  assert.ok(await frame.locator('p[data-xml-key^="word/footer"]').count()>0);
  assert.deepEqual(errors,[]);
  console.log('PASS native text sweep across bold/italic runs, duplicate slug, sidebar focus, zoom, native badge drag to correct cell, save/reload, original caption/ZIP preservation, clean OpenXML, delete and header/footer mapping.');
}catch(e){console.error(e);if(page){console.error(await page.locator('body').innerText({timeout:3000}).catch(()=>''));await page.screenshot({path:'artifacts/docx-scan/visual-failure.png',fullPage:true,timeout:5000}).catch(()=>{});}throw e;}
finally{await browser?.close();await server.close();}
