import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { readFile, mkdir } from 'node:fs/promises';

const server = await createServer({server:{host:'127.0.0.1',port:0},optimizeDeps:{include:['jszip','docx-preview']},logLevel:'error'});
let browser;
try {
  await server.listen(); const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  const html=await (await fetch(base+'/tests/fixtures/marker-workflow.html')).text();
  browser=await chromium.launch({headless:true}); const page=await browser.newPage({viewport:{width:1600,height:1000}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let metadata,original,compiled,version=0;
  const detail=()=>({id:'marker-test',name:metadata.name,engineVersion:'v2',status:'DRAFT',originalFileName:'source.docx',fields:[],version:{id:'v'+version,engineVersion:'v2',versionNumber:version,schemaVersion:1,fieldsV2Json:metadata.fields}});
  await page.route('**/templates/*/visual-editor',route=>route.fulfill({contentType:'text/html',body:html}));
  server.middlewares.use('/test-api',async(req,res,next)=>{try{
    const url=new URL(req.url,base);
    if(req.method==='POST'){
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const form=await new Request(url,{method:'POST',headers:req.headers,body:Buffer.concat(chunks)}).formData();
      metadata=JSON.parse(await form.get('metadata').text());original=Buffer.from(await form.get('original').arrayBuffer());compiled=Buffer.from(await form.get('compiled').arrayBuffer());version++;
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify({code:1000,result:detail()}));return;
    }
    if(url.pathname.endsWith('/original')||url.pathname.endsWith('/compiled')){res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.end(url.pathname.endsWith('/original')?original:compiled);return;}
    res.setHeader('Content-Type','application/json');res.end(JSON.stringify({code:1000,result:detail()}));
  }catch(error){next(error);}});
  // Test API must precede Vite's HTML fallback/static-file middleware.
  server.middlewares.stack.unshift(server.middlewares.stack.pop());
  await page.goto(base+'/tests/fixtures/marker-workflow.html');
  await page.getByLabel('Tên template',{exact:true}).fill('Hai chữ ký');
  await page.getByLabel('File Word',{exact:true}).setInputFiles('fixtures/docx/source/mau02.docx');
  await page.getByRole('heading',{name:/Duyệt biến \(2\)/}).waitFor();
  const frame=page.frameLocator('iframe[title="Bản xem trước Word"]');
  await frame.locator('[data-field]').first().waitFor();
  assert.equal(await frame.locator('[data-field]').count(),2);
  const style=await frame.locator('table').first().evaluate(e=>({layout:getComputedStyle(e).tableLayout,width:e.getBoundingClientRect().width}));
  assert.ok(style.width>0);
  await page.getByLabel(/Tôi đã duyệt/).check();await page.getByRole('button',{name:'Lưu template',exact:true}).click();
  try { await page.waitForURL('**/templates/marker-test/visual-editor',{timeout:10000}); }
  catch(error){console.error('Review UI alerts:',await page.getByRole('alert').allTextContents());throw error;}
  await page.getByRole('heading',{name:'Cấu hình template',exact:true}).waitFor();
  assert.ok(original.equals(await readFile('fixtures/docx/source/mau02.docx')),'original upload bytes must be unchanged');
  assert.equal(metadata.fields.filter(f=>f.type==='signature').length,2);
  await page.reload();await page.getByRole('heading',{name:/Duyệt biến \(2\)/}).waitFor();
  assert.equal(await page.getByRole('list',{name:'Danh sách biến',exact:true}).locator('li').count(),2);
  await mkdir('artifacts/docx-scan',{recursive:true});await page.screenshot({path:'artifacts/docx-scan/review.png',fullPage:true});
  assert.deepEqual(errors,[]);console.log('PASS review: real Word upload, isolated preview, save, immutable original and reload.');
}finally{await browser?.close();await server.close();}
