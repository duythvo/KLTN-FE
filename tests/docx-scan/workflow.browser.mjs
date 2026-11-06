import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import JSZip from 'jszip';

const api = process.env.MARKER_API_ORIGIN;
assert.ok(api, 'Run from MarkerWorkflowBrowserTest with -Dmarker.browser=true');
const server = await createServer({ server: { host: '127.0.0.1', port: 0,
  proxy: { '/test-api': { target: api, rewrite: path => path.replace(/^\/test-api/, '') } } }, logLevel: 'error' });
let browser;
let page;
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const html = await (await fetch(base + '/tests/fixtures/marker-workflow.html')).text();
  browser = await chromium.launch({ headless: true });
  page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error('Browser error:', e.message); });
  page.on('response', async response => { if (response.status() >= 400 && response.url().includes('/test-api/')) console.error(response.status(), response.url(), await response.text()); });
  await page.route('**/templates/*/visual-editor', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.route('**/templates/*/test-form**', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto(base + '/tests/fixtures/marker-workflow.html');
  await page.getByLabel('Tên template', { exact: true }).fill('Kiểm thử Word hai chữ ký');
  await page.getByLabel('File Word', { exact: true }).setInputFiles('fixtures/docx/source/mau02.docx');
  await page.getByRole('heading', { name: /Duyệt biến \(2\)/ }).waitFor();
  const frame = page.frameLocator('iframe[title="Bản xem trước Word"]');
  await frame.locator('[data-field]').first().waitFor();
  assert.equal(await frame.locator('[data-field]').count(), 2);
  // Select a real administrative caption. It stays intact; only an insertion binding is added.
  await frame.locator('p[data-xml-key]').filter({hasText:'Tên sáng kiến:'}).first().evaluate(p=>{
    const range=p.ownerDocument.createRange();range.selectNodeContents(p);
    const text=p.ownerDocument.createTreeWalker(p,4);let node;
    while((node=text.nextNode())){const colon=node.textContent.indexOf(':');if(colon>=0){range.setEnd(node,colon+1);break;}}
    const selection=p.ownerDocument.getSelection();selection.removeAllRanges();selection.addRange(range);
    p.dispatchEvent(new p.ownerDocument.defaultView.MouseEvent('mouseup',{bubbles:true,button:0}));
  });
  await frame.locator('[data-field="ten_sang_kien"]').waitFor();
  await page.getByLabel(/Tôi đã duyệt/).check();
  await page.getByRole('button', { name: 'Lưu template', exact: true }).click();
  await page.waitForURL('**/templates/*/visual-editor');
  const id = new URL(page.url()).pathname.split('/')[2];
  const detail = async () => (await (await fetch(`${api}/api/form-templates/${id}`)).json()).result;
  const first = await detail();
  const original = await readFile('fixtures/docx/source/mau02.docx');
  const stored = Buffer.from(await (await fetch(`${api}/api/form-templates/${id}/marker-versions/${first.version.id}/original`)).arrayBuffer());
  assert.ok(stored.equals(original), 'Original DOCX must remain byte-identical after real multipart upload');
  await page.reload();
  await page.getByRole('heading', { name: /Duyệt biến \(3\)/ }).waitFor();
  assert.equal(await page.getByRole('list',{name:'Danh sách biến',exact:true}).locator('li').count(), 3);
  // Save a second version and prove the first compiled file stays unchanged.
  const compiledUrl = `${api}/api/form-templates/${id}/marker-versions/${first.version.id}/compiled`;
  const compiledBefore = Buffer.from(await (await fetch(compiledUrl)).arrayBuffer());
  await page.getByLabel('Tên template', { exact: true }).fill('Kiểm thử Word đã lưu lại');
  await page.getByLabel(/Tôi đã duyệt/).check();
  const saved = page.waitForResponse(r => r.url().endsWith('/marker-versions') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Lưu & điền thử', exact: true }).click();
  assert.equal((await saved).status(), 200);
  const second = await detail();
  assert.equal(second.version.versionNumber, 2);
  assert.ok(compiledBefore.equals(Buffer.from(await (await fetch(compiledUrl)).arrayBuffer())));
  await page.waitForURL('**/test-form');
  await page.locator('input[type="file"]').nth(1).waitFor();
  await page.getByLabel('Tên sáng kiến',{exact:true}).fill('Nghiên cứu từ thao tác quét chữ');
  const imageZip = await JSZip.loadAsync(await readFile('fixtures/docx/existing-images.docx'));
  const imageName = Object.keys(imageZip.files).find(name => name.startsWith('word/media/') && name.endsWith('.png'));
  const image = await imageZip.file(imageName).async('nodebuffer');
  assert.equal(await page.locator('input[type="file"]').count(), 2);
  for (const input of await page.locator('input[type="file"]').all()) await input.setInputFiles({ name: 'signature.png', mimeType: 'image/png', buffer: image });
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tạo & tải Word', exact: true }).click();
  const download = await downloaded;
  assert.ok(download.suggestedFilename().endsWith('.docx'));
  await mkdir('artifacts/docx-scan', { recursive: true });
  await download.saveAs('artifacts/docx-scan/browser-output.docx');
  const output = await JSZip.loadAsync(await readFile('artifacts/docx-scan/browser-output.docx'));
  const xml = await output.file('word/document.xml').async('string');
  assert.ok(!xml.includes('{{'), 'Output must contain no unresolved markers');
  assert.ok(xml.includes('Nghiên cứu từ thao tác quét chữ'));
  assert.equal((xml.match(/<wp:inline\b/g) || []).length, 2);
  await page.screenshot({ path: 'artifacts/docx-scan/workflow.png', fullPage: true });
  await page.evaluate(() => localStorage.clear());
  await page.getByRole('button', { name: 'Mở lại dữ liệu đã lưu', exact: true }).click();
  await page.waitForURL('**/test-form?documentId=*');
  await page.getByRole('img', { name: 'Ảnh đã chọn', exact: true }).nth(1).waitFor();
  await page.reload();
  await page.getByRole('img', { name: 'Ảnh đã chọn', exact: true }).nth(1).waitFor();
  assert.equal(await page.getByRole('img', { name: 'Ảnh đã chọn', exact: true }).count(), 2, 'Saved inputs must reload from the server after clearing browser storage');
  const legacyId = process.env.MARKER_LEGACY_ID;
  assert.ok(legacyId);
  await page.route('**/templates/*/upgrade', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto(`${base}/templates/${legacyId}/upgrade`);
  const placement = page.getByRole('button', { name: 'Chọn vị trí cho biến cũ', exact: true });
  await placement.first().waitFor();
  assert.equal(await placement.count(), 2, 'Image fields without cell indices must require placement');
  const slotSelect = page.locator('#marker-slot-picker select').first();
  for (let index = 0; index < 2; index++) {
    await placement.first().click();
    const slots = await slotSelect.locator('option').evaluateAll(options => options.filter(o => o.textContent.includes('Ảnh hiện có')).map(o => o.value));
    assert.equal(slots.length, 2);
    await slotSelect.selectOption(slots[index]);
    await page.getByRole('button', { name: 'Xác nhận vị trí', exact: true }).click();
  }
  assert.equal(await placement.count(), 0);
  await page.getByLabel(/Tôi đã duyệt/).check();
  await page.getByRole('button', { name: 'Lưu template', exact: true }).click();
  await page.waitForURL(`**/templates/${legacyId}/visual-editor`);
  const migrated = (await (await fetch(`${api}/api/form-templates/${legacyId}`)).json()).result;
  assert.equal(migrated.engineVersion, 'v2');
  assert.deepEqual(migrated.version.fieldsV2Json.map(f => f.name).sort(), ['chu_ky_phai', 'chu_ky_trai']);
  const history = (await (await fetch(`${api}/api/form-templates/${legacyId}/marker-versions`)).json()).result;
  assert.equal(history.length, 2);
  assert.ok(history.find(v => v.engineVersion === 'v1').archived);
  const upgradedZip = await JSZip.loadAsync(await (await fetch(`${api}/api/form-templates/${legacyId}/marker-versions/${migrated.version.id}/compiled`)).arrayBuffer());
  const upgradedXml = await upgradedZip.file('word/document.xml').async('string');
  assert.equal((upgradedXml.match(/<wp:inline\b/g) || []).length, 0, 'Only explicitly selected existing images are replaced with slots');
  assert.equal((upgradedXml.match(/\{\{sig:/g) || []).length, 2);
  assert.deepEqual(errors, []);
  console.log('PASS actual HTTP API: upload, preview, original, reload, append version, form, two signatures, download; explicit v1 image migration preserves field names and archived source.');
} catch (error) {
  if (page) { console.error('Page:', page.url(), await page.locator('body').innerText()); await page.screenshot({path:'artifacts/docx-scan/workflow-failure.png',fullPage:true}); }
  throw error;
} finally { await browser?.close(); await server.close(); }
